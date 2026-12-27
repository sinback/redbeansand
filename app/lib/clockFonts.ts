import GLib from "gi://GLib"
import PangoCairo from "gi://PangoCairo"

/** Make the bundled fonts available to this process only (nothing is installed). */
export function loadClockFonts(root: string) {
  const path = GLib.build_filenamev([root, "assets", "fonts", "PirataOne-Regular.ttf"])
  try {
    PangoCairo.FontMap.get_default().add_font_file(path)
  } catch (e) {
    console.warn(`clock: can't load ${path}: ${e}`)
  }
}
