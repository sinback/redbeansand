import { Gtk } from "ags/gtk4"
import { createComputed, For } from "ags"
import { recipe, recipeError } from "../lib/recipe"
import { settings } from "../lib/settingsStore"
import { settingsOpen } from "./SettingsPanel"
import Framed from "./Framed"

export default function RecipeCard() {
  // The arch is symmetrical, so the gothic card centres its heading, like the clock.
  const headingAlign = settings.as((s) => (s.appearance.theme === "gothic" ? Gtk.Align.CENTER : Gtk.Align.START))
  const ingredients = createComputed(() => recipe()?.ingredients ?? [])
  const steps = createComputed(() => recipe()?.steps ?? [])

  return (
    <Framed
      class="card recipe-card"
      halign={Gtk.Align.START}
      valign={Gtk.Align.END}
      // Modal settings: keep keyboard focus and clicks out of the card.
      sensitive={settingsOpen.as((open) => !open)}
    >
      <label
        class="title"
        label={recipe.as((r) => r?.name ?? "Recipe")}
        halign={headingAlign}
        wrap
        maxWidthChars={22}
      />
      <label
        class="subtitle"
        label={recipe.as((r) => (r?.servings ? `Serves ${r.servings}` : ""))}
        halign={headingAlign}
        visible={recipe.as((r) => !!r?.servings)}
      />
      <label
        class="status error"
        label={recipeError.as((e) => e ?? "")}
        visible={recipeError.as((e) => e !== null)}
        xalign={0}
        wrap
        maxWidthChars={30}
      />
      <box orientation={Gtk.Orientation.VERTICAL} visible={recipe.as((r) => r !== null)}>
        <box class="ingredients" orientation={Gtk.Orientation.VERTICAL}>
          <For each={ingredients}>
            {({ name, amount }) => (
              <box class="ingredient" spacing={8}>
                <label class="amount" label={amount} xalign={1} yalign={0} widthChars={6} />
                <label label={name} xalign={0} wrap maxWidthChars={24} />
              </box>
            )}
          </For>
        </box>
        <Gtk.Separator />
        <box orientation={Gtk.Orientation.VERTICAL} spacing={6}>
          <For each={steps}>
            {(step) => <label class="step" label={step} xalign={0} wrap maxWidthChars={30} />}
          </For>
        </box>
      </box>
    </Framed>
  )
}
