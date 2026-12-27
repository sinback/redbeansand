# Google Calendar setup

How Google Calendar gets onto the redbeansand calendar card. Data flow:

```
Google Calendar --(vdirsyncer, CalDAV + OAuth)--> ~/.local/share/calendars/google/
                --(khal)--> redbeansand calendar card
```

Config files (in `~/dotfiles`, stowed into `~/.config`):
- `config/.config/vdirsyncer/config`
- `config/.config/khal/config`

Packages: `khal vdirsyncer python-aiohttp-oauthlib` (already installed).

## 1. Google Cloud project (one-time, in the browser)

1. https://console.cloud.google.com → create a project (any name).
2. **APIs & Services → Library → enable "CalDAV API".** Not "Google Calendar API"; vdirsyncer
   can't use that one.
3. **OAuth consent screen** (also called "Google Auth Platform"): user type *External*; fill in
   the required fields.
4. **Test users: add your own Google account.** The app stays in *Testing* for now, because
   *In production* requires a homepage URL and a privacy policy URL on the Branding page.
   **Caveat:** in Testing, Google expires refresh tokens after **7 days**, so expect to
   re-authorize weekly (see "If authorization breaks" below). Publishing is on the TODO list.
5. **Credentials → Create credentials → OAuth client ID → application type "Desktop app".**
   It must be *Desktop app*. vdirsyncer receives the login on a random localhost port, which
   only Desktop clients allow; a *Web application* client fails with `redirect_uri_mismatch`.
6. Copy the **client ID** and **client secret**.

## 2. Store the credentials

vdirsyncer reads them from two files (mode 0600) in `~/.local/share/vdirsyncer/` (mode 0700),
next to the OAuth token it writes there. They're outside the dotfiles repo, so they never get
committed. A keyring isn't used: none is set up on this machine, a locked keyring would break
background syncs, and Google doesn't treat *Desktop app* client secrets as confidential.

Run this in a terminal (`read` needs a TTY, so it can't go through Claude Code's `!`). Input is
not echoed, and the values don't land in shell history:

```bash
install -d -m 700 ~/.local/share/vdirsyncer
( umask 077
  read -rsp 'Client ID: ' v && echo && printf '%s\n' "$v" > ~/.local/share/vdirsyncer/google_client_id
  read -rsp 'Client secret: ' v && echo && printf '%s\n' "$v" > ~/.local/share/vdirsyncer/google_client_secret )
```

Check them:

```bash
stat -c '%a %s bytes %n' ~/.local/share/vdirsyncer/google_client_*   # expect 600 and non-zero sizes
```

## 3. (Optional) Choose which calendars Google exposes

https://calendar.google.com/calendar/syncselect lists the calendars Google offers over CalDAV.
vdirsyncer syncs all of them (`collections = ["from b"]`).

## 4. First sync

```bash
vdirsyncer discover   # opens a browser to approve access; saves ~/.local/share/vdirsyncer/google_token
                      # (if the browser page doesn't react, Ctrl-C and run it again)
vdirsyncer sync
vdirsyncer metasync   # calendar names and colors
PYENV_VERSION=system khal list today 7d
```

The redbeansand card picks up the new files within a couple of seconds.

## 5. Keep it synced

```bash
systemctl --user enable --now vdirsyncer.timer   # runs `vdirsyncer sync` every ~15 min
journalctl --user -u vdirsyncer                  # logs
```

## Notes

- **Sync is one-way.** The Google side is `read_only = true`: local edits are discarded, and
  Google always wins. Revisit this when redbeansand starts creating events.
- **No sync filters (full history).** Any `item_types` / `start_date` / `end_date` makes
  Google return hrefs for split recurring series (`…_R20240121T210000@google.com`) that it
  then 404s on, failing the whole calendar with `NotFoundError`. Unfiltered, the first sync
  is ~8k events (~33 MB), and later no-change syncs take a few seconds. Google *Reminders*
  aren't available over CalDAV either way (see `TODO.md`).
- **The first khal run after a big sync is slow** (it indexes every event into
  `~/.cache/khal/khal.db`). Other khal runs can fail with `database is locked` meanwhile;
  redbeansand retries.
- **Running khal in a shell:** Arch's `/usr/bin/khal` starts with `#!/usr/bin/env python`, so
  under pyenv run it as `PYENV_VERSION=system khal`, or add
  `alias khal='PYENV_VERSION=system khal'` to your shell config. Don't set `PYENV_VERSION`
  globally: it would override pyenv for everything.
- **If authorization breaks** (weekly while the app is in Testing, or after you revoke
  access): delete `~/.local/share/vdirsyncer/google_token` and run `vdirsyncer discover` again.
