This is redbeansand, a Hyprland ricing project for personal use by sinback.

The project name is a pun on "red beans and rice." sinback is considering whether to make its proper name "Red Bean Sand" or just "`redbeansand`".

The long-term trajectory of this project is to develop a gamified productivity app that lives in sinback's desktop. Basically, a personalized cross between titles like Virtual Cottage or Rusty's Retirement, and a performant, highly personalized desktop rice. This is a project where visual style and functionality both matter.

## Where to look

- `README.md`: how the app works today: layout, data flow, settings, development. Update it when you change any of that.
- GitHub Issues: work that's ready to build.
- `TODO.md`: ideas still being designed; discuss them with sinback before building. sinback edits this file too, so keep their changes.
- `docs/`: designs, setup steps and research; `docs/handoff/` has briefs for other agents.
- `~/dotfiles` (Stow-managed, only on sinback's computer): their Hyprland, waybar, khal and vdirsyncer config. `docs/examples/` has safe versions of the last two.

## Where things stand

- **Working:** the redbeansand workspace with its waybar button, the animated bean, clock and calendar cards, one-way Google Calendar sync, desktop notifications for event alarms, selectable card styles, timers with sequences, and a dismissable notification list on the timer card.
- **Calendar, still to do:** adding reminders from the app (storage and two-way sync for redbeansand's own reminders calendar already work), then creating events in Google Calendar. Every other Google calendar stays read-only for now.
- **Notifications** go through dunst. Whether to build our own is undecided.
- **Later:** stopwatches, TODOs, quests, and cooking (recipes tied into timers, pantry info). Recipes will use CookCLI; see `docs/recipes-research.md`. Pantry tools are on hold while sinback looks into them.

## In a cloud session

There's no Hyprland, Google account or `~/dotfiles` there, and you don't need them. Run `dev/cloud-setup` once, then use `dev/test` and `dev/screenshot`. `docs/cloud-agents.md` says what you can't verify there; list those things in the PR for sinback to check.

## Working on the app

- It's built with AGS **v3** (Astal, Gnim, GTK4, TypeScript). Much of the AGS code online is v1/v2 and doesn't apply.
- Run `dev/test` after changing code. Keep pure logic in its own module, apart from I/O and reactive state, so it can be tested.
- After UI changes, run `dev/screenshot OUT.png --theme classic|gothic|crt` and look at the result.
- Get the time from `app/lib/time.ts`, so screenshots can stop the clock.
- Test calendar changes against sample data (`dev/make-fixture`), not sinback's real calendars.
- New cards use `app/widget/Framed.tsx`, and need to look right in all three styles: Classic, Gothic and CRT.
- Retries in the app use exponential backoff (`app/lib/retry.ts`), never fixed delays. This doesn't apply to CI or agent setup scripts.
- Timers, pomodoros and stopwatches are local app state, never calendar events (see `docs/reminders.md`).
- Art and visual design need sinback's eye: show them a preview before calling it finished.
- The GitHub repo is public. Keep credentials, calendar contents and other personal data out of commits and issues.
- Several agents may share this checkout. Leave changes you didn't make alone, and commit only your own files.
