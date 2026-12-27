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
4. **Publishing status: click "Publish app" to move it to *In production*.** While it's in
   *Testing*, Google expires refresh tokens after 7 days, so you'd have to re-authorize weekly.
   An unverified personal app is fine. During consent Google shows "Google hasn't verified this
   app"; click *Advanced → Go to (app name)*.
5. **Credentials → Create credentials → OAuth client ID → application type "Desktop app".**
   It must be *Desktop app*. vdirsyncer receives the login on a random localhost port, which
   only Desktop clients allow; a *Web application* client fails with `redirect_uri_mismatch`.
6. Copy the **client ID** and **client secret**.

## 2. Store the credentials in KWallet

vdirsyncer reads both values from the Secret Service keyring (KWallet on this machine) through
`secret-tool`, so they never appear in a config file. Run these in a terminal (each one prompts
for the value, so it can't go through Claude Code's `!`):

```bash
secret-tool store --label='vdirsyncer Google client ID' service vdirsyncer key google-client-id
secret-tool store --label='vdirsyncer Google client secret' service vdirsyncer key google-client-secret
```

Check that they're there without printing them:

```bash
for k in google-client-id google-client-secret; do
  secret-tool lookup service vdirsyncer key $k >/dev/null && echo "$k: ok" || echo "$k: MISSING"
done
```

## 3. (Optional) Choose which calendars Google exposes

https://calendar.google.com/calendar/syncselect lists the calendars Google offers over CalDAV.
vdirsyncer syncs all of them (`collections = ["from b"]`).

## 4. First sync

```bash
vdirsyncer discover   # opens a browser to approve access; saves ~/.local/share/vdirsyncer/google_token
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
- **Only events sync** (`item_types = ["VEVENT"]`). Google *Reminders* aren't available over
  CalDAV (see `TODO.md`).
- **The sync window is limited:** from a year back to two years ahead (`start_date` /
  `end_date`).
- **Running khal in a shell:** Arch's `/usr/bin/khal` starts with `#!/usr/bin/env python`, so
  under pyenv run it as `PYENV_VERSION=system khal`, or add
  `alias khal='PYENV_VERSION=system khal'` to your shell config. Don't set `PYENV_VERSION`
  globally: it would override pyenv for everything.
- **If authorization breaks** (revoked access, or the token expired while the app was in
  Testing): delete `~/.local/share/vdirsyncer/google_token` and run `vdirsyncer discover` again.
