import { test, eq, ok, throws, run } from "./harness"
import { backoffCeiling, backoffDelay, retry } from "../lib/retry"

test("ceiling doubles from base", () => {
  eq([0, 1, 2, 3].map((n) => backoffCeiling(n, 250, 100_000)), [250, 500, 1000, 2000])
})

test("ceiling is capped at max", () => {
  eq(backoffCeiling(10, 250, 8000), 8000)
  eq(backoffCeiling(5, 250, 8000), 8000)
  eq(backoffCeiling(4, 250, 8000), 4000)
})

test("delay is jittered within [0, ceiling]", () => {
  eq(backoffDelay(3, 250, 8000, () => 0), 0)
  eq(backoffDelay(3, 250, 8000, () => 0.5), 1000)
  eq(backoffDelay(3, 250, 8000, () => 0.999999), 2000)
  for (let i = 0; i < 200; i++) {
    const d = backoffDelay(6, 250, 8000)
    ok(d >= 0 && d <= 8000, `delay ${d} out of range`)
  }
})

/** Fake sleep that records requested delays and resolves immediately. */
function recorder() {
  const delays: number[] = []
  return { delays, sleep: async (ms: number) => void delays.push(ms) }
}

test("succeeds after transient failures, backing off exponentially", async () => {
  const { delays, sleep } = recorder()
  let calls = 0
  const result = await retry(
    async () => {
      if (++calls < 4) throw new Error("database is locked")
      return "ok"
    },
    { retries: 5, baseMs: 100, maxMs: 10_000, sleep, random: () => 1 },
  )
  eq(result, "ok")
  eq(calls, 4)
  eq(delays, [100, 200, 400])
})

test("gives up after `retries` retries and rethrows the last error", async () => {
  const { delays, sleep } = recorder()
  let calls = 0
  await throws(
    () =>
      retry(
        async () => {
          throw new Error(`fail ${++calls}`)
        },
        { retries: 3, baseMs: 10, maxMs: 1000, sleep, random: () => 1 },
      ),
    /^fail 4$/,
  )
  eq(calls, 4)
  eq(delays, [10, 20, 40])
})

test("does not retry when shouldRetry says no", async () => {
  const { delays, sleep } = recorder()
  let calls = 0
  await throws(
    () =>
      retry(
        async () => {
          calls++
          throw new Error("no such calendar")
        },
        {
          retries: 5,
          baseMs: 10,
          maxMs: 1000,
          sleep,
          shouldRetry: (e) => String(e).includes("locked"),
        },
      ),
    /no such calendar/,
  )
  eq(calls, 1)
  eq(delays, [])
})

test("onRetry sees attempt numbers and delays", async () => {
  const { sleep } = recorder()
  const seen: [number, number][] = []
  let calls = 0
  await retry(
    async () => {
      if (++calls < 3) throw new Error("x")
    },
    {
      retries: 5,
      baseMs: 50,
      maxMs: 1000,
      sleep,
      random: () => 1,
      onRetry: (_e, attempt, delay) => seen.push([attempt, delay]),
    },
  )
  eq(seen, [
    [0, 50],
    [1, 100],
  ])
})

await run()
