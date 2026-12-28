/**
 * The ambient timer: a solid disc that empties like a pie chart, styled per
 * theme. Pure Cairo drawing; the widget is widget/TimerDial.tsx.
 */
import Cairo from "cairo"
import type { Theme } from "./settings"

type RGB = [number, number, number]

const hex = (h: string): RGB => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB

/** Same palette as style.css. */
const RAY = hex("e3a33a")
const CREAM = hex("f3e3cf")
const BEAN_LIGHT = hex("a32d21")
const PHOSPHOR = hex("ffb641")

const TURN = 2 * Math.PI
const TOP = -Math.PI / 2

function color(cr: Cairo.Context, [r, g, b]: RGB, alpha = 1) {
  cr.setSourceRGBA(r, g, b, alpha)
}

/**
 * The time left, as a wedge that runs anticlockwise from 12 o'clock, so its
 * edge sweeps clockwise back to the top as time passes.
 */
function wedge(cr: Cairo.Context, c: number, r: number, fraction: number) {
  if (fraction <= 0) return
  if (fraction >= 1) cr.arc(c, c, r, 0, TURN)
  else {
    cr.moveTo(c, c)
    cr.arc(c, c, r, TOP - fraction * TURN, TOP)
    cr.closePath()
  }
  cr.fill()
}

function ring(cr: Cairo.Context, c: number, r: number, width: number) {
  cr.setLineWidth(width)
  cr.newSubPath()
  cr.arc(c, c, r, 0, TURN)
  cr.stroke()
}

/** Marks every five minutes, longer at the quarters. */
function ticks(cr: Cairo.Context, c: number, r: number, length: number) {
  for (let i = 0; i < 12; i++) {
    const a = TOP + (i / 12) * TURN
    const inner = r - (i % 3 === 0 ? length : length / 2)
    cr.setLineWidth(i % 3 === 0 ? 2 : 1)
    cr.moveTo(c + inner * Math.cos(a), c + inner * Math.sin(a))
    cr.lineTo(c + r * Math.cos(a), c + r * Math.sin(a))
    cr.stroke()
  }
}

export interface Dial {
  /** Share of the disc still filled, 0 to 1. */
  fraction: number
  paused: boolean
  done: boolean
}

/** Draws into a size x size square. */
export function drawDial(theme: Theme, cr: Cairo.Context, size: number, { fraction, paused, done }: Dial) {
  const c = size / 2
  const r = c - 3
  const face = r * 0.84 // the disc, inside the ticks
  const alpha = paused ? (gothic ? 0.6 : 0.45) : 1
  const crt = theme === "crt"
  const gothic = theme === "gothic"

  color(cr, crt ? hex("120a06") : hex("1c0d21"))
  cr.arc(c, c, r, 0, TURN)
  cr.fill()

  color(cr, crt ? PHOSPHOR : gothic ? BEAN_LIGHT : RAY, alpha)
  wedge(cr, c, face, fraction)

  if (crt) {
    // Phosphor glow round the disc, then scanlines over everything.
    for (const [grow, a] of [[5, 0.06], [2.5, 0.12]]) {
      color(cr, PHOSPHOR, a * alpha)
      wedge(cr, c, face + grow, fraction)
    }
    cr.save()
    cr.arc(c, c, r, 0, TURN)
    cr.clip()
    cr.setSourceRGBA(0, 0, 0, 0.35)
    for (let y = 0; y < size; y += 3) cr.rectangle(0, y, size, 1)
    cr.fill()
    cr.restore()
  }

  color(cr, crt ? PHOSPHOR : gothic ? RAY : CREAM, crt ? 0.6 : 0.7)
  ticks(cr, c, r - 2, r - face - 3)
  color(cr, crt ? PHOSPHOR : RAY, done ? 1 : 0.8)
  ring(cr, c, r, done ? 4 : 2)
  if (gothic) ring(cr, c, r - 4, 0.8)
}
