import GLib from "gi://GLib"
import { createState } from "ags"
import { now } from "./clock"
import { unixNow } from "./time"
import { dismissTimerNotices, notify } from "./notify"
import {
  advance,
  createTimer,
  parseTimers,
  pause,
  restart,
  resume,
  serializeTimers,
  skip,
  timerNotification,
  type Step,
  type Timer,
} from "./timers"

/**
 * Live timers. This is the one way to create and control them, for the timer
 * card and for any other widget (e.g. recipes):
 *
 *   const id = startTimer([{ name: "Rice", seconds: 18 * 60 }])
 *
 * Saved to $XDG_STATE_HOME/redbeansand/timers.json (override: RBS_TIMERS_FILE)
 * on every change, so a crash or restart doesn't lose them.
 */

export const TIMERS_FILE =
  GLib.getenv("RBS_TIMERS_FILE") ?? `${GLib.get_user_state_dir()}/redbeansand/timers.json`

function load(): Timer[] {
  let text: string | null = null
  try {
    const [ok, bytes] = GLib.file_get_contents(TIMERS_FILE)
    if (ok) text = new TextDecoder().decode(bytes)
  } catch (e) {
    if (!(e instanceof GLib.Error && e.matches(GLib.FileError, GLib.FileError.NOENT))) {
      console.error(`timers: can't read ${TIMERS_FILE}: ${e}`)
    }
  }
  const { timers, warning } = parseTimers(text)
  if (warning) console.warn(`timers: ${TIMERS_FILE}: ${warning}`)
  return timers
}

export const [timers, setTimersState] = createState<Timer[]>(load())

function commit(next: Timer[]) {
  setTimersState(next)
  try {
    GLib.mkdir_with_parents(GLib.path_get_dirname(TIMERS_FILE), 0o755)
    // Atomic: written to a temp file and renamed into place.
    GLib.file_set_contents(TIMERS_FILE, serializeTimers(next))
  } catch (e) {
    console.error(`timers: can't write ${TIMERS_FILE}: ${e}`)
  }
}

function change(id: string, fn: (t: Timer, now: number) => Timer) {
  const current = timers.peek()
  const next = current.map((t) => (t.id === id ? fn(t, unixNow()) : t))
  if (next.some((t, i) => t !== current[i])) commit(next)
}

/** Start a timer running its steps in order. Returns its id, or null if no step has a length. */
export function startTimer(steps: Step[]): string | null {
  const timer = createTimer(GLib.uuid_string_random(), steps, unixNow())
  if (!timer) return null
  commit([...timers.peek(), timer])
  return timer.id
}

export const pauseTimer = (id: string) => change(id, pause)
export const resumeTimer = (id: string) => change(id, resume)
export const skipStep = (id: string) => change(id, skip)

export function restartTimer(id: string) {
  dismissTimerNotices(id)
  change(id, restart)
}

/** Cancel a timer, or dismiss a finished one. */
export function removeTimer(id: string) {
  dismissTimerNotices(id)
  const current = timers.peek()
  const next = current.filter((t) => t.id !== id)
  if (next.length !== current.length) commit(next)
}

/** Move timers past the steps that ran out, and notify. */
function tick() {
  const t = unixNow()
  const results = timers.peek().map((timer) => advance(timer, t))
  if (results.every((r) => r.events.length === 0)) return
  commit(results.map((r) => r.timer))
  for (const { events } of results) {
    // After a suspend several steps may have passed; only the latest matters.
    const last = events[events.length - 1]
    if (!last) continue
    const { summary, body } = timerNotification(last)
    notify(summary, body, { at: last.at, finishedTimer: last.next ? undefined : last.timerId })
  }
}

let started = false
export function startTimers() {
  if (started) return
  started = true
  tick() // whatever ran out while the app wasn't running
  now.subscribe(tick)
}
