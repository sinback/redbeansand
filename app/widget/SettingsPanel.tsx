import GLib from "gi://GLib"
import Pango from "gi://Pango"
import { Gtk } from "ags/gtk4"
import { createComputed, createState, For, onCleanup } from "ags"
import { calendars, calendarColors, reloadCalendars } from "../lib/calendar"
import { calendarRowKey, calendarRows, THEMES, type CalendarRow, type Theme } from "../lib/settings"
import Framed from "./Framed"
import { timeFrozen } from "../lib/time"
import { settings, setCalendarHidden, setNotifyAllCalendars, setTheme, SETTINGS_FILE } from "../lib/settingsStore"

/**
 * In-window settings "dialog": a card overlaid on the home window (plus a
 * scrim that makes it modal), rather than a separate toplevel that Hyprland
 * would tile next to the app.
 */

export const [settingsOpen, setSettingsOpen] = createState(false)

export function openSettings() {
  void reloadCalendars()
  setSettingsOpen(true)
}

export function closeSettings() {
  setSettingsOpen(false)
}

const rows = createComputed(() => calendarRows(calendars(), settings().calendar.hidden))

const THEME_NAMES: Record<Theme, string> = { classic: "Classic", gothic: "Gothic", crt: "CRT" }

function CalendarRowView({ name, missing }: CalendarRow) {
  return (
    <box class="calendar-row" spacing={10}>
      <box
        class="dot"
        valign={Gtk.Align.CENTER}
        css={calendarColors.as((c) => (c[name] ? `background-color: ${c[name]};` : ""))}
      />
      <label
        class={missing ? "name missing" : "name"}
        label={missing ? `${name} (not found)` : name}
        tooltipText={name}
        xalign={0}
        hexpand
        ellipsize={Pango.EllipsizeMode.END}
        maxWidthChars={34}
      />
      <Gtk.Switch
        valign={Gtk.Align.CENTER}
        active={settings.as((s) => !s.calendar.hidden.includes(name))}
        onNotifyActive={(self) => setCalendarHidden(name, !self.active)}
      />
    </box>
  )
}

/** Full-window dimmer under the panel; clicking it closes the panel. */
export function SettingsScrim() {
  return (
    <box class="scrim" visible={settingsOpen} hexpand vexpand>
      <Gtk.GestureClick onPressed={closeSettings} />
    </box>
  )
}

export default function SettingsPanel() {
  // Screenshots use a random temp file; show the usual path so they repeat.
  const shownPath = timeFrozen
    ? "~/.config/redbeansand/settings.json"
    : SETTINGS_FILE.replace(GLib.get_home_dir(), "~")

  // Move keyboard focus into the panel when it opens.
  function setup(self: Gtk.Box) {
    onCleanup(
      settingsOpen.subscribe(() => {
        if (settingsOpen.peek()) self.child_focus(Gtk.DirectionType.TAB_FORWARD)
      }),
    )
  }

  return (
    <Framed
      $={setup}
      class="settings-panel"
      halign={Gtk.Align.CENTER}
      valign={Gtk.Align.CENTER}
      visible={settingsOpen}
    >
      <box class="header">
        <label class="title" label="Settings" hexpand xalign={0} />
        <button class="icon-button" tooltipText="Close (Esc)" onClicked={closeSettings}>
          <Gtk.Image iconName="window-close-symbolic" />
        </button>
      </box>

      <label class="section" label="Style" xalign={0} />
      <box class="theme-picker" spacing={8} homogeneous>
        {THEMES.map((theme) => (
          <button
            class={settings.as((s) => (s.appearance.theme === theme ? "theme-choice selected" : "theme-choice"))}
            onClicked={() => setTheme(theme)}
          >
            <label label={THEME_NAMES[theme]} />
          </button>
        ))}
      </box>

      <label class="section" label="Calendars" xalign={0} />
      <label
        class="hint"
        label="Hidden calendars keep syncing from Google; they just aren't shown on the card."
        wrap
        maxWidthChars={44}
        xalign={0}
      />
      <Gtk.ScrolledWindow
        class="calendar-list"
        hscrollbarPolicy={Gtk.PolicyType.NEVER}
        propagateNaturalHeight
        maxContentHeight={360}
      >
        <box orientation={Gtk.Orientation.VERTICAL}>
          <For each={rows} id={calendarRowKey}>
            {(r) => <CalendarRowView name={r.name} missing={r.missing} />}
          </For>
        </box>
      </Gtk.ScrolledWindow>

      <label class="section" label="Notifications" xalign={0} />
      <box class="calendar-row" spacing={10}>
        <label
          class="name"
          label="Desktop notifications for all visible calendars"
          xalign={0}
          hexpand
          wrap
          maxWidthChars={34}
        />
        <Gtk.Switch
          valign={Gtk.Align.CENTER}
          active={settings.as((s) => s.notifications.allCalendars)}
          onNotifyActive={(self) => setNotifyAllCalendars(self.active)}
        />
      </box>
      <label
        class="hint"
        label="redbeansand's own reminders always notify. Off means other calendars' reminders only reach your phone."
        wrap
        maxWidthChars={44}
        xalign={0}
      />

      <box class="footer">
        <label class="hint path" label={`Saved to ${shownPath}`} hexpand xalign={0} />
        <button class="done" onClicked={closeSettings}>
          <label label="Done" />
        </button>
      </box>
    </Framed>
  )
}
