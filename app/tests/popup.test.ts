import { eq, ok, run, test } from "./harness"
import { popupBody, screenVisible } from "../lib/popup"

test("a popup shown late says when it was", () => {
  eq(popupBody("", 1000, 1001, String), "")
  eq(popupBody("", 1000, 2000, String), "At 1000")
  eq(popupBody("Next: Break (5m)", 1000, 1001, String), "Next: Break (5m)")
  eq(popupBody("Next: Break (5m)", 1000, 2000, String), "Next: Break (5m)\nAt 1000")
})

test("screenVisible: needs a real, lit monitor and no lock", () => {
  const on = JSON.stringify([{ name: "eDP-1", dpmsStatus: true }])
  const [locked, unlocked] = ['{"locked": true}', '{"locked": false}']
  ok(screenVisible(on, unlocked))
  ok(!screenVisible(on, locked))
  ok(!screenVisible(JSON.stringify([{ name: "eDP-1", dpmsStatus: false }]), unlocked))
  ok(!screenVisible(JSON.stringify([{ name: "FALLBACK", dpmsStatus: true }]), unlocked))
  ok(!screenVisible("[]", unlocked))
})

await run()
