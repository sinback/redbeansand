# redbeansand

A Hyprland ricing project: a gamified productivity app that lives on sinback's desktop.
Built with [AGS v3](https://aylur.github.io/ags/) (Astal + Gnim, GTK4, TypeScript/JSX).

Right now it's a dedicated `redbeansand` Hyprland workspace with the pixel bean on a plum
backdrop, and a calendar card: a month view that marks days with events, and an agenda for the selected day
plus the next six. At the card's top right, ⟳ syncs with Google now (it spins while syncing;
hover it for the last sync time or error), and the gear opens settings, where you can hide
calendars.
The top-left clock card shows the time, the date, and "Up next": the current or next timed event
from your visible calendars. Agenda rows starting within 12 h get an "in 25 min" /
"now · 20 min left" label, and past events are dimmed.
Under the clock, the timer card runs named countdowns: type a name and a length (minutes, or
`90s`, `1h30m`, `4:30`), or queue several with "+ Step" to make a sequence. Each step that ends
sends a notification. The card lists redbeansand's notifications until you dismiss them, and the
bean, which otherwise stands still, hops until every finished timer's notification is dismissed.

Click the bean icon at the far left of waybar, or press `` SUPER+` ``,
to open it. The icon is highlighted (matugen active-workspace colors) while you're there.

**Styles:** settings has a picker for Classic, Gothic (pointed arch and stars; the default) and
CRT (tube bezel and scanlines). It restyles the card frames, and the clock's digits are the only
type that changes. Frames are drawn in `app/lib/frames.ts`; `app/widget/Framed.tsx` puts one
behind any card. The gothic digits are [Pirata One](https://fonts.google.com/specimen/Pirata+One)
(OFL, `assets/fonts/`); the CRT ones need the 3270 Nerd Font.

Earlier clock face drafts (including digital watch and analog) are parked in
`app/lib/clockFaces.ts`, unused by the app; `dev/render-clocks OUT.png` draws them.

## Layout

| Path | What |
|------|------|
| `app/` | The AGS project. Entry point `app/app.ts`; widgets in `app/widget/`; data in `app/lib/`; styles in `app/style.css`. |
| `bean-animation/` | Bean art source (sinback's handoff, `HANDOFF.md`): `bean.py` renderer, `hop.py` hop poses, `build_assets.py` renders the app's frames into `assets/bean/`. |
| `assets/` | Art. `bean/` holds the resting bean, hop and boing frames, and plum backdrop the app shows (6x, regenerate with `python bean-animation/build_assets.py` using the pyenv Python, which has Pillow). `wallpaper-plum.png` is the workspace backdrop; `bean-native.png` is the bean cropped at native pixel scale (1/6 of the wallpaper); `waybar-icon-*.png` are the bar icons. |
| `bin/redbeansand` | Launcher: `open` (default), `start`, `restart`, `quit`, `log`. |
| `bin/redbeansand-waybar` | Waybar custom module: watches Hyprland's event socket and marks the icon `active` while the workspace is focused. |
| `app/tests/` | Unit tests (`*.test.ts`) and a tiny harness. Run them with `dev/test`. |
| `dev/make-fixture` | Builds a throwaway khal setup with sample events, for testing without Google. |
| `dev/test` | Test runner: bundles each test with `ags bundle` and runs it under gjs. |
| `dev/screenshot` | Renders the real app to a PNG with sample events and a stopped clock; no desktop needed. |
| `dev/cloud-setup`, `dev/cloud/` | Installs the toolchain on a fresh Ubuntu machine, for cloud agents and CI. See [docs/cloud-agents.md](docs/cloud-agents.md). |
| `docs/examples/` | Example khal and vdirsyncer config, without personal data. |
| `hypr/redbeansand.lua` | Hyprland workspace and window rules, plus the `` SUPER+` `` bind. Loaded from `hyprland.lua` in the dotfiles repo. |

## How it fits together

- The app runs as the AGS instance `redbeansand`, so its window class is `io.Astal.redbeansand`.
- Its main window is a regular toplevel window, not a layer-shell surface. A Hyprland window rule
  sends it to `name:redbeansand` silently, and a workspace rule drops gaps, borders and rounding
  there, so the window fills the whole workspace below waybar.
- Closing the window (e.g. `SUPER+C`) only hides it. The app keeps running, and `redbeansand open`
  brings the window back.
- The app is **not** autostarted. The first click on the waybar icon starts it, which takes about a
  second.

### Calendar data

```
Google Calendar --(vdirsyncer, CalDAV/OAuth)--> ~/.local/share/calendars/google/*/*.ics
                                                  |
                                     khal list --json (app/lib/khal.ts)
                                                  |
                              app/lib/calendar.ts (state) --> widget/CalendarCard.tsx
```

- Setup steps (Google Cloud, credentials, first sync): [docs/google-calendar-setup.md](docs/google-calendar-setup.md).
- vdirsyncer is configured in `~/dotfiles/config/.config/vdirsyncer/config`. Sync is one-way for
  now: the Google side is `read_only`. `vdirsyncer.timer` syncs every ~15 min. The OAuth client
  ID and secret are 0600 files in `~/.local/share/vdirsyncer/`, next to the token vdirsyncer writes.
- The app never parses `.ics` itself; khal handles recurrence and timezones. khal's date formats
  must stay ISO (see `~/dotfiles/config/.config/khal/config`).
- The app re-reads when files under `~/.local/share/calendars` change (i.e. right after a
  sync), when you flip months, when the window is shown, and every 5 minutes.
  `ags request -i redbeansand refresh` forces a re-read.
- The ⟳ button runs `systemctl --user start --wait vdirsyncer.service`, the same unit as the
  timer, so syncs never overlap, they're logged to the journal, and the timer's countdown
  resets. The unit's `StartLimitBurst=2` refuses a third start within 10 s; the tooltip says so.
  The button state is polled every 30 s, so timer syncs and their failures show up too.
- khal calls retry with exponential backoff and jitter (`app/lib/retry.ts`) when khal's SQLite
  cache is locked by another khal. Refreshes are single-flight.
- Arch's `/usr/bin/khal` uses `#!/usr/bin/env python`, which pyenv hijacks. The app runs it
  with `PYENV_VERSION=system`; do the same in your shell.

### Note to self: Google Calendar on Android won't really unfollow

On sinback's Android phone, turning off a calendar's sync toggle in the Google Calendar app
doesn't actually remove it: its events, especially recurring ones, keep cluttering the view.
Either it keeps syncing, or the old events never get cleared. The only fix that works is
removing the calendar from the Google Calendar configuration entirely. The web app doesn't
have this problem; unticking a calendar there hides it cleanly.

This matters for redbeansand: any calendar we ask sinback to follow (like
`redbeansand reminders`) is hard to get rid of on the phone later. Prefer hiding things in
redbeansand's own settings over asking for a Google-side unfollow.

### Notifications

- Everything goes through `notify()` in `app/lib/notify.ts`. It adds the notification to the list on
  the timer card, and shows a dunst popup. The list is saved to
  `~/.local/state/redbeansand/notices.json` (override: `RBS_NOTICES_FILE`; newest 50 kept).
- Popups wait until the screen is on and unlocked (`hyprctl monitors` and `hyprctl locked`), and say
  when it happened if that's more than 2 min ago. Sent earlier, they're lost: dunst 1.13.2 crashes
  if it's showing a popup when the laptop panel comes back on, e.g. on opening the lid.
- Clicking a popup away also dismisses it on the card. A popup timing out doesn't.
- `app/lib/notifier.ts` sends the ones for VALARMs in khal data: always for the `redbeansand reminders` / `redbeansand (local)` calendars, and
  for every visible calendar if "Desktop notifications for all visible calendars" is on in
  settings (off by default; the phone already notifies for Google's).
- Scheduling is wall-clock based (`app/lib/alarms.ts`, unit-tested): each 1 s tick fires
  alarms whose trigger fell since the last tick. After a suspend, alarms that came due fire on
  wake, marked "missed" if more than 2 min late; ones more than 6 h late are folded into one
  "N reminders missed while away" summary. Alarms that came due while the app wasn't running
  don't fire on startup.
- Covers events from yesterday to a week ahead (the `upcoming` range in `lib/calendar.ts`).
  khal only reports start-relative triggers.

### Timers

- `app/lib/timers.ts` is the pure model (steps, pause/skip, parsing, unit-tested);
  `app/lib/timerStore.ts` is the live state. Widgets that want a timer call
  `startTimer([{ name, seconds }, ...])` from the store, the same path the card uses.
- Timers are local app state, never calendar events. They're saved on every change to
  `~/.local/state/redbeansand/timers.json` (override: `RBS_TIMERS_FILE`).
- Wall-clock based: a step's end time is stored, so suspend and restarts don't stretch it, and
  the next step starts when the last one ended. Steps that ran out while the app was asleep or
  closed send one notification per timer on return, with the time they ended.
- A finished timer stays on the card until dismissed or started again. Either one also dismisses
  its notification.
- The bean (`app/widget/Bean.tsx`) hops while a finished timer's notification is undismissed. A step
  ending mid-sequence doesn't make it hop. The hop is 8 frames at 20 fps, and costs nothing while
  the workspace is hidden. After the last one the bean wobbles to a stop (the `boing_*.png` frames).

### Settings

- Stored in `~/.config/redbeansand/settings.json` (override: `RBS_SETTINGS_FILE`), saved on
  every change. A missing or broken file falls back to defaults with a warning in the log.
- `notifications.allCalendars` (default false): see Notifications above.
- `calendar.hidden` lists khal calendar names hidden from the card. They keep syncing. If a
  hidden calendar is renamed or removed, it's listed as "(not found)" so it can be un-hidden.
- The settings "dialog" is an overlay inside the home window, not a separate window, so Hyprland
  doesn't tile it. A scrim makes it modal; Esc or clicking outside closes it.

### Requests

`ags request -i redbeansand <cmd>`: `show`, `hide`, `refresh` (re-read calendars), `sync` (same
as the ⟳ button), `settings`, `settings close`, `timer <length> [name], ...`
(e.g. `ags request -i redbeansand timer 25m Work, 5m Break`).

### Changes in `~/dotfiles`

- `config/.config/hypr/hyprland.lua` loads `hypr/redbeansand.lua` (inside `pcall`, so a broken
  checkout can't break Hyprland; failures show up as a notification).
- `config/.config/waybar/config.jsonc` adds `custom/redbeansand` at the start of `modules-left` and
  hides the `redbeansand` workspace from `hyprland/workspaces`.
- `config/.config/vdirsyncer/config` and `config/.config/khal/config` (see above).
- `config/.config/waybar/style.css` styles `#custom-redbeansand`. The bean is drawn as a CSS
  background image, and `.active` uses the same colors as `#workspaces button.active`.

## Development

```bash
dev/test                  # unit tests (dev/test settings  runs just settings.test.ts)
dev/screenshot out.png    # render the app without touching the running one (--theme, --settings, --time, --size, --no-timers)
bin/redbeansand restart   # pick up code changes
bin/redbeansand log       # follow stdout/stderr (~/.local/state/redbeansand/ags.log)
ags inspect -i redbeansand  # GTK inspector
```

To try the calendar against sample data instead of your real calendars:

```bash
dev/make-fixture /tmp/rbs-fixture
bin/redbeansand quit
RBS_KHAL_CONFIG=/tmp/rbs-fixture/khal.conf RBS_CALENDAR_DIR=/tmp/rbs-fixture/cals bin/redbeansand open
bin/redbeansand restart   # back to the real calendars
```

Tests cover pure logic (khal output parsing, retry/backoff, settings, timers, notifications). Keep I/O and reactive
state out of the modules under test, e.g. `lib/settings.ts` (pure) vs `lib/settingsStore.ts`
(file + state). `dev/test` points `RBS_SETTINGS_FILE` and `RBS_KHAL_CONFIG` at a temp dir, so
tests never touch your real settings or calendars.

Editor types are gitignored and machine-local. To regenerate them:

```bash
cd app
ags types -d .
mkdir -p node_modules
ln -sfn /usr/share/ags/js node_modules/ags
ln -sfn /usr/share/ags/js/node_modules/gnim node_modules/gnim
```

Use the AGS **v3** and Gnim docs. Much of the AGS code online is v1/v2 and no longer applies.

## Regenerating the icon

```bash
magick assets/wallpaper-plum.png -crop 648x648+630+231 +repage \
  -fx '(r>0.6 && g>0.35 && b<0.4) ? #2b1630 : u' -sample 108x108 assets/bean-native.png
for s in 22 44; do
  magick assets/bean-native.png -filter Lanczos -resize ${s}x${s} \
    \( -size ${s}x${s} xc:none -fill white -draw "roundrectangle 0,0 $((s-1)),$((s-1)) $((s/4)),$((s/4))" \) \
    -alpha set -compose DstIn -composite assets/waybar-icon-${s}.png
done
```
