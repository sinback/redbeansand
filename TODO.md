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
   for crash recovery. Natural place for the bean to react, e.g. hop on completion.
4. **Bean moods** (scared, angry; `bean-animation/HANDOFF.md`). Art needs sinback's eye, so
   good for a separate agent producing GIF previews for review. Hook into app state later
   (timer overrun means scared, etc.).
5. **vdirsyncer investigation**: hand off to a separate agent with
   `docs/handoff/vdirsyncer-google-investigation.md`.
6. Small *(solo)*: sync-failure notification (`OnFailure=`), smarter day marks, a separate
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
- [ ] **Sync speed: we sync full history because of an upstream vdirsyncer/Google bug.**
  - *The bug:* with any `start_date`/`end_date`/`item_types`, vdirsyncer lists items through
    a CalDAV `calendar-query` REPORT. Google's answer includes hrefs for split recurring
    series (`<uid>_R20240121T210000@google.com.ics`, created by "this and following events"
    edits) that it then 404s on in the multiget. `DAVStorage.get_multi()` raises
    `NotFoundError` for any missing href, which aborts the whole calendar.
  - *Our workaround* (dotfiles `vdirsyncer/config`): no filters, so vdirsyncer uses a
    PROPFIND listing, which doesn't include the bad hrefs. Cost: ~8k events / ~33 MB, and
    every sync re-lists all of them (~13 s with no changes for the primary calendar alone,
    measured Dec 2026). The other workaround, deleting the long-running split series in
    Google, isn't one we want.
  - *Upstream:*
    - Issue [#1007](https://github.com/pimutils/vdirsyncer/issues/1007), "404s when trying to
      sync from google cal with start_date and end_date" (open since 2022). This is exactly
      our symptom. Its comments drift to a separate Fastmail UID-encoding bug, fixed in 0.19;
      we still hit the Google case on 0.21.
    - Related reports: [#1156](https://github.com/pimutils/vdirsyncer/issues/1156),
      [#1208](https://github.com/pimutils/vdirsyncer/issues/1208),
      [#1095](https://github.com/pimutils/vdirsyncer/issues/1095),
      [#1151](https://github.com/pimutils/vdirsyncer/issues/1151).
    - PR [#1211](https://github.com/pimutils/vdirsyncer/pull/1211), "Handle missing hrefs in
      DAV multiget" (open, Mar 2026, includes tests): warn and skip missing hrefs in batch
      multigets, still raise for single-item gets.
    - PR [#1203](https://github.com/pimutils/vdirsyncer/pull/1203), "fix hard stop when facing
      404 resources on the server" (open, Nov 2025): same idea, simpler.
  - *Ways forward:* (1) if #1211/#1203 merge, or we carry one as a local patch, put
    `start_date`/`end_date` back so the listing shrinks to the window. (2) Bigger win: vdirsyncer
    has **no WebDAV sync-collection / sync-token (RFC 6578) support**, so every sync lists
    every item's etag even when nothing changed. Adding it would make no-change syncs nearly
    free, and could be an upstream contribution. Check first that Google's CalDAV supports
    sync-collection.
- [ ] Make sync failures visible (e.g. an expired token): an `OnFailure=` unit for
  `vdirsyncer.service` that sends a notification, and/or a status line on the calendar card.
- [x] Two-way sync for redbeansand's own reminders calendar (pair `redbeansand_reminders`;
  see `docs/reminders.md`). Other calendars stay read-only on purpose.
- [ ] Day marks lose meaning on a busy calendar (nearly every day is marked). Consider marking by
  calendar, by event count, or only for chosen calendars.
- [ ] Notifications for upcoming events: see "Next up" #1.
