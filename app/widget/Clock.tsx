import GLib from "gi://GLib"
import Pango from "gi://Pango"
import { Gtk } from "ags/gtk4"
import { createComputed } from "ags"
import { now, nowMinute } from "../lib/clock"
import { visibleUpcoming } from "../lib/calendar"
import { dayKey, endUnixExclusive, startUnix, type CalEvent } from "../lib/khal"
import { eventTiming, nextEvent } from "../lib/relative"

function fromUnix(t: number) {
  return GLib.DateTime.new_from_unix_local(t)!
}

/** "in 25 min" / "now · 20 min left", or "tomorrow 09:30" beyond the soon window. */
function whenLabel(ev: CalEvent, t: number): string {
  const timing = eventTiming(startUnix(ev), endUnixExclusive(ev), t, ev.allDay)
  if (timing.label) return timing.label
  const today = fromUnix(t)
  const day =
    dayKey(ev.start) === dayKey(today)
      ? "today"
      : dayKey(ev.start) === dayKey(today.add_days(1)!)
        ? "tomorrow"
        : ev.start.format("%A")!
  return `${day} ${ev.start.format("%H:%M")}`
}

export default function Clock() {
  const hours = now.as((t) => fromUnix(t).format("%H")!)
  const minutes = now.as((t) => fromUnix(t).format("%M")!)
  // Blink the colon each second, like a bedside clock.
  const colonClass = now.as((t) => (t % 2 === 0 ? "colon" : "colon dim"))
  const date = nowMinute.as((t) => fromUnix(t).format("%A, %B %-d")!)

  const next = createComputed(() => {
    const t = nowMinute()
    const evs = visibleUpcoming().map((e) => ({ ev: e, start: startUnix(e), end: endUnixExclusive(e), allDay: e.allDay }))
    const n = nextEvent(evs, t)
    return n ? { ev: n.ev, when: whenLabel(n.ev, t) } : null
  })

  return (
    <box class="clock-card" orientation={Gtk.Orientation.VERTICAL} halign={Gtk.Align.START} valign={Gtk.Align.START}>
      <box class="time" halign={Gtk.Align.START}>
        <label class="digits" label={hours} />
        <label class={colonClass} label=":" />
        <label class="digits" label={minutes} />
      </box>
      <label class="date" label={date} xalign={0} />
      <Gtk.Separator />
      <label class="up-next-heading" label="Up next" xalign={0} />
      <box class="up-next" spacing={8} visible={next.as((n) => n !== null)}>
        <box
          class="dot"
          valign={Gtk.Align.CENTER}
          css={next.as((n) => (n?.ev.color ? `background-color: ${n.ev.color};` : ""))}
        />
        <box orientation={Gtk.Orientation.VERTICAL} hexpand>
          <label
            class="up-next-title"
            label={next.as((n) => n?.ev.title ?? "")}
            xalign={0}
            ellipsize={Pango.EllipsizeMode.END}
            maxWidthChars={26}
          />
          <label class="up-next-when" label={next.as((n) => n?.when ?? "")} xalign={0} />
        </box>
      </box>
      <label
        class="up-next-none"
        label="Nothing timed in the next two days."
        visible={next.as((n) => n === null)}
        xalign={0}
      />
    </box>
  )
}
