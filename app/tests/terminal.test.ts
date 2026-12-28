import Gdk from "gi://Gdk?version=4.0"
import { test, eq, run } from "./harness"
import { describeExit, isBlockedKey, isLauncherKey, terminalColors } from "../lib/terminal"
import { THEMES } from "../lib/settings"

const CTRL = Gdk.ModifierType.CONTROL_MASK

test("every theme has 16 parseable colors", () => {
  for (const theme of THEMES) {
    const { palette, foreground, background } = terminalColors(theme)
    eq(palette.length, 16, theme)
    for (const c of [foreground, background, ...palette]) eq(new Gdk.RGBA().parse(c), true, c)
  }
})

test("keys that would quit or freeze the program are blocked", () => {
  eq(isBlockedKey(Gdk.KEY_Escape, 0), true)
  eq(isBlockedKey(Gdk.KEY_c, CTRL), true)
  eq(isBlockedKey(Gdk.KEY_bracketleft, CTRL), true)
})

test("q, slash and arrows reach the program", () => {
  for (const key of [Gdk.KEY_q, Gdk.KEY_c, Gdk.KEY_slash, Gdk.KEY_Up]) eq(isBlockedKey(key, 0), false)
})

test("only an unmodified slash opens the launcher", () => {
  eq(isLauncherKey(Gdk.KEY_slash, 0), true)
  eq(isLauncherKey(Gdk.KEY_slash, Gdk.ModifierType.SHIFT_MASK), true)
  eq(isLauncherKey(Gdk.KEY_slash, CTRL), false)
  eq(isLauncherKey(Gdk.KEY_q, 0), false)
})

test("wait statuses are decoded", () => {
  eq(describeExit(127 << 8), "exit status 127")
  eq(describeExit(9), "killed by signal 9")
})

await run()
