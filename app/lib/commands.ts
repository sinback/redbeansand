/**
 * The launcher's `/` commands. Pure data and matching, no I/O, so it can be
 * unit-tested. Add a command here; widget/Launcher.tsx runs it.
 */

export interface Command {
  /** Typed as `/name`. */
  name: string
  aliases: string[]
  description: string
  /** What runs in the launcher's terminal. */
  argv: string[]
  /** Exits 0 if the command can run; otherwise it's greyed out. */
  check: string[]
  /** How to get it, shown when it can't run. */
  install: string
  /** Shown to people: "Glances isn't installed." */
  title: string
}

export const COMMANDS: Command[] = [
  {
    name: "glances",
    aliases: ["top"],
    description: "Processes, CPU, memory and network",
    argv: ["glances"],
    check: ["glances", "-V"],
    install: "pip install glances",
    title: "Glances",
  },
]

/** What was typed, without surrounding space or the leading slash. */
export function commandWord(input: string): string {
  return input.trim().replace(/^\/+/, "").toLowerCase()
}

/** Commands to suggest while typing: a name or alias starts with the input. */
export function matchCommands(input: string, commands = COMMANDS): Command[] {
  const word = commandWord(input)
  return commands.filter((c) => [c.name, ...c.aliases].some((n) => n.startsWith(word)))
}

/** The command Return runs: an exact name or alias. */
export function findCommand(input: string, commands = COMMANDS): Command | null {
  const word = commandWord(input)
  return commands.find((c) => c.name === word || c.aliases.includes(word)) ?? null
}
