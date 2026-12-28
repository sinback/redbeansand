# TODO

## Next up (suggested order, Dec 26 2026)

Things an agent can do without sinback at the keyboard are marked *(solo)*.

1. ~~**Desktop notifications engine**~~ *(done Dec 27; see README "Notifications". Possible follow-ups:
   notification actions such as "open redbeansand" or "snooze", and absolute-time
   VALARM triggers, which khal doesn't report)*. Fire notifications for VALARMs in khal data
   (redbeansand reminders first, then optionally every calendar). Schedule against wall-clock
   time, re-check on resume from suspend (logind `PrepareForSleep(false)`), and mark
   reminders that fired late as "missed". Send through the notification daemon (dunst today)
   via `Gio.Notification` or `notify-send`. Unit-test the scheduling logic (what fires when,
   given events plus now plus last-check time). See `docs/reminders.md`.
2. **Reminder quick-add** *(solo, then sinback reviews the UI)*. A "+" on the card: title,
   time, local vs synced. Writes a VEVENT plus VALARM `.ics`, then does the
   upload-then-settle double sync for synced ones. Also "mark done" (`✓ ` prefix) and
   delete from the agenda.
3. **Pomodoro / timer** *(solo)*. Local-only app state (never calendar events), persisted
   for crash recovery. Natural place for the bean to react, e.g. hop on completion. Timer UI should:
   - allow user to name their own timer
   - allow user to plan multiple timers with different names (eg. work / break / work)
   - expose a clean interface for other AGS widgets to spawn timers in the same manner as the user
   - implement two different visual representations: 1) a standard countdown, in a similar style to
     our extant clock widget. 2) a more chill visual timer for slower countdowns: one that feels like
     an ambient dashboard widget rather than a ticking clock.
4. **Stopwatch** *(solo)*. Should re-use the clock-type timer display code where possible.
5. **Bean moods** (scared, angry; `bean-animation/HANDOFF.md`). Art needs sinback's eye, so
   good for a separate agent producing GIF previews for review. Hook into app state later
   (timer overrun means scared, etc.).
6. **vdirsyncer investigation**: hand off to a separate agent with
   `docs/handoff/vdirsyncer-google-investigation.md`.
7. Small *(solo)*: sync-failure notification (`OnFailure=`), smarter day marks, a separate
   faster timer for the tiny reminders pair.

## Calendar

- [ ] **Google Reminders need a separate API.** Google Calendar "Reminders" moved to Google
  Tasks (2023), and CalDAV doesn't carry them; Google also rejects VTODO over CalDAV, so
  vdirsyncer can't sync them. Plan: the Google Tasks REST API, with the same Cloud project and
  Desktop OAuth client, plus the "Google Tasks API" enabled and the
  `https://www.googleapis.com/auth/tasks` scope. It needs its own token, because vdirsyncer's
  is calendar-only, and Testing mode's 7-day expiry applies to it too. **Caveat:** the Tasks
  API only stores due *dates*. "The time portion of the timestamp is discarded", so a
  reminder set for 3 pm in Calendar comes back as just a date. The alarms attached to
  events (VALARM) are a separate thing and already come through CalDAV.
- [ ] **Publish the Google OAuth app to "In production"** so refresh tokens stop expiring
  every 7 days. Google requires an app name, support email, homepage URL and privacy policy
  URL (Branding page). Until then, re-run `vdirsyncer discover` weekly.
- [ ] Make sync failures visible (e.g. an expired token): an `OnFailure=` unit for
  `vdirsyncer.service` that sends a notification, and/or a status line on the calendar card.
- [x] Two-way sync for redbeansand's own reminders calendar (pair `redbeansand_reminders`;
  see `docs/reminders.md`). Other calendars stay read-only on purpose.
- [ ] Day marks lose meaning on a busy calendar (nearly every day is marked). Consider marking by
  calendar, by event count, or only for chosen calendars.
- [ ] Notifications for upcoming events: see "Next up" #1.


## Chrome/Appearance
- [ ] Draft different visual representations for clock/timer/stopwatch widgets. Design ideas:
  - more Casio/digital-watch appearance
  - CRT-style
  - gothic arabic numeral script
  - analog clock
  - *(Dec 27: Gothic and CRT are selectable styles in settings; Casio dropped; a more minimal
    analog set aside)*
- [ ] Improve appearance of dunst notifications, or consider our own notification implementation
  (some ricers do this with AGS)
- [ ] Investigate popular transparency handling in AGS these days. Hyprland blur, GTK theming,
  animations? sinback vaguely remembers that "Glass" is hot right now? They like the idea of a
  ripple animation following the mouse within one of our widgets.

## Gamification/Plot
sinback is still ideating on this facet of the application in the shower. The goal is to make the
project more fun to use (sinback wants to phase out use of other productivity apps/games to use this
one.)
- [ ] Add a few other types of bean to our visual repertoire. Example: black-eyed pea, chickpea,
  puy lentil, peanut.
- [ ] Add "create your bean" experience (meant to serve as a project setup step, or as a "fresh start"
  if users want to use a new bean mascot.

## Recipe widget
Some of these ideas are everyday planning moves sinback already makes with Claude, but might be
complicated to implement in software (eg. interleaving, described below).
- [ ] Investigate extant self-hosted recipe server options. From sinback's cursory investigation so far:
  - CookCLI (Cooklang)?
  - Mealie?
  - Tandoor Recipes?
- [ ] Work on very simple/low-energy recipe cards first (cheese and crackers, yogurt with random topping)
- [ ] Timer and notification integration (eg: check on the cookies (high priority/noisy notification),
  check on the braise (lower priority))
- [ ] Interleaving multiple kitchen tasks into one plan (eg. 4 lb of beef: use 1 lb for fajitas, braise
  the other 3, all in one day's plan).
- [ ] Local tools for recipe scaling and conversion. LLMs and humans both make volume errors; there's
  a USDA database with standardizations like "one clove of garlic is ~3g edible material" which we
  can probably leverage.

## Other status widget
- [ ] Before working on these, we need a launcher-type utility for spawning them, because they shouldn't
  take up screen real estate by default. Idea so far is partial, not complete, and I'd like your input
  before starting.
  Idea so far: sinback likes Rofi and would like one to pop up when `/` is pressed.
  Eg: In the first TODO below, the so that the UI is: typing `/`, then selecting `tops` in the
  rofi list, or just typing in `/tops` and Return to start the tops programs.
  sinback is open to discussion on how to present the widgets; so far they're thinking a modal preview
  (no nested modals allowed, but maybe concurrent ones should be? we could use a visual workspace switcher
  *within* the Hyprland workspace... okay, now they'd like to continue with discussion with the agent
  to implement this.
- [ ] Investigate all the different `top`-type programs that are popular these days, discuss with sinback,
  then work on presenting their information in AGS widgets. We should probably just use kitty windows for this;
  this would be a good time to prioritize chrome investigation into AGS transparency; see "Chrome/Appearance"
  section above.
- [ ] Expose `nmcli device wifi list` in a widget. Could use a kitty window for this, might want to parse and
  re-present it to the user (I think this could improve legibility of the signal strength, eg.)

## Fanciful widget ideas
- [ ] Idea: investigate open-source projects reverse-engineering the Domino's pizza ordering UI (I like
  Domino's and don't love their web interface).
