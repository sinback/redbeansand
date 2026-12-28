/**
 * redbeansand settings: data shape, parsing and pure updates.
 *
 * No I/O or reactive state here, so it can be unit-tested. The live store
 * (file + state) is in ./settingsStore.ts.
 */

export const THEMES = ["classic", "gothic", "crt"] as const
/** Window and card styling for the whole workspace. */
export type Theme = (typeof THEMES)[number]

export const TIMER_VIEWS = ["digits", "dial"] as const
/** The timer card's countdowns: digits with controls, or calm emptying discs. */
export type TimerView = (typeof TIMER_VIEWS)[number]

export interface Settings {
  timers: {
    view: TimerView
  }
  appearance: {
    theme: Theme
  }
  calendar: {
    /** khal calendar names (displaynames) hidden from the widget. Still synced. */
    hidden: string[]
  }
  notifications: {
    /**
     * Desktop notifications for VALARMs in every visible calendar, not just
     * redbeansand's own. Off by default: the phone already notifies for Google's.
     */
    allCalendars: boolean
  }
}

export const DEFAULT_SETTINGS: Settings = {
  appearance: { theme: "gothic" },
  calendar: { hidden: [] },
  notifications: { allCalendars: false },
  timers: { view: "digits" },
}

export interface ParseResult {
  settings: Settings
  /** Set when the input was unusable and defaults (or partial values) were used. */
  warning?: string
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
}

/**
 * Parse the settings file's contents (null = no file). Never throws: a missing,
 * corrupt or partially invalid file falls back to defaults for whatever can't
 * be used, so a bad hand edit can't stop the app from starting.
 */
export function parseSettings(text: string | null): ParseResult {
  if (text === null || text.trim() === "") return { settings: DEFAULT_SETTINGS }

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return { settings: DEFAULT_SETTINGS, warning: `settings file is not valid JSON: ${e}` }
  }
  if (!isObject(raw)) {
    return { settings: DEFAULT_SETTINGS, warning: "settings file is not a JSON object" }
  }

  const warnings: string[] = []

  const calendar = isObject(raw.calendar) ? raw.calendar : {}
  const hiddenRaw = calendar.hidden ?? []
  let hidden: string[] = DEFAULT_SETTINGS.calendar.hidden
  if (!Array.isArray(hiddenRaw)) {
    warnings.push("calendar.hidden is not an array")
  } else {
    hidden = normalizeNames(hiddenRaw.filter((n): n is string => typeof n === "string"))
    if (hidden.length !== hiddenRaw.length) warnings.push("ignored non-string or duplicate calendar.hidden entries")
  }

  const notifications = isObject(raw.notifications) ? raw.notifications : {}
  let allCalendars = DEFAULT_SETTINGS.notifications.allCalendars
  if (typeof notifications.allCalendars === "boolean") allCalendars = notifications.allCalendars
  else if (notifications.allCalendars !== undefined) warnings.push("notifications.allCalendars is not a boolean")

  const appearance = isObject(raw.appearance) ? raw.appearance : {}
  let theme: Theme = DEFAULT_SETTINGS.appearance.theme
  if (THEMES.includes(appearance.theme as Theme)) theme = appearance.theme as Theme
  else if (appearance.theme !== undefined) warnings.push(`appearance.theme is not one of ${THEMES.join(", ")}`)

  const timers = isObject(raw.timers) ? raw.timers : {}
  let view: TimerView = DEFAULT_SETTINGS.timers.view
  if (TIMER_VIEWS.includes(timers.view as TimerView)) view = timers.view as TimerView
  else if (timers.view !== undefined) warnings.push(`timers.view is not one of ${TIMER_VIEWS.join(", ")}`)

  return {
    settings: {
      appearance: { theme },
      calendar: { hidden },
      notifications: { allCalendars },
      timers: { view },
    },
    warning: warnings.length ? warnings.join("; ") : undefined,
  }
}

export function serializeSettings(settings: Settings): string {
  return JSON.stringify(settings, null, 2) + "\n"
}

function normalizeNames(names: string[]): string[] {
  return [...new Set(names)].sort((a, b) => a.localeCompare(b))
}

/**
 * Return settings with `name` hidden or shown. Returns the *same object* when
 * nothing changes, so reactive state (compared with Object.is) doesn't fire.
 */
export function withCalendarHidden(settings: Settings, name: string, hidden: boolean): Settings {
  const isHidden = settings.calendar.hidden.includes(name)
  if (isHidden === hidden) return settings
  const next = hidden
    ? [...settings.calendar.hidden, name]
    : settings.calendar.hidden.filter((n) => n !== name)
  return { ...settings, calendar: { ...settings.calendar, hidden: normalizeNames(next) } }
}

/** Same object back when unchanged (see withCalendarHidden). */
export function withNotifyAllCalendars(settings: Settings, allCalendars: boolean): Settings {
  if (settings.notifications.allCalendars === allCalendars) return settings
  return { ...settings, notifications: { ...settings.notifications, allCalendars } }
}

/** Drop items belonging to hidden calendars. */
export function filterHidden<T extends { calendar: string }>(items: T[], hidden: string[]): T[] {
  if (hidden.length === 0) return items
  const set = new Set(hidden)
  return items.filter((i) => !set.has(i.calendar))
}

export interface CalendarRow {
  name: string
  /** Hidden in settings but unknown to khal (renamed or removed). */
  missing: boolean
}

/**
 * Rows for the settings list: known calendars sorted by name, then hidden
 * calendars khal no longer knows about (so they can still be un-hidden).
 */
export function calendarRows(known: string[], hidden: string[]): CalendarRow[] {
  const sorted = [...new Set(known)].sort((a, b) => a.localeCompare(b))
  const stale = hidden.filter((h) => !sorted.includes(h))
  return [
    ...sorted.map((name) => ({ name, missing: false })),
    ...stale.map((name) => ({ name, missing: true })),
  ]
}

/**
 * Stable key for a row widget. It includes `missing` so a row is rebuilt
 * when a calendar goes from unknown to known (e.g. khal's list arrives after
 * the panel was built), but not when it's merely hidden or shown.
 */
export function calendarRowKey(row: CalendarRow): string {
  return `${row.missing ? "missing" : "known"}:${row.name}`
}

/** Same object back when unchanged (see withCalendarHidden). */
export function withTheme(settings: Settings, theme: Theme): Settings {
  if (settings.appearance.theme === theme) return settings
  return { ...settings, appearance: { ...settings.appearance, theme } }
}

/** Same object back when unchanged (see withCalendarHidden). */
export function withTimerView(settings: Settings, view: TimerView): Settings {
  if (settings.timers.view === view) return settings
  return { ...settings, timers: { ...settings.timers, view } }
}
