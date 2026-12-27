/**
 * Pure alarm scheduling: which VALARMs are due between two checks, and what
 * their notifications say. The live side (clock ticks, notify-send) is in
 * ./notifier.ts.
 *
 * Model: the notifier remembers when it last checked. Each check fires every
 * alarm whose trigger time falls in (lastCheck, now]. That interval
 * naturally covers time spent suspended, so alarms that came due while the
 * laptop slept fire on wake. Ones well past due are marked "missed", and
 * very old ones are collapsed into a single summary.
 */

import { formatDuration } from "./relative"

/** Calendars whose alarms always notify (redbeansand's own reminders). */
export const REDBEANSAND_CALENDARS = ["redbeansand reminders", "redbeansand (local)"]

export interface AlarmSource {
  uid: string
  title: string
  calendar: string
  location: string
  /** Event start, unix seconds. */
  start: number
  alarms: { offset: number; description: string }[]
}

export interface AlarmInstance {
  /** Stable identity: one alarm of one occurrence of one event. */
  key: string
  /** When the alarm triggers, unix seconds. */
  fireAt: number
  eventStart: number
  title: string
  calendar: string
  location: string
}

export function alarmInstances(events: AlarmSource[]): AlarmInstance[] {
  const seen = new Map<string, AlarmInstance>()
  for (const ev of events) {
    for (const a of ev.alarms) {
      const key = `${ev.uid}@${ev.start}#${a.offset}`
      if (seen.has(key)) continue
      seen.set(key, {
        key,
        fireAt: ev.start + a.offset,
        eventStart: ev.start,
        title: ev.title,
        calendar: ev.calendar,
        location: ev.location,
      })
    }
  }
  return [...seen.values()].sort((a, b) => a.fireAt - b.fireAt)
}

/** Which calendars' alarms notify: redbeansand's always, others only if enabled. */
export function shouldNotify(calendar: string, allCalendars: boolean): boolean {
  return allCalendars || REDBEANSAND_CALENDARS.includes(calendar)
}

export interface DueOptions {
  /** Fired later than this after the trigger counts as "missed". */
  graceSeconds: number
  /** Missed by more than this: summarized instead of notified one by one. */
  maxMissedSeconds: number
}

export const DEFAULT_DUE_OPTIONS: DueOptions = { graceSeconds: 120, maxMissedSeconds: 6 * 3600 }

export interface DuePlan {
  /** Notify each of these individually. */
  fire: { alarm: AlarmInstance; missed: boolean }[]
  /** Too old to notify individually; mention them in one summary. */
  stale: AlarmInstance[]
}

export function dueAlarms(
  alarms: AlarmInstance[],
  lastCheck: number,
  now: number,
  opts: DueOptions = DEFAULT_DUE_OPTIONS,
): DuePlan {
  const plan: DuePlan = { fire: [], stale: [] }
  if (now <= lastCheck) return plan // no time passed, or the clock went backwards
  for (const alarm of alarms) {
    if (alarm.fireAt <= lastCheck || alarm.fireAt > now) continue
    const late = now - alarm.fireAt
    if (late > opts.maxMissedSeconds) plan.stale.push(alarm)
    else plan.fire.push({ alarm, missed: late > opts.graceSeconds })
  }
  return plan
}

/**
 * Notification body, e.g. "in 10 min · 23:47 · Kitchen", "now · 23:47",
 * "started 5 min ago · 23:47", or "missed while away · was at 23:47".
 */
export function notificationBody(
  alarm: AlarmInstance,
  now: number,
  missed: boolean,
  formatTime: (unix: number) => string,
): string {
  const at = formatTime(alarm.eventStart)
  let when: string
  if (missed) when = `missed while away · was at ${at}`
  else {
    const until = alarm.eventStart - now
    if (until >= 60) when = `in ${formatDuration(until)} · ${at}`
    else if (until > -60) when = `now · ${at}`
    else when = `started ${formatDuration(-until)} ago · ${at}`
  }
  return alarm.location ? `${when} · ${alarm.location}` : when
}

export function staleSummary(stale: AlarmInstance[]): { summary: string; body: string } {
  const n = stale.length
  const titles = stale.slice(0, 3).map((a) => a.title)
  const more = n > 3 ? `, and ${n - 3} more` : ""
  return {
    summary: `${n} reminder${n === 1 ? "" : "s"} missed while away`,
    body: titles.join(", ") + more,
  }
}
