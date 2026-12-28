# TODO

Ideas that are still being designed. Work that's ready to build is in
[GitHub Issues](https://github.com/sinback/redbeansand/issues).

## Calendar

- **Google Reminders (Tasks).** They moved to Google Tasks, which CalDAV doesn't carry, so
  showing them needs the Tasks REST API and its own token. That API keeps only due *dates*, not
  times (see `docs/reminders.md`).
- **Day marks** lose meaning on a busy calendar (nearly every day is marked). Consider marking by
  calendar, by event count, or only for chosen calendars.
- **Absolute-time alarms** don't fire: khal only reports start-relative VALARM triggers.

## Chrome/Appearance

- **Ambient timer:** a chill visual for slow countdowns that feels like a dashboard widget rather
  than a ticking clock (the standard countdown is #5).
- Improve the appearance of dunst notifications, or consider our own notification implementation
  (some ricers do this with AGS).
- Investigate popular transparency handling in AGS these days. Hyprland blur, GTK theming,
  animations? sinback vaguely remembers that "Glass" is hot right now? They like the idea of a
  ripple animation following the mouse within one of our widgets.

## Gamification/Plot

sinback is still ideating on this facet of the application in the shower. The goal is to make the
project more fun to use (sinback wants to phase out use of other productivity apps/games to use this
one.)

- "Create your bean" experience (a project setup step, or a "fresh start" for users who want a new
  bean mascot).

## Other status widgets

- **Launcher first.** These shouldn't take up screen space by default, so they need a
  launcher-type utility to spawn them. The idea is partial, and sinback wants to discuss it before
  anything is built. So far: a Rofi popup on `/`, then pick `tops` from the list, or type `/tops`
  and Return. Widgets might show as a modal preview (no nested modals, but maybe concurrent ones,
  perhaps with a visual workspace switcher *within* the Hyprland workspace).
- **`top`-type programs:** investigate the popular ones, discuss with sinback, then present their
  information in AGS widgets. Probably just kitty windows, which makes the transparency
  investigation above more pressing.
- **Wi-Fi:** expose `nmcli device wifi list` in a widget, maybe in a kitty window, maybe parsed and
  re-presented (to make signal strength more legible).

## Fanciful widget ideas

- Investigate open-source projects reverse-engineering the Domino's pizza ordering UI (I like
  Domino's and don't love their web interface).
