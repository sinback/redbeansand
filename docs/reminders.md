# Reminders design

Status: storage and sync proven with a hello-world (Dec 26 2026): create, edit (✓ prefix),
VALARM survival and delete all work. No reminder UI or
notifications in the app yet.

## Requirements (from sinback)

- Reminders must fire **on time**, with real due times. That rules out Google Tasks, whose
  API keeps only due dates (see `TODO.md`).
- Syncing through **Google Calendar** should be supported, since many people already use it.
- A **local-only** option is required, so ephemeral things (pomodoros, timers) can't leave
  dead events in anyone's Google Calendar when a laptop sleeps or closes.
- Works across **more than one computer**, which rules out "only track reminders we created
  locally".

## Design

1. **Timers, pomodoros and stopwatches are never calendar events.** They're app state on one
   machine, persisted locally for crash recovery only.
2. **Reminders are VEVENTs with a VALARM**, stored as `.ics` files in one of two vdirs. khal
   reads both, so the card, "in X hours" labels and notifications treat them the same way:

   | vdir | khal name | Synced? |
   |------|-----------|---------|
   | `~/.local/share/calendars/redbeansand/reminders/` | `redbeansand reminders` | Two-way with the Google calendar of the same name (vdirsyncer pair `redbeansand_reminders`) |
   | `~/.local/share/calendars/redbeansand/local/` | `redbeansand (local)` | Never (no vdirsyncer pair) |

   Each reminder picks one; the default will be a setting.
3. **Done = title prefix** `✓ `. Google's CalDAV drops custom properties, but SUMMARY
   always survives and reads naturally on a phone.
4. The other Google calendars stay **read-only** (pair `google_calendar`, now an explicit
   list so it never also grabs the reminders calendar).

## Hello-world findings

- **Create works.** A VEVENT written into the reminders vdir uploads with
  `vdirsyncer sync redbeansand_reminders`.
- **Google keeps the VALARM.** `TRIGGER:-PT10M` came back as `TRIGGER:-P0DT0H10M0S`, and the
  alarm's DESCRIPTION was replaced with "This is an event reminder". Google added no default
  alarm. *Pending:* sinback to confirm the phone actually notified (test event at 23:47 EST,
  alarm 23:37).
- **Google rewrites uploaded events** (its own PRODID, CREATED/LAST-MODIFIED, STATUS,
  TRANSP, empty LOCATION, normalized TRIGGER). So the sync *after* an upload always pulls
  Google's copy back down.
  - **Consequence:** if the local file is edited again before that pull-back, vdirsyncer sees
    both sides changed, and `conflict_resolution = "b wins"` silently **discards the local
    edit**. This happened in the hello-world.
  - **Rule for redbeansand writes:** after writing or editing a reminder, run
    `vdirsyncer sync redbeansand_reminders` **twice**: upload, then settle by pulling Google's
    copy. Only then consider the write done. A second edit after settling uploads cleanly
    (verified). Serialize reminder writes so two edits never overlap one settle cycle.
- Timed reminders written as UTC (`...Z`) need no VTIMEZONE. Google adds
  `X-WR-TIMEZONE:America/New_York` at the calendar level.

## Open questions / next steps

- [ ] Phone notification confirmed? (Is Google's notification enough, or do we still need
      our own on desktop? We need our own on desktop regardless.)
- [x] Deletion path (tested): delete the local `.ics`, then sync, and it's gone from Google.
      **Caveat:** deleting the *last* reminder empties the local collection, and vdirsyncer
      refuses ("Storage ... was completely emptied") as protection against a wiped
      folder. Until resolved, every timer sync fails on this pair. When redbeansand itself
      deletes the final reminder, it should run
      `vdirsyncer sync --force-delete redbeansand_reminders/reminders`, and only then, never
      as a generic retry (a really wiped local folder would then wipe Google too). Simpler
      alternative: keep a permanent hidden placeholder event so the collection is never
      empty.
- [ ] Edits from the phone, and conflict behavior when both sides edit inside a sync window.
- [ ] **Desktop notifications:** schedule from khal data (events in the redbeansand
      calendars with VALARMs, and maybe any calendar's VALARMs) against **wall-clock** time.
      GLib timeouts use the monotonic clock, which stops during suspend, so re-check on
      resume (logind `PrepareForSleep(false)` over D-Bus) and fire missed reminders marked
      "missed".
- [ ] **Duplicate notifications** across machines plus the phone: fine for now, dedupe later.
- [ ] Creating reminders: write `.ics` ourselves (UID control, VALARM) vs `khal new --alarms`.
- [ ] Should `vdirsyncer.timer` keep syncing the reminders pair with the big read-only pair,
      or get a faster separate timer? The reminders pair is tiny.
