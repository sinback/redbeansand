/**
 * Clock faces: pure Cairo drawing, no widgets or reactive state, so the same
 * code can draw the live clock, timers and stopwatches, or a PNG.
 *
 * A face draws a ClockReading into a FACE_WIDTH x FACE_HEIGHT area.
 */
import Cairo from "cairo"
import Pango from "gi://Pango"
import PangoCairo from "gi://PangoCairo"

export const FACE_WIDTH = 280
export const FACE_HEIGHT = 140

export interface ClockReading {
  hours: number
  minutes: number
  seconds: number
}

export type FaceDraw = (cr: Cairo.Context, t: ClockReading) => void

type RGB = [number, number, number]

const hex = (h: string): RGB => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB

/** Same palette as style.css. */
const PLUM = hex("2b1630")
const RAY = hex("e3a33a")
const CREAM = hex("f3e3cf")
const BEAN_LIGHT = hex("a32d21")

const pad = (n: number) => String(n).padStart(2, "0")

function color(cr: Cairo.Context, [r, g, b]: RGB, alpha = 1) {
  cr.setSourceRGBA(r, g, b, alpha)
}

function roundedRect(cr: Cairo.Context, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.PI / 2
  cr.newSubPath()
  cr.arc(x + w - r, y + r, r, -q, 0)
  cr.arc(x + w - r, y + h - r, r, 0, q)
  cr.arc(x + r, y + h - r, r, q, 2 * q)
  cr.arc(x + r, y + r, r, 2 * q, 3 * q)
  cr.closePath()
}

/** Text in `font`, horizontally centred on cx, with its ink centred on cy. */
function text(cr: Cairo.Context, str: string, font: string, cx: number, cy: number) {
  const layout = PangoCairo.create_layout(cr)
  layout.set_font_description(Pango.FontDescription.from_string(font))
  layout.set_text(str, -1)
  const [ink] = layout.get_pixel_extents()
  cr.moveTo(cx - ink.x - ink.width / 2, cy - ink.y - ink.height / 2)
  PangoCairo.show_layout(cr, layout)
}

// --- digital watch ------------------------------------------------------------

/*      a
 *    f   b
 *      g
 *    e   c
 *      d     */
const SEGMENTS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"]

const SLANT = 0.08

/** One hexagonal LCD bar from (x1,y1) to (x2,y2), horizontal or vertical. */
function bar(cr: Cairo.Context, x1: number, y1: number, x2: number, y2: number, th: number) {
  const h = th / 2
  const horizontal = y1 === y2
  const [dx, dy] = horizontal ? [1, 0] : [0, 1]
  const [nx, ny] = [dy, dx]
  const corners = [
    [x1, y1],
    [x1 + dx * h + nx * h, y1 + dy * h + ny * h],
    [x2 - dx * h + nx * h, y2 - dy * h + ny * h],
    [x2, y2],
    [x2 - dx * h - nx * h, y2 - dy * h - ny * h],
    [x1 + dx * h - nx * h, y1 + dy * h - ny * h],
  ]
  // Lean the digits, as most LCD watches do.
  corners.forEach(([x, y], i) => {
    const sx = x - SLANT * (y - 73)
    if (i === 0) cr.moveTo(sx, y)
    else cr.lineTo(sx, y)
  })
  cr.closePath()
}

/** A seven-segment digit; unlit segments show faintly, like a real LCD. */
function segmentDigit(cr: Cairo.Context, digit: number, x: number, y: number, w: number, h: number, th: number, ink: RGB) {
  const g = 1 // gap between neighbouring bars
  const [l, r, t, m, b] = [x + th / 2, x + w - th / 2, y + th / 2, y + h / 2, y + h - th / 2]
  const lines: Record<string, [number, number, number, number]> = {
    a: [l + g, t, r - g, t],
    b: [r, t + g, r, m - g],
    c: [r, m + g, r, b - g],
    d: [l + g, b, r - g, b],
    e: [l, m + g, l, b - g],
    f: [l, t + g, l, m - g],
    g: [l + g, m, r - g, m],
  }
  for (const [name, line] of Object.entries(lines)) {
    color(cr, ink, SEGMENTS[digit].includes(name) ? 1 : 0.08)
    bar(cr, ...line, th)
    cr.fill()
  }
}

const drawDigital: FaceDraw = (cr, { hours, minutes, seconds }) => {
  const lcd = hex("b9c4a0")
  const ink = hex("1f241c")

  // Resin case, then the bezel line and the LCD glass.
  color(cr, hex("16131a"))
  roundedRect(cr, 2, 2, 276, 136, 20)
  cr.fill()
  color(cr, RAY)
  cr.setLineWidth(1.5)
  roundedRect(cr, 9, 9, 262, 122, 13)
  cr.stroke()
  color(cr, lcd)
  roundedRect(cr, 16, 32, 248, 82, 6)
  cr.fill()

  color(cr, CREAM, 0.85)
  text(cr, "REDBEANSAND", "Sans Bold 9", 140, 21)
  color(cr, RAY, 0.9)
  text(cr, "WATER RESIST  ·  ALARM  ·  CHRONO", "Sans Bold 6", 140, 123)

  const big = (d: number, x: number) => segmentDigit(cr, d, x, 43, 34, 60, 8, ink)
  big(Math.floor(hours / 10), 30)
  big(hours % 10, 70)
  big(Math.floor(minutes / 10), 127)
  big(minutes % 10, 167)
  color(cr, ink, seconds % 2 === 0 ? 1 : 0.08)
  cr.rectangle(112, 58, 7, 7)
  cr.rectangle(112, 81, 7, 7)
  cr.fill()

  segmentDigit(cr, Math.floor(seconds / 10), 210, 68, 19, 35, 4.5, ink)
  segmentDigit(cr, seconds % 10, 233, 68, 19, 35, 4.5, ink)
  color(cr, ink)
  text(cr, "24H", "Sans Bold 8", 232, 50)
}

// --- CRT ----------------------------------------------------------------------

const CRT_FONT = "3270 Nerd Font Mono"

const drawCrt: FaceDraw = (cr, { hours, minutes, seconds }) => {
  const phosphor = hex("ffb641") // amber tube, close to the ray colour

  color(cr, hex("241c1c"))
  roundedRect(cr, 2, 2, 276, 136, 18)
  cr.fill()

  cr.save()
  roundedRect(cr, 12, 12, 256, 116, 26)
  cr.clip()
  const glass = new Cairo.RadialGradient(140, 70, 10, 140, 70, 160)
  glass.addColorStopRGBA(0, 0.17, 0.09, 0.02, 1)
  glass.addColorStopRGBA(1, 0.04, 0.02, 0.01, 1)
  cr.setSource(glass)
  cr.paint()

  const screen = () => {
    text(cr, `${pad(hours)}:${pad(minutes)}`, `${CRT_FONT} 50`, 140, 66)
    text(cr, `> SEC ${pad(seconds)}${seconds % 2 === 0 ? "█" : " "}`, `${CRT_FONT} 12`, 140, 108)
    text(cr, "RBS-DOS 1.0", `${CRT_FONT} 9`, 66, 27)
  }
  // Glow: the same text smeared faintly around itself, then drawn sharp.
  for (const radius of [4, 2]) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      cr.save()
      cr.translate(radius * Math.cos(a), radius * Math.sin(a))
      color(cr, phosphor, 0.05)
      screen()
      cr.restore()
    }
  }
  color(cr, phosphor)
  screen()

  // Scanlines.
  cr.setSourceRGBA(0, 0, 0, 0.38)
  for (let y = 12; y < 128; y += 3) cr.rectangle(12, y, 256, 1)
  cr.fill()

  // Darkened tube edges.
  const vignette = new Cairo.RadialGradient(140, 70, 70, 140, 70, 165)
  vignette.addColorStopRGBA(0, 0, 0, 0, 0)
  vignette.addColorStopRGBA(1, 0, 0, 0, 0.7)
  cr.setSource(vignette)
  cr.paint()
  cr.restore()
}

// --- gothic -------------------------------------------------------------------

/** Bundled font (assets/fonts, OFL); registered by lib/clockFonts.ts. */
const GOTHIC_FONT = "Pirata One"

/** A small four-pointed star. */
function sparkle(cr: Cairo.Context, x: number, y: number, r: number) {
  cr.moveTo(x, y - r)
  cr.curveTo(x, y, x, y, x + r, y)
  cr.curveTo(x, y, x, y, x, y + r)
  cr.curveTo(x, y, x, y, x - r, y)
  cr.curveTo(x, y, x, y, x, y - r)
  cr.fill()
}

const drawGothic: FaceDraw = (cr, { hours, minutes, seconds }) => {
  // Pointed (lancet) arch with a double rule.
  const arch = (inset: number) => {
    const [l, r, b] = [8 + inset, 272 - inset, 136 - inset]
    cr.moveTo(l, b)
    cr.lineTo(l, 62)
    cr.curveTo(l, 30 + inset, 90, 20 + inset, 140, 3 + inset * 1.4)
    cr.curveTo(190, 20 + inset, r, 30 + inset, r, 62)
    cr.lineTo(r, b)
    cr.closePath()
  }
  color(cr, hex("1c0d21"))
  arch(0)
  cr.fill()
  color(cr, RAY)
  cr.setLineWidth(2)
  arch(0)
  cr.stroke()
  cr.setLineWidth(0.8)
  arch(6)
  cr.stroke()

  const time = `${pad(hours)}:${pad(minutes)}`
  color(cr, BEAN_LIGHT)
  text(cr, time, `${GOTHIC_FONT} 57`, 143, 81) // drop shadow
  color(cr, CREAM)
  text(cr, time, `${GOTHIC_FONT} 57`, 140, 78)

  color(cr, RAY)
  sparkle(cr, 140, 29, 7)
  sparkle(cr, 34, 80, 5)
  sparkle(cr, 246, 80, 5)

  // Seconds as sixty beads of a rule along the foot of the arch.
  for (let i = 0; i < 60; i++) {
    color(cr, RAY, i <= seconds ? 0.9 : 0.18)
    cr.rectangle(50 + i * 3, 119, 2, i % 15 === 0 ? 7 : 4)
    cr.fill()
  }
}

// --- analog -------------------------------------------------------------------

const drawAnalog: FaceDraw = (cr, { hours, minutes, seconds }) => {
  const [cx, cy, R] = [140, 70, 68]
  const point = (turn: number, r: number): [number, number] => {
    const a = turn * 2 * Math.PI - Math.PI / 2
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  }

  color(cr, CREAM)
  cr.arc(cx, cy, R, 0, 2 * Math.PI)
  cr.fill()
  color(cr, RAY)
  cr.setLineWidth(3)
  cr.arc(cx, cy, R, 0, 2 * Math.PI)
  cr.stroke()

  cr.setLineCap(Cairo.LineCap.ROUND)
  color(cr, PLUM)
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0
    cr.setLineWidth(major ? 2.2 : 0.8)
    cr.moveTo(...point(i / 60, R - (major ? 11 : 7)))
    cr.lineTo(...point(i / 60, R - 4))
    cr.stroke()
  }
  for (const [n, turn] of [[12, 0], [3, 0.25], [6, 0.5], [9, 0.75]]) {
    text(cr, String(n), "Serif Bold 12", ...point(turn, R - 21))
  }

  const hand = (turn: number, length: number, width: number, ink: RGB, tail = 0) => {
    color(cr, ink)
    cr.setLineWidth(width)
    cr.moveTo(...point(turn + 0.5, tail))
    cr.lineTo(...point(turn, length))
    cr.stroke()
  }
  hand(((hours % 12) + minutes / 60) / 12, 34, 5.5, PLUM)
  hand((minutes + seconds / 60) / 60, 52, 3.5, PLUM)
  hand(seconds / 60, 56, 1.4, BEAN_LIGHT, 14)

  // Hub: a little bean.
  cr.save()
  cr.translate(cx, cy)
  cr.rotate(-0.5)
  cr.scale(1.45, 1)
  color(cr, BEAN_LIGHT)
  cr.arc(0, 0, 4.5, 0, 2 * Math.PI)
  cr.fill()
  cr.restore()
}

// -----------------------------------------------------------------------------

export const CLOCK_FACES: { id: string; name: string; draw: FaceDraw }[] = [
  { id: "digital", name: "Digital watch", draw: drawDigital },
  { id: "crt", name: "CRT", draw: drawCrt },
  { id: "gothic", name: "Gothic", draw: drawGothic },
  { id: "analog", name: "Analog", draw: drawAnalog },
]
