import GLib from "gi://GLib"
import { execAsync } from "ags/process"

/**
 * Thin client for `cook recipe -f json` (CookCLI, tested with 0.43.1).
 *
 * CookCLI is the source of truth for Cooklang syntax; we only turn its JSON
 * into the little the recipe card shows.
 */

export interface Ingredient {
  name: string
  /** E.g. "8", "40 g" or "a pinch"; empty when the recipe gives no amount. */
  amount: string
}

export interface Recipe {
  name: string
  /** From the front matter; null when it doesn't say. */
  servings: string | null
  tags: string[]
  ingredients: Ingredient[]
  /** Each step as plain text. */
  steps: string[]
}

type RawNumber = { type: string; value: number }

type RawValue =
  | { type: "number"; value: RawNumber }
  | { type: "range"; value: { start: RawNumber; end: RawNumber } }
  | { type: "text"; value: string }

type RawQuantity = { value: RawValue; unit: string | null } | null

type RawNamed = { name: string; alias?: string | null }

type RawItem =
  | { type: "text"; value: string }
  | { type: "ingredient" | "cookware" | "timer"; index: number }

interface RawRecipe {
  metadata: { map: { servings?: unknown; tags?: unknown } }
  sections: { content: { type: string; value: any }[] }[]
  ingredients: (RawNamed & { quantity: RawQuantity })[]
  cookware: RawNamed[]
  timers: { name: string | null; quantity: RawQuantity }[]
}

/** Trims float noise: 8.0 -> "8", a third -> "0.333". */
function formatNumber(n: RawNumber): string {
  return String(Number(n.value.toFixed(3)))
}

function formatQuantity(q: RawQuantity): string {
  if (!q) return ""
  const v = q.value
  const value =
    v.type === "number"
      ? formatNumber(v.value)
      : v.type === "range"
        ? `${formatNumber(v.value.start)}–${formatNumber(v.value.end)}`
        : v.value
  return q.unit ? `${value} ${q.unit}` : value
}

const displayName = (x: RawNamed) => x.alias ?? x.name

function itemText(item: RawItem, raw: RawRecipe): string {
  switch (item.type) {
    case "text":
      return item.value
    case "ingredient":
      return displayName(raw.ingredients[item.index])
    case "cookware":
      return displayName(raw.cookware[item.index])
    case "timer": {
      // A timer has an amount, a name, or both.
      const timer = raw.timers[item.index]
      return formatQuantity(timer.quantity) || (timer.name ?? "")
    }
    default:
      return ""
  }
}

function parseTags(tags: unknown): string[] {
  // `tags: [a, b]` arrives as a list, `tags: a, b` as one string.
  const list = Array.isArray(tags) ? tags : typeof tags === "string" ? tags.split(",") : []
  return list.map((t) => String(t).trim()).filter((t) => t !== "")
}

/** Parse the JSON for one recipe. The JSON has no title, so the caller names it. */
export function parseRecipe(name: string, json: string): Recipe {
  const raw = JSON.parse(json) as RawRecipe
  const { servings, tags } = raw.metadata.map
  return {
    name,
    servings: servings === undefined || servings === null ? null : String(servings),
    tags: parseTags(tags),
    ingredients: raw.ingredients.map((i) => ({ name: displayName(i), amount: formatQuantity(i.quantity) })),
    steps: raw.sections
      .flatMap((s) => s.content)
      .filter((c) => c.type === "step")
      .map((c) => (c.value.items as RawItem[]).map((item) => itemText(item, raw)).join("").trim()),
  }
}

/** Run cook on `<dir>/<name>.cook`. Rejects if cook is missing or can't read it. */
export async function readRecipe(dir: string, name: string): Promise<Recipe> {
  // An argument array, never a shell string: recipe filenames have spaces.
  const json = await execAsync(["cook", "recipe", `${dir}/${name}.cook`, "-f", "json"])
  return parseRecipe(name, json)
}

export function cookInstalled(): boolean {
  return GLib.find_program_in_path("cook") !== null
}
