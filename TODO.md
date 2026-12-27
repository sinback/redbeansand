# TODO

## Calendar

- [ ] **Google Reminders need a separate API.** Google Calendar "Reminders" moved to Google
  Tasks (2023), and CalDAV doesn't carry them; Google also rejects VTODO over CalDAV, so
  vdirsyncer can't sync them. Options to look at: the Google Tasks REST API (same OAuth
  project, add the Tasks API and the `tasks` scope), or a CLI/sync tool that speaks it. The
  alarms attached to events (VALARM) are a separate thing and should come through CalDAV
  already.
- [ ] Two-way sync / creating events from redbeansand (flip vdirsyncer's `read_only`, decide on
  `conflict_resolution`).
- [ ] Notifications for upcoming events (dunst, or a redbeansand notification surface).
