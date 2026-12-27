import { exit } from "system"

/**
 * Minimal test harness for GJS (no npm test framework needed).
 *
 *   import { test, eq, run } from "./harness"
 *   test("adds", () => eq(1 + 1, 2))
 *   await run()
 *
 * Run with dev/test, which bundles each tests/*.test.ts with `ags bundle` and
 * executes it under gjs, so tests can use real GLib.
 */

type TestFn = () => void | Promise<void>
const tests: { name: string; fn: TestFn }[] = []

export function test(name: string, fn: TestFn) {
  tests.push({ name, fn })
}

export class AssertionError extends Error {}

function show(v: unknown): string {
  try {
    return JSON.stringify(v)
  } catch {
    return String(v)
  }
}

export function ok(cond: unknown, msg = "expected truthy"): asserts cond {
  if (!cond) throw new AssertionError(msg)
}

/** Deep equality via JSON (fine for the plain data these tests compare). */
export function eq<T>(actual: T, expected: T, msg?: string) {
  if (show(actual) !== show(expected)) {
    throw new AssertionError(`${msg ? msg + ": " : ""}expected ${show(expected)}, got ${show(actual)}`)
  }
}

export async function throws(fn: () => unknown, match?: RegExp) {
  try {
    await fn()
  } catch (e) {
    if (match && !match.test(String(e instanceof Error ? e.message : e))) {
      throw new AssertionError(`threw ${show(String(e))}, expected to match ${match}`)
    }
    return
  }
  throw new AssertionError("expected to throw")
}

export async function run() {
  let failed = 0
  for (const { name, fn } of tests) {
    try {
      await fn()
      print(`  ok   ${name}`)
    } catch (e) {
      failed++
      print(`  FAIL ${name}\n       ${e instanceof Error ? e.message : e}`)
    }
  }
  print(`${tests.length - failed}/${tests.length} passed`)
  exit(failed ? 1 : 0)
}
