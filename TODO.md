# TODO

## Calendar

- [ ] **Google Reminders need a separate API.** Google Calendar "Reminders" moved to Google
  Tasks (2023), and CalDAV doesn't carry them; Google also rejects VTODO over CalDAV, so
  vdirsyncer can't sync them. Options to look at: the Google Tasks REST API (same OAuth
  project, add the Tasks API and the `tasks` scope), or a CLI/sync tool that speaks it. The
  alarms attached to events (VALARM) are a separate thing and should come through CalDAV
  already.
- [ ] **Publish the Google OAuth app to "In production"** so refresh tokens stop expiring
  every 7 days. Google requires an app name, support email, homepage URL and privacy policy
  URL (Branding page). Until then, re-run `vdirsyncer discover` weekly.
- [ ] Make sync failures visible (e.g. an expired token): an `OnFailure=` unit for
  `vdirsyncer.service` that sends a notification, and/or a status line on the calendar card.
- [ ] Two-way sync / creating events from redbeansand (flip vdirsyncer's `read_only`, decide on
  `conflict_resolution`).
- [ ] Day marks lose meaning on a busy calendar (nearly every day is marked). Consider marking by
  calendar, by event count, or only for chosen calendars.
- [ ] Notifications for upcoming events (dunst, or a redbeansand notification surface).
