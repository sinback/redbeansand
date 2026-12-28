# Handoff: investigate vdirsyncer + Google CalDAV sync performance

You're picking this up asynchronously from the agent building redbeansand's UI. Your output is
**findings and a recommendation**, plus optionally a proof-of-concept that's isolated from the
live setup. Don't change the live sync setup without sinback's explicit go-ahead.

## Background

redbeansand (this repo) shows Google Calendar on sinback's Hyprland desktop:

```
Google Calendar --(vdirsyncer 0.21, CalDAV + OAuth)--> ~/.local/share/calendars/*/
                --(khal 0.14)--> redbeansand (AGS/GTK4 app)
```

Read first:
- `docs/google-calendar-setup.md`: how auth and sync are set up.
- `docs/reminders.md`: the two-way reminders calendar and the "Google rewrites uploads"
  finding.
- [Issue #3](https://github.com/sinback/redbeansand/issues/3): where this stands now.
- Live config (stowed from `~/dotfiles`): `~/.config/vdirsyncer/config`.

## The problems

1. **Full-history sync.** With any `start_date`/`end_date`/`item_types`, vdirsyncer lists
   items via a CalDAV `calendar-query` REPORT. Google's response includes hrefs for split
   recurring series (`<uid>_R20240121T210000@google.com.ics`) that then 404 in the
   `calendar-multiget`. `DAVStorage.get_multi()`
   (`/usr/lib/python3.14/site-packages/vdirsyncer/storage/dav.py`, around line 554) raises
   `NotFoundError` for any missing href and aborts the whole calendar. The workaround is
   no filters at all, so a PROPFIND listing is used: ~8k events, ~33 MB, and ~5–13 s per
   no-change sync.
2. **No incremental sync.** vdirsyncer has no WebDAV sync-collection / sync-token
   (RFC 6578) support (`grep -r sync-token` in its package finds nothing). Every sync lists
   every item's etag even when nothing changed.

Upstream: issue [#1007](https://github.com/pimutils/vdirsyncer/issues/1007) (same symptom,
open since 2022), PR [#1211](https://github.com/pimutils/vdirsyncer/pull/1211) and PR
[#1203](https://github.com/pimutils/vdirsyncer/pull/1203) (skip missing hrefs in multiget;
both open). Related: #1156, #1208, #1095, #1151.

## Questions to answer

1. **Does PR #1211 (or #1203) fix our case?** Run a patched vdirsyncer against a scratch
   config with `start_date`/`end_date` set. Does sync succeed? Are any real (non-`_R`) events
   skipped? Are the skipped `_R…` items actually visible in Google Calendar? If they are,
   skipping them would silently lose events, which matters a lot. How much faster is a
   no-change sync with a window like now−30d … now+365d?
2. **Does Google's CalDAV support `sync-collection` (RFC 6578)?** Check the `DAV:` report set
   (PROPFIND for `supported-report-set` on a calendar collection) and try a
   `sync-collection` REPORT with an empty `sync-token`, then with the returned token. Does an
   unchanged calendar return an empty delta quickly? Does a changed event show up?
3. **Is adding sync-token support to vdirsyncer feasible?** Read its storage/sync design
   (`vdirsyncer/storage/dav.py`, `vdirsyncer/sync/`). Where would a token live (status
   DB)? What's the smallest upstreamable change? Is there prior discussion upstream?
4. Alternatives, briefly: other CalDAV sync tools that support sync tokens (e.g.
   pimsync, a newer project by vdirsyncer's author, if it exists and supports Google OAuth),
   or Google's Calendar REST API with `syncToken`. What would switching cost given that
   khal reads vdirs?

## Ground rules

- **Isolation.** Use scratch configs with their own `status_path` and local `path` under a
  scratch directory, like the one below. Never point experiments at
  `~/.local/share/vdirsyncer/status/` or `~/.local/share/calendars/`. **Never run
  experiments against the `redbeansand_reminders` calendar with write access**: it's two-way
  and live. Use `read_only = true` remotes.
- **Credentials.** The OAuth token and client files are in `~/.local/share/vdirsyncer/`
  (`google_token`, `google_client_id`, `google_client_secret`). Read them via vdirsyncer's
  `.fetch = ["command", "cat", ...]`. Never print them, never paste them into
  issues/PRs/logs, never send them anywhere but Google. For raw HTTP experiments, get an
  access token from the token file inside a script without echoing it.
- **Don't modify system packages** (`/usr/lib/python3.14/site-packages/vdirsyncer`). For a
  patched vdirsyncer, use a venv (`python -m venv`, then `pip install` from a git checkout
  of the PR branch) and run it by absolute path.
- **Don't change** `~/.config/vdirsyncer/config`, the systemd timer, or anything in
  `~/dotfiles` without asking. Other agents work in `~/dotfiles`; never commit there.
- **Rate.** A full sync of sinback's account is ~8k items. Don't loop full syncs.
- **Python under pyenv:** `/usr/bin/vdirsyncer` hardcodes system python and is fine. For
  khal, use `PYENV_VERSION=system khal`.
- **Upstream contributions** (PR comments, test reports, new PRs) are outward-facing. Draft
  them in your report for sinback to approve; don't post.

Scratch config template (read-only, one calendar):

```ini
[general]
status_path = "/path/to/scratch/status/"

[pair p]
a = "l"
b = "r"
collections = ["sara.sinback@gmail.com"]
implicit = "create"

[storage l]
type = "filesystem"
path = "/path/to/scratch/cals/"
fileext = ".ics"

[storage r]
type = "google_calendar"
read_only = true
token_file = "~/.local/share/vdirsyncer/google_token"
client_id.fetch = ["command", "cat", "~/.local/share/vdirsyncer/google_client_id"]
client_secret.fetch = ["command", "cat", "~/.local/share/vdirsyncer/google_client_secret"]
# start_date = "datetime.now() - timedelta(days=30)"
# end_date = "datetime.now() + timedelta(days=365)"
```

Run with `vdirsyncer -c <scratch>.conf discover && vdirsyncer -c <scratch>.conf sync`.

## Deliverable

Write `docs/handoff/vdirsyncer-google-findings.md` in this repo with:
- Answers to the four questions, with measurements: commands, timings, item counts.
- A recommendation:
  - carry a local patch (and how to install it reproducibly, e.g. a venv plus
    `ExecStart=` override for `vdirsyncer.service`), or
  - wait for upstream, or
  - contribute sync-token support (scope estimate), or
  - switch tools.
- Draft upstream comments/PR text, if any, for sinback to review.

Commit only that file (and any scratch scripts under `docs/handoff/`) to this repo, with a
descriptive message. Don't touch the app code under `app/`; another agent is working there.
