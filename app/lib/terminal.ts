/**
 * How the launcher's embedded terminal looks and which keys it gets. Pure, so
 * it can be unit-tested.
 */
import Gdk from "gi://Gdk?version=4.0"
import type { Theme } from "./settings"

export interface TerminalColors {
  foreground: string
  /** Only painted behind highlighted text: the panel shows through elsewhere. */
  background: string
  /** The 16 ANSI colors: black, red, green, yellow, blue, magenta, cyan, white, then bright. */
  palette: string[]
  /** Pango font description, or null for the system monospace font. */
  font: string | null
}

// Glances draws section titles in "white", so white is the cards' heading
// amber. Green, blue, magenta and red are its ok-to-critical scale, and have to
// stay tellable apart.
const PLUM: TerminalColors = {
  foreground: "#f3e3cf",
  background: "#2b1630",
  palette: [
    "#1c0d21", "#e0554a", "#a9c46c", "#e3a33a", "#8fa6e8", "#d183c6", "#7fc2b8", "#e3a33a",
    "#8a7390", "#ff7b6e", "#c4df85", "#ffc261", "#b0c2ff", "#eea6e3", "#a0ded5", "#fff4e4",
  ],
  font: null,
}

const CRT: TerminalColors = {
  foreground: "#ffb641",
  background: "#1a0d08",
  palette: [
    "#0d0705", "#ff5a3c", "#c9d24a", "#ffb641", "#8fb4d9", "#e58bb0", "#9fd0a8", "#ffd58a",
    "#8a6a3a", "#ff8266", "#e2ea6c", "#ffcb70", "#b3d2f2", "#ffaccb", "#bfeac6", "#fff0c9",
  ],
  font: "3270 Nerd Font Mono 13",
}

export function terminalColors(theme: Theme): TerminalColors {
  return theme === "crt" ? CRT : PLUM
}

/**
 * Keys the terminal never sees. Only `q` closes the panel, and these would
 * also quit or freeze the program: Esc (and Ctrl+[, the same byte), Ctrl+C,
 * Ctrl+\ and Ctrl+Z.
 */
export function isBlockedKey(keyval: number, state: number): boolean {
  if (keyval === Gdk.KEY_Escape) return true
  if (!(state & Gdk.ModifierType.CONTROL_MASK)) return false
  return [Gdk.KEY_c, Gdk.KEY_C, Gdk.KEY_z, Gdk.KEY_Z, Gdk.KEY_backslash, Gdk.KEY_bracketleft].includes(keyval)
}

/** `/` with no Ctrl, Alt or Super opens the launcher. */
export function isLauncherKey(keyval: number, state: number): boolean {
  const { CONTROL_MASK, ALT_MASK, SUPER_MASK } = Gdk.ModifierType
  if (state & (CONTROL_MASK | ALT_MASK | SUPER_MASK)) return false
  return keyval === Gdk.KEY_slash || keyval === Gdk.KEY_KP_Divide
}

/** A wait status, as VTE reports it, in words. */
export function describeExit(status: number): string {
  const signal = status & 0x7f
  return signal ? `killed by signal ${signal}` : `exit status ${status >> 8}`
}
