import { test, eq, run } from "./harness"
import { COMMANDS, commandWord, findCommand, matchCommands } from "../lib/commands"

test("commandWord drops space, slashes and case", () => {
  eq(commandWord("  //Glances "), "glances")
  eq(commandWord("/"), "")
})

test("a bare slash suggests every command", () => eq(matchCommands("/").length, COMMANDS.length))

test("suggests by name or alias prefix", () => {
  eq(matchCommands("/gla").map((c) => c.name), ["glances"])
  eq(matchCommands("/to").map((c) => c.name), ["glances"])
  eq(matchCommands("/nope"), [])
})

test("Return needs an exact name or alias", () => {
  eq(findCommand("/glances")?.name, "glances")
  eq(findCommand("top")?.name, "glances")
  eq(findCommand("/gla"), null)
  eq(findCommand("/"), null)
})

test("names and aliases are unique", () => {
  const all = COMMANDS.flatMap((c) => [c.name, ...c.aliases])
  eq(new Set(all).size, all.length)
})

await run()
