/**
 * Timers: data shape, state changes, parsing and formatting.
 *
 * A timer is a sequence of one or more named steps (e.g. work / break / work)
 * that run back to back. Everything is wall-clock based: a running step stores
 * when it ends, so suspend, restarts and crashes don't lose time.
 *
 * No I/O or reactive state here, so it can be unit-tested. The live store is in
 * ./timerStore.ts. Timers are local app state, never calendar events.
 */

export interface Step {
  name: string
  seconds: number
}

export type TimerState =
  | { kind: "running"; endsAt: number }
  | { kind: "paused"; left: number }
  | { kind: "done"; at: number }

export interface Timer {
  id: string
  /** At least one. */
  steps: Step[]
  /** The current step (the last one when done). */
  index: number
  state: TimerState
}

/** A step ran out. */
export interface TimerEvent {
  timerId: string
  ended: Step
  /** The step that started, or null if the timer is finished. */
  next: Step | null
  /** When the step ran out, unix seconds. */
  at: number
}

export const MAX_STEP_SECONDS = 24 * 3600
export const MAX_STEPS = 50
export const DEFAULT_NAME = "Timer"

/** Trim names, default empty ones, and drop steps with no usable length. */
export function cleanSteps(steps: Step[]): Step[] {
  return steps
    .map((s) => ({
      name: s.name.trim() || DEFAULT_NAME,
      seconds: Math.min(MAX_STEP_SECONDS, Math.floor(s.seconds)),
    }))
    .filter((s) => s.seconds > 0)
    .slice(0, MAX_STEPS)
}

/** A running timer on its first step, or null if no step is usable. */
export function createTimer(id: string, steps: Step[], now: number): Timer | null {
  const clean = cleanSteps(steps)
  if (clean.length === 0) return null
  return { id, steps: clean, index: 0, state: { kind: "running", endsAt: now + clean[0].seconds } }
}

export function currentStep(t: Timer): Step {
  return t.steps[t.index]
}

export function nextStep(t: Timer): Step | null {
  return t.steps[t.index + 1] ?? null
}

/** Seconds left in the current step. */
export function secondsLeft(t: Timer, now: number): number {
  switch (t.state.kind) {
    case "done":
      return 0
    case "paused":
      return t.state.left
    case "running":
      // The UI's clock ticks once a second, so `now` can lag a fresh start.
      return Math.max(0, Math.min(currentStep(t).seconds, t.state.endsAt - now))
  }
}

/** Same object back if nothing changes (also for resume, advance). */
export function pause(t: Timer, now: number): Timer {
  if (t.state.kind !== "running") return t
  return { ...t, state: { kind: "paused", left: secondsLeft(t, now) } }
}

export function resume(t: Timer, now: number): Timer {
  if (t.state.kind !== "paused") return t
  return { ...t, state: { kind: "running", endsAt: now + t.state.left } }
}

/** End the current step now. A paused timer stays paused on the next step. */
export function skip(t: Timer, now: number): Timer {
  if (t.state.kind === "done") return t
  const next = nextStep(t)
  if (!next) return { ...t, state: { kind: "done", at: now } }
  const state: TimerState =
    t.state.kind === "paused" ? { kind: "paused", left: next.seconds } : { kind: "running", endsAt: now + next.seconds }
  return { ...t, index: t.index + 1, state }
}

/** The same steps again from the start. */
export function restart(t: Timer, now: number): Timer {
  return { ...t, index: 0, state: { kind: "running", endsAt: now + t.steps[0].seconds } }
}

/**
 * Move past every step that has run out by `now`. Each following step starts
 * when the previous one ended, not at `now`, so a sequence keeps its schedule
 * through a suspend or restart.
 */
export function advance(t: Timer, now: number): { timer: Timer; events: TimerEvent[] } {
  const events: TimerEvent[] = []
  let timer = t
  while (timer.state.kind === "running" && timer.state.endsAt <= now) {
    const at: number = timer.state.endsAt
    const next = nextStep(timer)
    events.push({ timerId: timer.id, ended: currentStep(timer), next, at })
    timer = next
      ? { ...timer, index: timer.index + 1, state: { kind: "running", endsAt: at + next.seconds } }
      : { ...timer, state: { kind: "done", at } }
  }
  return { timer, events }
}

/** Later than this after a step ended, its notification says so. */
export const LATE_SECONDS = 120

export function timerNotification(
  e: TimerEvent,
  now: number,
  formatTime: (unix: number) => string,
): { summary: string; body: string } {
  const summary = e.next ? `${e.ended.name} is over` : `${e.ended.name} is done`
  const parts: string[] = []
  if (e.next) parts.push(`Next: ${e.next.name} (${formatLength(e.next.seconds)})`)
  if (now - e.at > LATE_SECONDS) parts.push(`Ended at ${formatTime(e.at)}`)
  return { summary, body: parts.join("\n") }
}

const pad = (n: number) => String(n).padStart(2, "0")

/** "24:05", or "1:02:00" from an hour up. */
export function formatCountdown(seconds: number): string {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** "25m", "1h 30m", "90s" -> "1m 30s". */
export function formatLength(seconds: number): string {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  return [h && `${h}h`, m && `${m}m`, s && `${s}s`].filter(Boolean).join(" ") || "0s"
}

/**
 * A typed length in seconds, or null. Accepts "25" (minutes), "90s", "25m",
 * "1h30m", "1h 30", "1:30" (min:sec) and "1:00:00".
 */
export function parseDuration(text: string): number | null {
  const s = text.trim().toLowerCase()
  let seconds: number
  let m: RegExpExecArray | null
  if (/^\d+(\.\d+)?$/.test(s)) {
    seconds = Number(s) * 60
  } else if ((m = /^(?:(\d+):)?(\d+):([0-5]\d)$/.exec(s))) {
    seconds = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])
  } else if ((m = /^(?:(\d+)\s*h)?\s*(?:(\d+)(?!\d)\s*(?!s)(?:m(?:in)?)?)?\s*(?:(\d+)\s*s)?$/.exec(s))) {
    seconds = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
  } else {
    return null
  }
  seconds = Math.round(seconds)
  return seconds > 0 && seconds <= MAX_STEP_SECONDS ? seconds : null
}

/**
 * A comma-separated sequence, each "LENGTH [name]", e.g.
 * "25m Work, 5 Break". Null if any part has no valid length.
 */
export function parseSequence(text: string): Step[] | null {
  const steps: Step[] = []
  for (const part of text.split(",")) {
    const words = part.trim().split(/\s+/)
    // The longest leading run of words that reads as a length ("1h 30m Bake").
    let used = words.length
    while (used > 0 && parseDuration(words.slice(0, used).join(" ")) === null) used--
    if (used === 0) return null
    steps.push({ name: words.slice(used).join(" "), seconds: parseDuration(words.slice(0, used).join(" "))! })
  }
  return steps.length <= MAX_STEPS ? cleanSteps(steps) : null
}

/** Four 25-minute work blocks with short breaks, then a long one. */
export function pomodoroSteps(name = ""): Step[] {
  const work = { name: name.trim() || "Work", seconds: 25 * 60 }
  const short = { name: "Break", seconds: 5 * 60 }
  const long = { name: "Long break", seconds: 15 * 60 }
  return [work, short, work, short, work, short, work, long]
}

function isStep(v: any): v is Step {
  return typeof v?.name === "string" && Number.isInteger(v.seconds) && v.seconds > 0
}

function isState(v: any): v is TimerState {
  if (v?.kind === "running") return Number.isFinite(v.endsAt)
  if (v?.kind === "paused") return Number.isFinite(v.left) && v.left >= 0
  return v?.kind === "done" && Number.isFinite(v.at)
}

function isTimer(v: any): v is Timer {
  return (
    typeof v?.id === "string" &&
    Array.isArray(v.steps) &&
    v.steps.length > 0 &&
    v.steps.every(isStep) &&
    Number.isInteger(v.index) &&
    v.index >= 0 &&
    v.index < v.steps.length &&
    isState(v.state)
  )
}

/** Parse the timers file (null = no file). Never throws; bad entries are dropped. */
export function parseTimers(text: string | null): { timers: Timer[]; warning?: string } {
  if (text === null || text.trim() === "") return { timers: [] }
  let raw: any
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return { timers: [], warning: `not valid JSON: ${e}` }
  }
  if (!Array.isArray(raw?.timers)) return { timers: [], warning: "no timers list" }
  const timers = raw.timers.filter(isTimer)
  const dropped = raw.timers.length - timers.length
  return { timers, warning: dropped ? `ignored ${dropped} invalid timer(s)` : undefined }
}

export function serializeTimers(timers: Timer[]): string {
  return JSON.stringify({ timers }, null, 2) + "\n"
}

/** What the full circle of the ambient dial stands for, like a kitchen analog timer. */
export const DIAL_SECONDS = 3600

/**
 * The ambient dial's view of the time left: how much of the disc is filled,
 * and how many further whole hours are behind it (drawn as dots). 25 minutes
 * is 25/60 of a disc; 90 minutes is half a disc and one dot.
 */
export function dialReading(seconds: number): { fraction: number; hours: number } {
  if (seconds <= 0) return { fraction: 0, hours: 0 }
  const hours = Math.ceil(seconds / DIAL_SECONDS) - 1
  return { fraction: (seconds - hours * DIAL_SECONDS) / DIAL_SECONDS, hours }
}

/** A calm "19 min left": whole minutes, rounded up. */
export function roughTimeLeft(seconds: number): string {
  if (seconds < 60) return "under a minute left"
  const minutes = Math.ceil(seconds / 60)
  const [h, m] = [Math.floor(minutes / 60), minutes % 60]
  return `${[h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ")} left`
}
