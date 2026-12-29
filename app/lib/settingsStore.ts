import GLib from "gi://GLib"
import { createState } from "ags"
import { parseSettings, serializeSettings, withCalendarHidden, withNotifyAllCalendars, withTheme, type Settings, type Theme } from "./settings"
import { readText, writeText } from "./stateFile"

/**
 * Live settings: loaded once at startup from
 * $XDG_CONFIG_HOME/redbeansand/settings.json (override: RBS_SETTINGS_FILE),
 * saved on every change.
 */

export const SETTINGS_FILE =
  GLib.getenv("RBS_SETTINGS_FILE") ?? `${GLib.get_user_config_dir()}/redbeansand/settings.json`

function load(): Settings {
  const { settings, warning } = parseSettings(readText(SETTINGS_FILE, "settings"))
  if (warning) console.warn(`settings: ${SETTINGS_FILE}: ${warning}`)
  return settings
}

const save = (settings: Settings) => writeText(SETTINGS_FILE, "settings", serializeSettings(settings))

export const [settings, setSettingsState] = createState<Settings>(load())

export function setCalendarHidden(name: string, hidden: boolean) {
  const current = settings.peek()
  const next = withCalendarHidden(current, name, hidden)
  if (next === current) return
  setSettingsState(next)
  save(next)
}

export function setNotifyAllCalendars(allCalendars: boolean) {
  const current = settings.peek()
  const next = withNotifyAllCalendars(current, allCalendars)
  if (next === current) return
  setSettingsState(next)
  save(next)
}

export function setTheme(theme: Theme) {
  const current = settings.peek()
  const next = withTheme(current, theme)
  if (next === current) return
  setSettingsState(next)
  save(next)
}
