/**
 * The `/` launcher: a prompt overlaid on the home window, which a command
 * replaces with a terminal running it. One thing open at a time.
 */
import GLib from "gi://GLib"
import Gdk from "gi://Gdk?version=4.0"
import Pango from "gi://Pango"
import type Vte from "gi://Vte?version=3.91"
import { Gtk } from "ags/gtk4"
import { createComputed, createState, For } from "ags"
import { canRun } from "../lib/available"
import { COMMANDS, findCommand, matchCommands, type Command } from "../lib/commands"
import { describeExit, isBlockedKey, terminalColors } from "../lib/terminal"
import { settings } from "../lib/settingsStore"
import Framed from "./Framed"

type LauncherState =
  | { view: "closed" }
  | { view: "prompt" }
  | { view: "terminal"; command: Command }
  /** The command couldn't run, or died: say why instead. */
  | { view: "message"; command: Command; text: string; output: string }

const [launcher, setLauncher] = createState<LauncherState>({ view: "closed" })
const [query, setQuery] = createState("")

export const launcherOpen = launcher.as((s) => s.view !== "closed")
export const isLauncherOpen = () => launcher.peek().view !== "closed"

let entry: Gtk.Entry
let terminalHolder: Gtk.Box
let copyButton: Gtk.Button
const [copied, setCopied] = createState(false)
/** Names of commands whose check failed. */
const [unavailable, setUnavailable] = createState<string[]>([])

/** Run on each opening, so installing something takes effect right away. */
async function checkCommands() {
  const results = await Promise.all(COMMANDS.map((c) => canRun(c.check)))
  setUnavailable(COMMANDS.filter((_, i) => !results[i]).map((c) => c.name))
}

export function openLauncher() {
  if (isLauncherOpen()) return
  setLauncher({ view: "prompt" })
  void checkCommands()
  entry.set_text("/")
  entry.grab_focus_without_selecting()
  entry.set_position(-1)
}

function close() {
  setLauncher({ view: "closed" })
  const terminal = terminalHolder.get_first_child()
  if (terminal) terminalHolder.remove(terminal)
}

/** Keys for the parts with no terminal: a running program handles its own. */
export function launcherKey(keyval: number): boolean {
  const { view } = launcher.peek()
  if ((view === "prompt" && keyval === Gdk.KEY_Escape) ||
      (view === "message" && (keyval === Gdk.KEY_Escape || keyval === Gdk.KEY_q))) {
    close()
    return true
  }
  return false
}

function rgba(hex: string): Gdk.RGBA {
  const color = new Gdk.RGBA()
  color.parse(hex)
  return color
}

async function run(command: Command) {
  setLauncher({ view: "terminal", command })
  const fail = (text: string, output = "") => {
    close()
    if (output) console.error(`launcher: ${text}\n${output}`)
    setCopied(false)
    setLauncher({ view: "message", command, text, output })
    if (output) copyButton.grab_focus()
  }
  if (!GLib.find_program_in_path(command.argv[0])) {
    return fail(`${command.title} isn't installed. Try: ${command.install}`)
  }
  // Loaded on first use, so the app still starts without it.
  let vte: typeof Vte
  try {
    vte = (await import("gi://Vte?version=3.91")).default
  } catch (e) {
    console.error(`launcher: ${e}`)
    return fail("The terminal widget (vte4) isn't installed.")
  }

  const colors = terminalColors(settings.peek().appearance.theme)
  const terminal = new vte.Terminal({ hexpand: true, vexpand: true, scrollbackLines: 2000 })
  terminal.set_colors(rgba(colors.foreground), rgba(colors.background), colors.palette.map(rgba))
  terminal.set_clear_background(false)
  if (colors.font) terminal.set_font(Pango.FontDescription.from_string(colors.font))

  const keys = new Gtk.EventControllerKey({ propagationPhase: Gtk.PropagationPhase.CAPTURE })
  keys.connect("key-pressed", (_c, keyval, _code, state) => isBlockedKey(keyval, state))
  terminal.add_controller(keys)

  terminal.connect("child-exited", (_t, status) => {
    if (status === 0) return close()
    // What's left on screen once it has gone: its traceback or complaint.
    const [, row] = terminal.get_cursor_position()
    const [text] = terminal.get_text_range_format(vte.Format.TEXT, 0, 0, row + 1, 0)
    fail(`${command.title} stopped unexpectedly (${describeExit(status)}).`, text?.trim() ?? "")
  })

  terminalHolder.append(terminal)
  terminal.spawn_async(
    vte.PtyFlags.DEFAULT,
    GLib.get_home_dir(),
    command.argv,
    null,
    GLib.SpawnFlags.SEARCH_PATH,
    null,
    -1,
    null,
    (_t, _pid, error) => {
      if (error) fail(`Couldn't start ${command.title}: ${error.message}`)
    },
  )
  terminal.grab_focus()
}

/** Dimmer under the panel. A click closes the prompt, but not a running command. */
export function LauncherScrim() {
  return (
    <box class="scrim" visible={launcherOpen} hexpand vexpand>
      <Gtk.GestureClick
        onPressed={() => {
          if (launcher.peek().view === "prompt") close()
        }}
      />
    </box>
  )
}

export function LauncherPrompt() {
  const matches = query.as((q) => matchCommands(q))
  return (
    <Framed
      class="launcher-prompt"
      halign={Gtk.Align.CENTER}
      valign={Gtk.Align.CENTER}
      visible={launcher.as((s) => s.view === "prompt")}
    >
      <Gtk.Entry
        $={(self) => (entry = self)}
        onNotifyText={(self) => setQuery(self.text)}
        onActivate={(self) => {
          const command = findCommand(self.text)
          // A greyed-out command stays put, with its install hint showing.
          if (command && !unavailable.peek().includes(command.name)) void run(command)
        }}
      />
      <box orientation={Gtk.Orientation.VERTICAL}>
        <For each={matches}>
          {(c: Command) => {
            const missing = unavailable.as((names) => names.includes(c.name))
            return (
              <box class={missing.as((m) => (m ? "launcher-match unavailable" : "launcher-match"))} spacing={12}>
                <label class="name" label={`/${c.name}`} />
                <label
                  class="hint"
                  label={missing.as((m) => (m ? `Not available. Try: ${c.install}` : c.description))}
                  hexpand
                  xalign={1}
                />
              </box>
            )
          }}
        </For>
      </box>
      <label class="launcher-none" label="No such command." xalign={0} visible={matches.as((m) => m.length === 0)} />
    </Framed>
  )
}

export function LauncherTerminal() {
  return (
    <Framed
      class="launcher-terminal"
      frameClass="launcher-terminal-frame"
      halign={Gtk.Align.FILL}
      valign={Gtk.Align.FILL}
      visible={launcher.as((s) => s.view === "terminal")}
    >
      <box $={(self) => (terminalHolder = self)} hexpand vexpand />
    </Framed>
  )
}

export function LauncherMessage() {
  const message = createComputed(() => {
    const s = launcher()
    return s.view === "message" ? s : null
  })
  const output = message.as((m) => m?.output ?? "")
  const hasOutput = output.as((o) => o !== "")

  function copy(self: Gtk.Button) {
    const m = message.peek()
    if (!m) return
    self.get_clipboard().set_content(Gdk.ContentProvider.new_for_value(`${m.text}\n\n${m.output}\n`))
    setCopied(true)
  }

  return (
    <Framed
      class="launcher-prompt"
      halign={Gtk.Align.CENTER}
      valign={Gtk.Align.CENTER}
      visible={launcher.as((s) => s.view === "message")}
      spacing={8}
    >
      <label class="launcher-message" label={message.as((m) => m?.text ?? "")} wrap maxWidthChars={60} />
      <Gtk.ScrolledWindow
        // Open at the end, where a traceback names the error.
        $={(self) => {
          const scroll = self.get_vadjustment()
          // Deferred: this fires mid-layout, too late to move what's being drawn.
          scroll.connect("changed", () => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
              scroll.set_value(scroll.upper)
              return GLib.SOURCE_REMOVE
            })
          })
        }}
        class="launcher-output"
        visible={hasOutput}
        hscrollbarPolicy={Gtk.PolicyType.NEVER}
        propagateNaturalHeight
        maxContentHeight={420}
        widthRequest={820}
      >
        <label label={output} selectable wrap wrapMode={Pango.WrapMode.WORD_CHAR} xalign={0} yalign={0} />
      </Gtk.ScrolledWindow>
      <button
        $={(self) => (copyButton = self)}
        class="done"
        halign={Gtk.Align.CENTER}
        visible={hasOutput}
        onClicked={copy}
      >
        <label label={copied.as((c) => (c ? "Copied" : "Copy to clipboard"))} />
      </button>
      <label class="hint" label="q or Esc to close" />
    </Framed>
  )
}
