import Pango from "gi://Pango"
import { Gtk } from "ags/gtk4"
import { createComputed, onCleanup } from "ags"
import { now } from "../lib/clock"
import { drawDial } from "../lib/dial"
import { settings } from "../lib/settingsStore"
import { pauseTimer, restartTimer, resumeTimer, timers } from "../lib/timerStore"
import { currentStep, dialReading, roughTimeLeft, secondsLeft, type Timer } from "../lib/timers"

const BIG = 200
const SMALL = 88

/**
 * The calm view of one timer: a dial and roughly how long is left. Clicking
 * the dial pauses, resumes or starts again; the list view has the rest.
 */
export default function TimerDial({ id }: { id: string }) {
  let last: Timer
  // The dial can outlive its timer by one update; keep showing what it had.
  const timer = createComputed(() => (last = timers().find((t) => t.id === id) ?? last))
  // One timer gets the whole card; several share it as smaller rows.
  const alone = timers.as((ts) => ts.length === 1)
  const size = alone.as((a) => (a ? BIG : SMALL))
  const align = alone.as((a) => (a ? Gtk.Align.CENTER : Gtk.Align.START))

  const reading = createComputed(() => dialReading(secondsLeft(timer(), now())))
  const caption = createComputed(() => {
    const t = timer()
    if (t.state.kind === "done") return "Done"
    const left = roughTimeLeft(secondsLeft(t, now()))
    return t.state.kind === "paused" ? `Paused · ${left}` : left
  })
  const name = timer.as((t) => {
    const progress = t.steps.length > 1 ? ` · ${t.index + 1} of ${t.steps.length}` : ""
    return `${currentStep(t).name}${progress}`
  })
  // One dot for each further hour behind the disc.
  const hours = reading.as((r) => "● ".repeat(r.hours).trim())

  function setup(area: Gtk.DrawingArea) {
    area.set_draw_func((_area, cr, width) => {
      const { kind } = timer.peek().state
      drawDial(settings.peek().appearance.theme, cr, width, {
        fraction: reading.peek().fraction,
        paused: kind === "paused",
        done: kind === "done",
      })
      cr.$dispose()
    })
    const redraw = () => area.queue_draw()
    for (const source of [timer, reading, settings]) onCleanup(source.subscribe(redraw))
  }

  function toggle() {
    const { kind } = timer.peek().state
    if (kind === "running") pauseTimer(id)
    else if (kind === "paused") resumeTimer(id)
    else restartTimer(id)
  }

  return (
    <box
      class={timer.as((t) => `dial ${t.state.kind}`)}
      orientation={alone.as((a) => (a ? Gtk.Orientation.VERTICAL : Gtk.Orientation.HORIZONTAL))}
      spacing={10}
    >
      <button
        class="dial-button"
        halign={align}
        tooltipText={timer.as((t) =>
          t.state.kind === "running" ? "Pause" : t.state.kind === "paused" ? "Resume" : "Start again",
        )}
        onClicked={toggle}
      >
        <Gtk.DrawingArea $={setup} contentWidth={size} contentHeight={size} />
      </button>
      <box orientation={Gtk.Orientation.VERTICAL} valign={Gtk.Align.CENTER}>
        <label
          class="timer-name"
          label={name}
          halign={align}
          ellipsize={Pango.EllipsizeMode.END}
          maxWidthChars={22}
        />
        <label class="dial-caption" label={caption} halign={align} />
        <label class="dial-hours" label={hours} halign={align} visible={hours.as((h) => h !== "")} />
      </box>
    </box>
  )
}
