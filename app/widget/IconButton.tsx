import { Gtk } from "ags/gtk4"

export default function IconButton(props: { icon: any; tooltip: any; onClicked: () => void; visible?: any }) {
  return (
    <button
      class="icon-button"
      tooltipText={props.tooltip}
      visible={props.visible ?? true}
      onClicked={props.onClicked}
    >
      <Gtk.Image iconName={props.icon} />
    </button>
  )
}
