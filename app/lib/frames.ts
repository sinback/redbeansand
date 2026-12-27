/**
 * Themed card frames, drawn with Cairo at whatever size the card is.
 * The "classic" theme draws nothing here: its border is plain CSS.
 */
import Cairo from "cairo"
import type { Theme } from "./settings"

type RGB = [number, number, number]

const hex = (h: string): RGB => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB

/** Same palette as style.css. */
const RAY = hex("e3a33a")
const CREAM = hex("f3e3cf")
const BEAN_LIGHT = hex("a32d21")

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

/** A small four-pointed star. */
function sparkle(cr: Cairo.Context, x: number, y: number, r: number) {
  cr.moveTo(x, y - r)
  cr.curveTo(x, y, x, y, x + r, y)
  cr.curveTo(x, y, x, y, x, y + r)
  cr.curveTo(x, y, x, y, x - r, y)
  cr.curveTo(x, y, x, y, x, y - r)
  cr.fill()
}

/** Height of the pointed top, in px. Fixed so tall and short cards match. */
const ARCH_RISE = 56

/** Pointed arch with a double rule and little stars. */
function gothic(cr: Cairo.Context, w: number, h: number) {
  const arch = (inset: number) => {
    const [l, r, b] = [2 + inset, w - 2 - inset, h - 2 - inset]
    const [cx, top, span] = [w / 2, 2 + inset * 1.4, r - l]
    const shoulder = 2 + ARCH_RISE
    cr.moveTo(l, b)
    cr.lineTo(l, shoulder)
    cr.curveTo(l, top + ARCH_RISE * 0.46, l + span * 0.31, top + ARCH_RISE * 0.29, cx, top)
    cr.curveTo(r - span * 0.31, top + ARCH_RISE * 0.29, r, top + ARCH_RISE * 0.46, r, shoulder)
    cr.lineTo(r, b)
    cr.closePath()
  }
  color(cr, hex("1c0d21"), 0.93)
  arch(0)
  cr.fill()
  color(cr, RAY)
  cr.setLineWidth(2)
  arch(0)
  cr.stroke()
  cr.setLineWidth(0.8)
  arch(6)
  cr.stroke()

  sparkle(cr, w / 2, 26, 8)
  sparkle(cr, 17, h / 2 + ARCH_RISE / 3, 5)
  sparkle(cr, w - 17, h / 2 + ARCH_RISE / 3, 5)
}

/** A tube monitor: thick bezel around dark glass with scanlines. */
function crt(cr: Cairo.Context, w: number, h: number) {
  color(cr, hex("2a2121"))
  roundedRect(cr, 0, 0, w, h, 24)
  cr.fill()
  color(cr, CREAM, 0.1)
  cr.setLineWidth(1.5)
  roundedRect(cr, 1, 1, w - 2, h - 2, 23)
  cr.stroke()

  const [x, y, sw, sh] = [11, 11, w - 22, h - 22]
  cr.save()
  roundedRect(cr, x, y, sw, sh, 24)
  cr.clip()
  const reach = Math.hypot(w, h) / 2
  const glass = new Cairo.RadialGradient(w / 2, h / 2, 10, w / 2, h / 2, reach)
  glass.addColorStopRGBA(0, 0.15, 0.085, 0.04, 1)
  glass.addColorStopRGBA(1, 0.05, 0.025, 0.02, 1)
  cr.setSource(glass)
  cr.paint()
  cr.setSourceRGBA(0, 0, 0, 0.35)
  for (let line = y; line < y + sh; line += 3) cr.rectangle(x, line, sw, 1)
  cr.fill()
  cr.restore()

  // Faint phosphor light around the edge of the glass.
  for (const [width, alpha] of [[6, 0.07], [3, 0.12], [1, 0.35]]) {
    color(cr, RAY, alpha)
    cr.setLineWidth(width)
    roundedRect(cr, x, y, sw, sh, 24)
    cr.stroke()
  }
}

export function drawFrame(theme: Theme, cr: Cairo.Context, w: number, h: number) {
  if (theme === "gothic") gothic(cr, w, h)
  else if (theme === "crt") crt(cr, w, h)
}

/** The gothic clock's seconds: sixty beads of a rule. 180 x 8 px. */
export function drawSecondBeads(cr: Cairo.Context, seconds: number) {
  for (let i = 0; i < 60; i++) {
    color(cr, i === seconds ? BEAN_LIGHT : RAY, i <= seconds ? 0.9 : 0.18)
    cr.rectangle(i * 3, 0, 2, i % 15 === 0 ? 8 : 5)
    cr.fill()
  }
}
