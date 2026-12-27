import GLib from "gi://GLib"
import { Gtk } from "ags/gtk4"
import { createComputed, createState, For, onCleanup } from "ags"
import { visibleEvents as events, error, loaded, noCalendars, eventsOn, setViewedMonth } from "../lib/calendar"
import { dayKey, endUnixExclusive, startOfDay, startUnix, type CalEvent } from "../lib/khal"
import { nowMinute } from "../lib/clock"
import { nowLocal, timeFrozen } from "../lib/time"
import { eventTiming } from "../lib/relative"

const AGENDA_DAYS = 7

interface AgendaDay {
  day: GLib.DateTime
  events: CalEvent[]
}

function buildAgenda(all: CalEvent[], from: GLib.DateTime): AgendaDay[] {
  const days: AgendaDay[] = []
  for (let i = 0, d = startOfDay(from); i < AGENDA_DAYS; i++, d = d.add_days(1)!) {
    const evs = eventsOn(all, d)
    if (evs.length) days.push({ day: d, events: evs })
  }
  return days
}

function dayHeading(day: GLib.DateTime): string {
  const now = nowLocal()
  if (dayKey(day) === dayKey(now)) return "Today"
  if (dayKey(day) === dayKey(now.add_days(1)!)) return "Tomorrow"
  return day.format("%A, %B %-d")!
}

function timeLabel(ev: CalEvent, day: GLib.DateTime): string {
  if (ev.allDay) return "all day"
  const startsToday = dayKey(ev.start) === dayKey(day)
  return startsToday ? ev.start.format("%H:%M")! : `…${ev.end.format("%H:%M")}`
}

function EventRow({ ev, day }: { ev: CalEvent; day: GLib.DateTime }) {
  // Recomputed once a minute. The relative label shows on today's row, or on
  // the row of the day the event starts, not on later continuation days.
  const timing = nowMinute.as((t) => eventTiming(startUnix(ev), endUnixExclusive(ev), t, ev.allDay))
  const showRelative = (t: number) =>
    dayKey(day) === dayKey(GLib.DateTime.new_from_unix_local(t)!) || dayKey(day) === dayKey(ev.start)
  const relative = createComputed(() => {
    const label = timing().label
    return label && showRelative(nowMinute()) ? label : ""
  })

  return (
    <box class={timing.as((t) => `event ${t.state}`)} spacing={8}>
      <label class="time" label={timeLabel(ev, day)} xalign={1} widthChars={6} />
      <box
        class="dot"
        valign={Gtk.Align.CENTER}
        css={ev.color ? `background-color: ${ev.color};` : ""}
        tooltipText={ev.calendar}
      />
      <box orientation={Gtk.Orientation.VERTICAL} hexpand>
        <label
          class="event-title"
          label={ev.recurring ? `${ev.title} ⟳` : ev.title}
          xalign={0}
          wrap
          maxWidthChars={28}
        />
        <label class="location" label={ev.location} xalign={0} visible={ev.location !== ""} />
      </box>
      <label
        class="relative"
        valign={Gtk.Align.START}
        label={relative}
        visible={relative.as((r) => r !== "")}
      />
    </box>
  )
}

export default function CalendarCard() {
  const [selected, setSelected] = createState(nowLocal())
  const agenda = createComputed(() => buildAgenda(events(), selected()))
  const empty = createComputed(
    () => loaded() && !error() && !noCalendars() && agenda().length === 0,
  )

  function markDays(cal: Gtk.Calendar) {
    const shown = cal.get_date()
    const prefix = shown.format("%Y-%m-")!
    cal.clear_marks()
    const days = new Set(
      events
        .peek()
        .flatMap((e) => e.days)
        .filter((k) => k.startsWith(prefix))
        .map((k) => Number(k.slice(8))),
    )
    days.forEach((d) => cal.mark_day(d))
  }

  // Selecting a day or flipping months changes the calendar's date; keep the
  // agenda, the fetched range and the day marks in step with it.
  function sync(cal: Gtk.Calendar) {
    const d = cal.get_date()
    setSelected(d)
    setViewedMonth(d.get_year(), d.get_month())
    markDays(cal)
  }

  function setup(cal: Gtk.Calendar) {
    if (timeFrozen) cal.set_date(nowLocal()) // it starts on the real date
    for (const sig of ["day-selected", "notify::month", "notify::year"] as const) {
      cal.connect(sig, () => sync(cal))
    }
    onCleanup(events.subscribe(() => markDays(cal)))
    sync(cal)
  }

  return (
    <box class="calendar-card" orientation={Gtk.Orientation.VERTICAL}>
      <Gtk.Calendar $={setup} />
      <Gtk.Separator />
      <label
        class="status error"
        visible={error.as((e) => e !== null)}
        label={error.as((e) => `Couldn't read calendars: ${e ?? ""}`)}
        wrap
        maxWidthChars={36}
        xalign={0}
      />
      <label class="status" visible={loaded.as((l) => !l)} label="Loading…" xalign={0} />
      <label class="status" visible={empty} label="Nothing scheduled this week." xalign={0} />
      <label
        class="status"
        visible={createComputed(() => loaded() && !error() && noCalendars())}
        label="No calendars synced yet. Run `vdirsyncer discover && vdirsyncer sync`."
        wrap
        maxWidthChars={36}
        xalign={0}
      />
      <Gtk.ScrolledWindow
        class="agenda"
        hscrollbarPolicy={Gtk.PolicyType.NEVER}
        propagateNaturalHeight
        maxContentHeight={360}
      >
        <box orientation={Gtk.Orientation.VERTICAL}>
          <For each={agenda}>
            {({ day, events }) => (
              <box class="agenda-day" orientation={Gtk.Orientation.VERTICAL}>
                <label class="day-heading" label={dayHeading(day)} xalign={0} />
                {events.map((ev) => (
                  <EventRow ev={ev} day={day} />
                ))}
              </box>
            )}
          </For>
        </box>
      </Gtk.ScrolledWindow>
    </box>
  )
}
