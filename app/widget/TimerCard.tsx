import Pango from "gi://Pango"
import { Gtk } from "ags/gtk4"
import { createComputed, createState, For } from "ags"
import { now } from "../lib/clock"
import { pauseTimer, removeTimer, restartTimer, resumeTimer, startTimer, timers } from "../lib/timerStore"
import { currentStep, formatCountdown, formatLength, parseDuration, secondsLeft, type Timer } from "../lib/timers"
import { settingsOpen } from "./SettingsPanel"
import Framed from "./Framed"
import IconButton from "./IconButton"

/** One timer. Takes an id, so the row survives the timer's changes. */
function TimerRow({ id }: { id: string }) {
  let last: Timer
  // The row can outlive its timer by one update; keep showing what it had.
  const timer = createComputed(() => (last = timers().find((t) => t.id === id) ?? last))
  const kind = timer.as((t) => t.state.kind)
  const countdown = createComputed(() => formatCountdown(secondsLeft(timer(), now())))
  const detail = timer.as((t) => {
    if (t.state.kind === "done") return "Done"
    if (t.state.kind === "paused") return "Paused"
    return `of ${formatLength(currentStep(t).seconds)}`
  })

  return (
    <box class={kind.as((k) => `timer ${k}`)} orientation={Gtk.Orientation.VERTICAL}>
      <label
        class="timer-name"
        label={timer.as((t) => currentStep(t).name)}
        xalign={0}
        ellipsize={Pango.EllipsizeMode.END}
        maxWidthChars={22}
      />
      <box spacing={2}>
        <label class="digits" label={countdown} hexpand xalign={0} />
        <IconButton
          icon="media-playback-pause-symbolic"
          tooltip="Pause"
          visible={kind.as((k) => k === "running")}
          onClicked={() => pauseTimer(id)}
        />
        <IconButton
          icon="media-playback-start-symbolic"
          tooltip="Resume"
          visible={kind.as((k) => k === "paused")}
          onClicked={() => resumeTimer(id)}
        />
        <IconButton
          icon="view-refresh-symbolic"
          tooltip="Start again"
          visible={kind.as((k) => k === "done")}
          onClicked={() => restartTimer(id)}
        />
        <IconButton
          icon="window-close-symbolic"
          tooltip={kind.as((k) => (k === "done" ? "Dismiss" : "Cancel"))}
          onClicked={() => removeTimer(id)}
        />
      </box>
      <label class="timer-detail" label={detail} xalign={0} />
    </box>
  )
}

/** Name and length entries. */
function NewTimer() {
  const [problem, setProblem] = createState("")
  let name: Gtk.Entry
  let length: Gtk.Entry

  function start() {
    const seconds = parseDuration(length.text)
    if (seconds === null) {
      setProblem("Length: minutes, or like 90s, 1h30m, 4:30.")
      length.grab_focus()
      return
    }
    startTimer([{ name: name.text, seconds }])
    name.text = ""
    length.text = ""
    setProblem("")
  }

  return (
    <box class="new-timer" orientation={Gtk.Orientation.VERTICAL} spacing={6}>
      <box spacing={6}>
        <Gtk.Entry
          $={(self) => (name = self)}
          placeholderText="Name"
          hexpand
          widthChars={10}
          onActivate={start}
        />
        <Gtk.Entry
          $={(self) => (length = self)}
          placeholderText="Minutes"
          widthChars={7}
          maxWidthChars={7}
          onActivate={start}
        />
      </box>
      <button class="timer-button primary" halign={Gtk.Align.END} onClicked={start}>
        <label label="Start" />
      </button>
      <label
        class="timer-problem"
        label={problem}
        visible={problem.as((p) => p !== "")}
        xalign={0}
        wrap
        maxWidthChars={30}
      />
    </box>
  )
}

export default function TimerCard() {
  const ids = timers.as((ts) => ts.map((t) => t.id))

  return (
    <Framed
      class="timer-card"
      halign={Gtk.Align.START}
      valign={Gtk.Align.START}
      sensitive={settingsOpen.as((open) => !open)}
    >
      <label class="card-heading" label="Timers" xalign={0} />
      <Gtk.ScrolledWindow
        class="timer-list"
        hscrollbarPolicy={Gtk.PolicyType.NEVER}
        propagateNaturalHeight
        maxContentHeight={260}
        visible={ids.as((i) => i.length > 0)}
      >
        <box orientation={Gtk.Orientation.VERTICAL}>
          <For each={ids}>{(id) => <TimerRow id={id} />}</For>
        </box>
      </Gtk.ScrolledWindow>
      <NewTimer />
    </Framed>
  )
}
