import { Gtk } from "ags/gtk4"
import { onCleanup } from "ags"
import { drawFrame } from "../lib/frames"
import { settings } from "../lib/settingsStore"

/**
 * A card that wears the current theme's frame: a drawing area stretched
 * behind the content, sized by it. `class` styles the content box; margins and
 * placement belong to the outer overlay (class "rbs-frame").
 */
export default function Framed(props: {
  class: string
  /** Extra class on the outer overlay, for placement. */
  frameClass?: string
  halign: Gtk.Align
  valign: Gtk.Align
  visible?: any
  sensitive?: any
  $type?: string
  spacing?: number
  $?: (content: Gtk.Box) => void
  children?: any
}) {
  let content: Gtk.Box

  function frame(area: Gtk.DrawingArea) {
    area.set_draw_func((_area, cr, width, height) => {
      drawFrame(settings.peek().appearance.theme, cr, width, height)
      cr.$dispose()
    })
    onCleanup(settings.subscribe(() => area.queue_draw()))
  }

  return (
    <Gtk.Overlay
      class={`rbs-frame ${props.frameClass ?? ""}`}
      $={(overlay) => overlay.set_measure_overlay(content, true)}
      halign={props.halign}
      valign={props.valign}
      visible={props.visible ?? true}
      sensitive={props.sensitive ?? true}
    >
      <Gtk.DrawingArea $={frame} canTarget={false} />
      <box
        $type="overlay"
        $={(self) => {
          content = self
          props.$?.(self)
        }}
        class={`framed ${props.class}`}
        orientation={Gtk.Orientation.VERTICAL}
        spacing={props.spacing ?? 0}
      >
        {props.children}
      </box>
    </Gtk.Overlay>
  )
}
