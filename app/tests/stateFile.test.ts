import GLib from "gi://GLib"
import { eq, run, test } from "./harness"
import { readText, writeText } from "../lib/stateFile"

const dir = GLib.get_user_runtime_dir() // a temp dir, see dev/test

test("a missing file reads as null", () => {
  eq(readText(`${dir}/none.json`, "test"), null)
})

test("writing creates the directory, and replaces what was there", () => {
  const path = `${dir}/new/state.json`
  writeText(path, "test", "one\n")
  writeText(path, "test", "döner\n")
  eq(readText(path, "test"), "döner\n")
})

test("failures don't throw", () => {
  writeText(`${dir}/file`, "test", "")
  writeText(`${dir}/file/state.json`, "test", "x") // its parent is a file
  eq(readText(dir, "test"), null) // a directory
})

await run()
