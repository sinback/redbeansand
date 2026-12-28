import Pango from "gi://Pango"
import { Gtk } from "ags/gtk4"
import { For } from "ags"
import { nowMinute } from "../lib/clock"
import { noticeTime, type Notice } from "../lib/notices"
import { dismissAllNotices, dismissNotice, notices } from "../lib/notify"
import IconButton from "./IconButton"

function NoticeRow({ notice }: { notice: Notice }) {
  return (
    <box class={notice.finishedTimer ? "notice finished" : "notice"} spacing={6}>
      <box orientation={Gtk.Orientation.VERTICAL} hexpand valign={Gtk.Align.CENTER}>
        <label
          class="notice-title"
          label={notice.title}
          tooltipText={notice.title}
          xalign={0}
          ellipsize={Pango.EllipsizeMode.END}
          maxWidthChars={20}
        />
        <label
          class="notice-body"
          label={notice.body}
          visible={notice.body !== ""}
          xalign={0}
          wrap
          maxWidthChars={26}
        />
      </box>
      <label class="notice-time" label={nowMinute.as((now) => noticeTime(notice.at, now))} />
      <IconButton icon="window-close-symbolic" tooltip="Dismiss" onClicked={() => dismissNotice(notice.id)} />
    </box>
  )
}

/** Every notification redbeansand has sent that hasn't been dismissed. */
export default function Notices() {
  return (
    <box
      class="notices"
      orientation={Gtk.Orientation.VERTICAL}
      visible={notices.as((ns) => ns.length > 0)}
    >
      <box>
        <label class="card-heading" label="Notifications" hexpand xalign={0} />
        <button class="notices-clear" tooltipText="Dismiss all notifications" onClicked={dismissAllNotices}>
          <label label="Clear all" />
        </button>
      </box>
      <Gtk.ScrolledWindow
        hscrollbarPolicy={Gtk.PolicyType.NEVER}
        propagateNaturalHeight
        maxContentHeight={150}
      >
        <box orientation={Gtk.Orientation.VERTICAL}>
          <For each={notices}>{(notice) => <NoticeRow notice={notice} />}</For>
        </box>
      </Gtk.ScrolledWindow>
    </box>
  )
}
