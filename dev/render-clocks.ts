/**
 * Draw every clock face to a PNG without opening any window:
 *
 *   dev/render-clocks OUT.png [HH:MM:SS]
 */
import Cairo from "cairo"
import GLib from "gi://GLib"
import system from "system"
import { CLOCK_FACES, FACE_HEIGHT, FACE_WIDTH } from "../app/lib/clockFaces"
import { loadClockFonts } from "../app/lib/clockFonts"

const [out, time = "12:47:35", root = "."] = system.programArgs
const [hours, minutes, seconds] = time.split(":").map(Number)
loadClockFonts(root)

const GAP = 20
const SCALE = 2
const width = 2 * FACE_WIDTH + 3 * GAP
const height = Math.ceil(CLOCK_FACES.length / 2) * (FACE_HEIGHT + GAP) + GAP

const surface = new Cairo.ImageSurface(Cairo.Format.ARGB32, width * SCALE, height * SCALE)
const cr = new Cairo.Context(surface)
cr.scale(SCALE, SCALE)
cr.setSourceRGB(0x2b / 255, 0x16 / 255, 0x30 / 255)
cr.paint()
CLOCK_FACES.forEach(({ draw }, i) => {
  cr.save()
  cr.translate(GAP + (i % 2) * (FACE_WIDTH + GAP), GAP + Math.floor(i / 2) * (FACE_HEIGHT + GAP))
  draw(cr, { hours, minutes, seconds })
  cr.restore()
  cr.newPath()
})
surface.writeToPNG(out)
print(`wrote ${out} (${GLib.path_get_basename(out)}, ${time})`)
