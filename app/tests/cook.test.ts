import { eq, run, test, throws } from "./harness"
import { parseRecipe } from "../lib/cook"

// JSON as CookCLI 0.43.1 prints it, minus fields parseRecipe doesn't read.

const num = (value: number) => ({ type: "regular", value })
const number = (n: number, unit: string | null = null) => ({ value: { type: "number", value: num(n) }, unit })
const ref = (type: string, index: number) => ({ type, index })
const text = (value: string) => ({ type: "text", value })
const step = (...items: object[]) => ({ type: "step", value: { items, number: 1 } })

function json(parts: {
  map?: object
  content?: object[]
  ingredients?: object[]
  cookware?: object[]
  timers?: object[]
}): string {
  return JSON.stringify({
    metadata: { map: parts.map ?? {} },
    sections: [{ name: null, content: parts.content ?? [] }],
    ingredients: parts.ingredients ?? [],
    cookware: parts.cookware ?? [],
    timers: parts.timers ?? [],
  })
}

test("cheese and crackers", () => {
  const recipe = parseRecipe(
    "Cheese and crackers",
    json({
      map: { servings: 1, tags: ["low-energy"] },
      content: [
        step(text("Put "), ref("ingredient", 0), text(" and "), ref("ingredient", 1), text(" on a "), ref("cookware", 0), text(". Eat.")),
      ],
      ingredients: [
        { name: "crackers", alias: null, quantity: number(8) },
        { name: "cheddar", alias: null, quantity: number(40, "g") },
      ],
      cookware: [{ name: "plate", alias: null }],
    }),
  )
  eq(recipe, {
    name: "Cheese and crackers",
    servings: "1",
    tags: ["low-energy"],
    ingredients: [
      { name: "crackers", amount: "8" },
      { name: "cheddar", amount: "40 g" },
    ],
    steps: ["Put crackers and cheddar on a plate. Eat."],
  })
})

test("quantity shapes: number, fraction as decimal, range, text, none", () => {
  const { ingredients } = parseRecipe(
    "x",
    json({
      ingredients: [
        { name: "eggs", quantity: number(8.0) },
        { name: "milk", quantity: number(0.5, "cup") },
        { name: "flour", quantity: number(1 / 3, "cup") },
        { name: "oil", quantity: { value: { type: "range", value: { start: num(2), end: num(3) } }, unit: "tbsp" } },
        { name: "salt", quantity: { value: { type: "text", value: "a pinch" }, unit: null } },
        { name: "water", quantity: null },
      ],
    }),
  )
  eq(ingredients.map((i) => i.amount), ["8", "0.5 cup", "0.333 cup", "2–3 tbsp", "a pinch", ""])
})

test("timers read as their amount, or their name without one", () => {
  const { steps } = parseRecipe(
    "x",
    json({
      content: [step(text("Boil "), ref("timer", 0), text(", then "), ref("timer", 1), text("."))],
      timers: [
        { name: "eggs", quantity: number(5, "min") },
        { name: "rest", quantity: null },
      ],
    }),
  )
  eq(steps, ["Boil 5 min, then rest."])
})

test("aliases are what's shown", () => {
  const recipe = parseRecipe(
    "x",
    json({
      content: [step(text("Brown the "), ref("ingredient", 0))],
      ingredients: [{ name: "ground beef", alias: "beef", quantity: null }],
    }),
  )
  eq(recipe.ingredients[0].name, "beef")
  eq(recipe.steps, ["Brown the beef"])
})

test("notes aren't steps", () => {
  const { steps } = parseRecipe("x", json({ content: [{ type: "text", value: "a note" }, step(text("Eat."))] }))
  eq(steps, ["Eat."])
})

test("missing metadata", () => {
  const recipe = parseRecipe("x", json({}))
  eq(recipe.servings, null)
  eq(recipe.tags, [])
})

test("tags written as one string are split", () => {
  eq(parseRecipe("x", json({ map: { tags: "quick, low-energy" } })).tags, ["quick", "low-energy"])
})

test("output that isn't JSON throws", async () => {
  await throws(() => parseRecipe("x", "Error: Recipe not found: x.cook"))
})

await run()
