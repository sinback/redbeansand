import GLib from "gi://GLib"
import { createState } from "ags"
import { parseSettings, serializeSettings, withCalendarHidden, withNotifyAllCalendars, withTheme, withTimerView, type Settings, type Theme, type TimerView } from "./settings"

/**
 * Live settings: loaded once at startup from
 * $XDG_CONFIG_HOME/redbeansand/settings.json (override: RBS_SETTINGS_FILE),
 * saved on every change.
 */

export const SETTINGS_FILE =
  GLib.getenv("RBS_SETTINGS_FILE") ?? `${GLib.get_user_config_dir()}/redbeansand/settings.json`

function load(): Settings {
  let text: string | null = null
  try {
    const [ok, bytes] = GLib.file_get_contents(SETTINGS_FILE)
    if (ok) text = new TextDecoder().decode(bytes)
  } catch (e) {
    if (!(e instanceof GLib.Error && e.matches(GLib.FileError, GLib.FileError.NOENT))) {
      console.error(`settings: can't read ${SETTINGS_FILE}: ${e}`)
    }
  }
  const { settings, warning } = parseSettings(text)
  if (warning) console.warn(`settings: ${SETTINGS_FILE}: ${warning}`)
  return settings
}

function save(settings: Settings) {
  try {
    GLib.mkdir_with_parents(GLib.path_get_dirname(SETTINGS_FILE), 0o755)
    // file_set_contents writes a temp file and renames it into place (atomic).
    GLib.file_set_contents(SETTINGS_FILE, serializeSettings(settings))
  } catch (e) {
    console.error(`settings: can't write ${SETTINGS_FILE}: ${e}`)
  }
}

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

export function setTimerView(view: TimerView) {
  const current = settings.peek()
  const next = withTimerView(current, view)
  if (next === current) return
  setSettingsState(next)
  save(next)
}
