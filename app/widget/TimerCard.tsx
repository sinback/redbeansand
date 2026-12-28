import Pango from "gi://Pango"
import { Gtk } from "ags/gtk4"
import { createComputed, createState, For } from "ags"
import { now } from "../lib/clock"
import { setTimerView, settings } from "../lib/settingsStore"
import TimerDial from "./TimerDial"
import {
  pauseTimer,
  removeTimer,
  restartTimer,
  resumeTimer,
  skipStep,
  startTimer,
  timers,
} from "../lib/timerStore"
import {
  currentStep,
  formatCountdown,
  formatLength,
  nextStep,
  parseDuration,
  pomodoroSteps,
  secondsLeft,
  type Step,
  type Timer,
} from "../lib/timers"
import { settingsOpen } from "./SettingsPanel"
import Framed from "./Framed"

function IconButton(props: { icon: any; tooltip: any; onClicked: () => void; visible?: any }) {
  return (
    <button
      class="icon-button"
      tooltipText={props.tooltip}
      visible={props.visible ?? true}
      onClicked={props.onClicked}
    >
      <Gtk.Image iconName={props.icon} />
    </button>
  )
}

/** One timer. Takes an id, so the row survives the timer's changes. */
function TimerRow({ id }: { id: string }) {
  let last: Timer
  // The row can outlive its timer by one update; keep showing what it had.
  const timer = createComputed(() => (last = timers().find((t) => t.id === id) ?? last))
  const kind = timer.as((t) => t.state.kind)
  const countdown = createComputed(() => formatCountdown(secondsLeft(timer(), now())))
  const progress = timer.as((t) => (t.steps.length > 1 ? `${t.index + 1} of ${t.steps.length}` : ""))
  const detail = timer.as((t) => {
    if (t.state.kind === "done") return "Done"
    const next = nextStep(t)
    const then = next ? `next: ${next.name} ${formatLength(next.seconds)}` : ""
    if (t.state.kind === "paused") return then ? `Paused · ${then}` : "Paused"
    return then ? then[0].toUpperCase() + then.slice(1) : `of ${formatLength(currentStep(t).seconds)}`
  })

  return (
    <box class={kind.as((k) => `timer ${k}`)} orientation={Gtk.Orientation.VERTICAL}>
      <box spacing={8}>
        <label
          class="timer-name"
          label={timer.as((t) => currentStep(t).name)}
          hexpand
          xalign={0}
          ellipsize={Pango.EllipsizeMode.END}
          maxWidthChars={22}
        />
        <label class="timer-progress" label={progress} />
      </box>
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
          icon="media-skip-forward-symbolic"
          tooltip="Skip to the next step"
          visible={timer.as((t) => t.state.kind !== "done" && nextStep(t) !== null)}
          onClicked={() => skipStep(id)}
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

/** Name and length entries; "+" queues steps to build a sequence. */
function NewTimer() {
  const [planned, setPlanned] = createState<Step[]>([])
  const [problem, setProblem] = createState("")
  let name: Gtk.Entry
  let length: Gtk.Entry

  /** The step typed in the entries, or null (with a message) if its length won't parse. */
  function typedStep(): Step | null {
    const seconds = parseDuration(length.text)
    if (seconds === null) {
      setProblem("Length: minutes, or like 90s, 1h30m, 4:30.")
      length.grab_focus()
      return null
    }
    return { name: name.text, seconds }
  }

  function clear() {
    name.text = ""
    length.text = ""
    setProblem("")
  }

  function addStep() {
    const step = typedStep()
    if (!step) return
    setPlanned([...planned.peek(), step])
    clear()
    name.grab_focus()
  }

  function start() {
    // With steps queued, empty entries just mean "start those".
    const blank = !name.text.trim() && !length.text.trim()
    let steps = planned.peek()
    if (!blank || steps.length === 0) {
      const step = typedStep()
      if (!step) return
      steps = [...steps, step]
    }
    startTimer(steps)
    setPlanned([])
    clear()
  }

  function pomodoro() {
    startTimer(pomodoroSteps(name.text))
    clear()
  }

  return (
    <box class="new-timer" orientation={Gtk.Orientation.VERTICAL} spacing={6}>
      <box orientation={Gtk.Orientation.VERTICAL} visible={planned.as((p) => p.length > 0)}>
        <For each={planned}>
          {(step, index) => (
            <box class="planned-step">
              <label
                label={`${step.name.trim() || "Timer"} · ${formatLength(step.seconds)}`}
                hexpand
                xalign={0}
                ellipsize={Pango.EllipsizeMode.END}
                maxWidthChars={24}
              />
              <IconButton
                icon="list-remove-symbolic"
                tooltip="Remove step"
                onClicked={() => setPlanned(planned.peek().filter((_, i) => i !== index.peek()))}
              />
            </box>
          )}
        </For>
      </box>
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
      <box spacing={6}>
        <button class="timer-button" tooltipText="Queue this step, then add another" onClicked={addStep}>
          <label label="+ Step" />
        </button>
        <button
          class="timer-button"
          tooltipText="4 × 25 min work, 5 min breaks, then 15 min"
          onClicked={pomodoro}
        >
          <label label="Pomodoro" />
        </button>
        <button class="timer-button primary" hexpand halign={Gtk.Align.END} onClicked={start}>
          <label label="Start" />
        </button>
      </box>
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
  const dial = settings.as((s) => s.timers.view === "dial")
  const none = ids.as((i) => i.length === 0)

  return (
    <Framed
      class="timer-card"
      halign={Gtk.Align.START}
      valign={Gtk.Align.START}
      sensitive={settingsOpen.as((open) => !open)}
    >
      <box>
        <label class="card-heading" label="Timers" hexpand xalign={0} />
        <button
          class="view-toggle"
          tooltipText={dial.as((d) => (d ? "Show digits and controls" : "Show as emptying discs"))}
          onClicked={() => setTimerView(dial.peek() ? "digits" : "dial")}
        >
          <label label={dial.as((d) => (d ? "Digits" : "Dial"))} />
        </button>
      </box>
      <Gtk.ScrolledWindow
        class="timer-list"
        hscrollbarPolicy={Gtk.PolicyType.NEVER}
        propagateNaturalHeight
        maxContentHeight={320}
        visible={createComputed(() => !dial() && !none())}
      >
        <box orientation={Gtk.Orientation.VERTICAL}>
          <For each={ids}>{(id) => <TimerRow id={id} />}</For>
        </box>
      </Gtk.ScrolledWindow>
      <Gtk.ScrolledWindow
        class="dial-list"
        hscrollbarPolicy={Gtk.PolicyType.NEVER}
        propagateNaturalHeight
        maxContentHeight={420}
        visible={createComputed(() => dial() && !none())}
      >
        <box orientation={Gtk.Orientation.VERTICAL} spacing={10}>
          <For each={ids}>{(id) => <TimerDial id={id} />}</For>
        </box>
      </Gtk.ScrolledWindow>
      {/* The dial view stays quiet; the form comes back when there's nothing to watch. */}
      <box orientation={Gtk.Orientation.VERTICAL} visible={createComputed(() => !dial() || none())}>
        <NewTimer />
      </box>
    </Framed>
  )
}
