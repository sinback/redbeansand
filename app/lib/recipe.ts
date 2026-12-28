import GLib from "gi://GLib"
import Gio from "gi://Gio"
import { createState } from "ags"
import { cookInstalled, readRecipe, type Recipe } from "./cook"

/** The recipe on the card: loaded at startup and whenever the window is shown. */

/** For testing: RBS_RECIPE_DIR=/path */
const RECIPE_DIR = Gio.File.new_for_path(
  GLib.getenv("RBS_RECIPE_DIR") ?? `${SRC}/../recipes`,
).get_path()!

const RECIPE_NAME = "Cheese and crackers"

export const [recipe, setRecipe] = createState<Recipe | null>(null)
/** A short message for the card; details go to the log. */
export const [recipeError, setRecipeError] = createState<string | null>(null)

/** Only the newest load may set the state, in case an older one finishes late. */
let latest = 0

export async function loadRecipe() {
  const load = ++latest
  try {
    const next = await readRecipe(RECIPE_DIR, RECIPE_NAME)
    if (load !== latest) return
    setRecipe(next)
    setRecipeError(null)
  } catch (e) {
    console.error(`cook: ${RECIPE_DIR}/${RECIPE_NAME}.cook: ${e instanceof Error ? e.message : e}`)
    if (load !== latest) return
    setRecipe(null)
    setRecipeError(
      cookInstalled() ? "Couldn't read the recipe. See the log." : "CookCLI (cook) isn't installed.",
    )
  }
}
