# Working on redbeansand from a cloud machine

A Claude cloud session (or CI) has no Hyprland, no Google account and no dotfiles. It can still
build the app, run the tests and render the real UI with sample events.

```bash
dev/cloud-setup                      # once per machine; about a minute, then a no-op
dev/test                             # unit tests
dev/screenshot out.png               # the home window as a PNG; look at it after UI changes
dev/screenshot out.png --launcher /glances         # or --launcher / for just the prompt
dev/screenshot out.png --theme crt --settings --time 2026-03-10T23:59:00 --size 1280x700
. dev/env.sh                         # puts ags, gjs and khal on PATH in your shell
```

## What a cloud agent can and can't check

| Can | Can't: say so in the PR and leave it to sinback |
|-----|------|
| Logic, via `dev/test` | Hyprland rules, waybar, `SUPER+`` ` |
| Layout and styling in all three styles, via `dev/screenshot` | Animation feel, final visual approval |
| khal parsing and display of sample events | Real Google sync, OAuth, the phone |
| | Real notifications (dunst), the ⟳ button (systemd) |

Never ask for sinback's Google credentials, and never add real calendar data to fixtures.

## Setting up a Claude cloud environment

Agents can run `dev/cloud-setup` themselves. To have it cached, so sessions start ready, put this
in the environment's setup script (network access: the default allowlist is meant to be enough).
The script starts in the directory that holds the checkout, and does nothing on a branch without
`dev/cloud-setup`:

```bash
#!/bin/bash
if [ -x redbeansand/dev/cloud-setup ]; then redbeansand/dev/cloud-setup; fi
```

## How it works

- `dev/cloud-setup` installs Nix and a pinned nixpkgs (GTK, GJS, VTE, khal, fonts), then compiles AGS
  v3 and Astal, which nixpkgs dropped in September 2026, and Glances from its PyPI release, to match
  sinback's version. Cloud sessions can't download archives of
  other people's GitHub repos, so those sources come file by file from `raw.githubusercontent.com`.
- `dev/cloud/sources.sha256` is the list of those files and their checksums. The other pins are at
  the top of `dev/cloud-setup`; the build is `dev/cloud/toolchain.nix`. When Arch updates AGS, GTK
  khal or Glances on sinback's computer, bump the pins to match.
- `dev/screenshot` runs the app on GTK's Broadway backend (no compositor), on a private D-Bus,
  with a temporary home directory, `dev/make-fixture` events and a stopped clock.
- `RBS_FREEZE_TIME=YYYY-MM-DDTHH:MM:SS` stops the app's clock (`dev/screenshot` turns animations off through GTK's settings). It only works for
  code that gets the time from `app/lib/time.ts`, so don't call `Date.now()` or
  `GLib.DateTime.new_now_local()` directly.
- The month grid's "today" styling comes from GTK and follows the real date.
