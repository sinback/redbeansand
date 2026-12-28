import { test, eq, run } from "./harness"
import { canRun } from "../lib/available"

test("a program that exits 0 can run", async () => eq(await canRun(["true"]), true))
test("one that fails, like a pyenv shim with no version, can't", async () =>
  eq(await canRun(["sh", "-c", "exit 127"]), false))
test("one that isn't there can't", async () => eq(await canRun(["no-such-program"]), false))

await run()
