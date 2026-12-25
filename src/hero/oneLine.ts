/**
 * Draws a line picture: writes it in from the left edge of its canvas, turns
 * one drawing into the next without a break, and lets a pointer pluck it like
 * a string. Plain canvas 2D. It only runs while something moves.
 * The section that shows it owns which drawing is up; the box the drawing sits in is laid out by
 * the page's own CSS, so this file knows nothing about breakpoints.
 */
import { drawings, GROUND, trace, WIDE, type DrawingId } from './drawings'

/** Places along the drawing itself, and along the ground on each side. */
const BODY = 1100
const SIDE = 70
const COUNT = SIDE + BODY + SIDE
/** Seconds. */
const WRITE = 2.3
const CHANGE = 1.7
const LAND = 0.5
const ACT = 1.5
/** How much of the line is on its way between two drawings at a time. */
const LOOSE = 0.3
/** The most a pluck can throw it, in pixels a second. */
const FASTEST = 520

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const hold = (v: number) => Math.max(-FASTEST, Math.min(FASTEST, v))
const smooth = (v: number) => v * v * (3 - 2 * v)

export class OneLine {
  private ctx: CanvasRenderingContext2D
  private canvas: HTMLCanvasElement
  private box: HTMLElement
  private id: DrawingId
  /** Where the line is heading, where it set off from, and where it is. */
  private to = { x: new Float32Array(COUNT), y: new Float32Array(COUNT) }
  private from = { x: new Float32Array(COUNT), y: new Float32Array(COUNT) }
  private x = new Float32Array(COUNT)
  private y = new Float32Array(COUNT)
  /** The pluck: how far each place is off, and how fast it is going. */
  private off = { x: new Float32Array(COUNT), y: new Float32Array(COUNT) }
  private speed = { x: new Float32Array(COUNT), y: new Float32Array(COUNT) }
  private swinging = false
  /** Blank until it is written. */
  private hidden = false
  private dot = { x: 0, y: 0, open: 1 }
  private lift = { x: 0, y: 0 }
  private clock = Infinity
  /** How much is written: the drawing, then the ground that runs off right. */
  private written = 1
  private tail = 1
  private wave = 1
  private frame = 0
  private last = 0
  private scale = 1
  private left = 0
  private top = 0
  private width = 0
  private height = 0
  private hand = { x: 0, y: 0, seen: -1e9 }
  private ink = '#000'
  private seal = '#f00'

  constructor(canvas: HTMLCanvasElement, box: HTMLElement, id: DrawingId) {
    this.canvas = canvas
    this.box = box
    this.id = id
    this.ctx = canvas.getContext('2d')!
    this.colour()
    this.measure()
  }

  /** Read the layout. Anything on its way arrives at once. */
  measure() {
    const own = this.canvas.getBoundingClientRect(), box = this.box.getBoundingClientRect()
    if (!own.width || !box.width) return
    const pixel = Math.min(2, window.devicePixelRatio || 1)
    this.width = this.canvas.offsetWidth
    this.height = this.canvas.offsetHeight
    this.canvas.width = Math.round(this.width * pixel)
    this.canvas.height = Math.round(this.height * pixel)
    this.ctx.setTransform(pixel, 0, 0, pixel, 0, 0)
    // The page may still be scaling the section in as it is measured.
    const grown = own.width / this.width
    this.scale = box.width / grown / WIDE
    this.left = (box.left - own.left) / grown
    this.top = (box.bottom - own.top) / grown - GROUND * this.scale
    this.aim()
    if (this.frame && this.written < 1) return
    this.settle()
  }

  /** Take the ink and the seal red from the page, in either theme. */
  colour() {
    const look = getComputedStyle(this.canvas)
    this.ink = look.getPropertyValue('--ink').trim()
    this.seal = look.getPropertyValue('--seal').trim()
    if (this.width) this.draw()
  }

  /** Write the drawing from the left edge, `after` this many seconds. */
  write(after = 0) {
    this.hidden = false
    this.written = this.tail = 0
    this.wave = 1
    this.clock = -after
    this.wake()
  }

  /** Wipe the canvas and wait to be written. */
  hide() {
    this.settle()
    this.hidden = true
    this.draw()
  }

  /** Turn into another drawing, from wherever the line is now. */
  show(id: DrawingId, still = false) {
    if (id === this.id) return
    this.id = id
    this.from.x.set(this.x)
    this.from.y.set(this.y)
    this.lift = { x: this.dot.x, y: this.dot.y }
    this.aim()
    if (still) { this.settle(); return }
    this.wave = 0
    if (this.written >= 1) this.clock = 0
    this.wake()
  }

  /** Do the drawing's small move once more, unless something is still going on. */
  again() {
    if (this.written < 1 || this.wave < 1 || this.clock < LAND + ACT) return
    this.clock = LAND
    this.wake()
  }

  /** The pointer passes, in CSS pixels from the canvas's corner. */
  pluck(x: number, y: number) {
    const now = performance.now(), { hand } = this
    const gap = (now - hand.seen) / 1000
    const vx = x - hand.x, vy = y - hand.y
    hand.x = x
    hand.y = y
    hand.seen = now
    if (gap > 0.1 || this.written < 1) return
    const by = (v: number) => Math.max(-50, Math.min(50, v)) * 30
    this.push(x, y, 64, by(vx), by(vy))
  }

  private push(x: number, y: number, reach: number, vx: number, vy: number) {
    let met = false
    for (let i = 1; i < COUNT - 1; i++) {
      const d2 = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2
      if (d2 > reach * reach) continue
      const k = (1 - d2 / (reach * reach)) ** 2
      // However hard it's hit, the picture stays readable.
      this.speed.x[i] = hold(this.speed.x[i] + vx * k)
      this.speed.y[i] = hold(this.speed.y[i] + vy * k)
      met = true
    }
    if (!met) return
    this.swinging = true
    this.wake()
  }

  private aim() {
    const { to, left, top, scale, width } = this
    const body = trace(drawings[this.id].line, BODY)
    const ground = top + GROUND * scale, right = left + WIDE * scale
    for (let i = 0; i < COUNT; i++) {
      const before = i / SIDE, after = (i - SIDE - BODY + 1) / SIDE
      const inside = i - SIDE
      to.x[i] = inside < 0 ? -12 + (left + 12) * before : inside >= BODY ? right + (width + 12 - right) * after : left + body.x[inside] * scale
      // The ground is drawn by hand too, and level where it meets the drawing.
      const run = Math.min(1, (inside < 0 ? left : width - right) / 200)
      const sway = 2.2 * run * Math.sin(Math.PI * (inside < 0 ? before : after)) * Math.sin(to.x[i] * 0.013)
      to.y[i] = inside < 0 || inside >= BODY ? ground + sway : top + body.y[inside] * scale
    }
  }

  private settle() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.written = this.tail = this.wave = 1
    this.clock = Infinity
    this.swinging = false
    for (const a of [this.off.x, this.off.y, this.speed.x, this.speed.y]) a.fill(0)
    this.place()
    this.draw()
  }

  private wake() {
    if (this.frame) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    const dt = Math.min(1 / 24, Math.max(0, now - this.last) / 1000)
    this.last = now
    this.clock += dt
    if (this.written < 1) {
      this.written = clamp(this.clock / WRITE)
      if (this.written === 1) this.clock = 0
    } else this.tail = clamp(this.tail + dt / LAND)
    if (this.wave < 1 && this.written === 1) {
      this.wave = clamp(this.clock / CHANGE)
      if (this.wave === 1) this.clock = 0
    }
    if (this.swinging) this.swing(dt)
    const landing = this.clock < LAND, before = this.clock - dt < LAND
    this.place()
    // The dot lands and the line gives a little.
    if (this.written === 1 && this.wave === 1 && !landing && before) this.push(this.dot.x, this.dot.y, 90, 0, 60)
    this.draw()
    if (this.written < 1 || this.wave < 1 || this.clock < LAND + ACT || this.swinging) {
      this.frame = requestAnimationFrame(this.tick)
      return
    }
    this.frame = 0
  }

  /** A string: each place is pulled home, and along by its neighbours. */
  private swing(dt: number) {
    const { off, speed } = this
    const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps
    let most = 0
    for (let s = 0; s < steps; s++) {
      for (const [o, v] of [[off.x, speed.x], [off.y, speed.y]] as const) {
        for (let i = 1; i < COUNT - 1; i++) v[i] += (3600 * (o[i - 1] + o[i + 1] - 2 * o[i]) - 190 * o[i] - 5.5 * v[i]) * h
        for (let i = 1; i < COUNT - 1; i++) {
          o[i] += v[i] * h
          most = Math.max(most, Math.abs(o[i]), Math.abs(v[i]) * 0.05)
        }
      }
    }
    if (most > 0.15) return
    this.swinging = false
    for (const a of [off.x, off.y, speed.x, speed.y]) a.fill(0)
  }

  /** Work out where every place of the line, and the dot, is right now. */
  private place() {
    const { to, from, off, x, y, scale, left, top } = this
    const drawing = drawings[this.id]
    const act = clamp((this.clock - LAND) / ACT)
    const acting = this.wave === 1 && this.written === 1 && act > 0 && act < 1
    // The change runs along the drawing only: the ground is the same line.
    const front = smooth(this.wave) * (1 + LOOSE)
    for (let i = 0; i < COUNT; i++) {
      const k = this.wave === 1 ? 1 : smooth(clamp((front - clamp((i - SIDE) / BODY)) / LOOSE))
      x[i] = from.x[i] + (to.x[i] - from.x[i]) * k + off.x[i]
      y[i] = from.y[i] + (to.y[i] - from.y[i]) * k + off.y[i]
      if (!acting) continue
      const [mx, my] = drawing.lineMoves((to.x[i] - left) / scale, (to.y[i] - top) / scale, act)
      x[i] += mx * scale
      y[i] += my * scale
    }
    const seat = { x: left + drawing.dot[0] * scale, y: top + drawing.dot[1] * scale }
    if (this.written < 1) {
      this.dot = { ...this.pen(this.reached()), open: 1 }
    } else if (this.wave < 1) {
      const pen = this.pen(SIDE + clamp(front - LOOSE / 2) * BODY)
      const k = smooth(clamp(this.wave / 0.3))
      this.dot = { x: this.lift.x + (pen.x - this.lift.x) * k, y: this.lift.y + (pen.y - this.lift.y) * k, open: 1 }
    } else if (this.clock < LAND) {
      // Off the end of the drawing, up and over, and down into its place.
      const k = smooth(clamp(this.clock / LAND)), end = left + WIDE * scale, ground = top + GROUND * scale
      this.dot = { x: end + (seat.x - end) * k, y: ground + (seat.y - ground) * k - 150 * scale * Math.sin(Math.PI * k), open: 1 }
    } else {
      const move = acting ? drawing.dotMoves(act) : { x: 0, y: 0, open: 1 }
      this.dot = { x: seat.x + move.x * scale, y: seat.y + move.y * scale, open: move.open }
    }
  }

  private reached = () => smooth(this.written) * (SIDE + BODY)
  private pen(at: number) {
    const i = Math.min(COUNT - 2, Math.floor(at)), f = at - i
    return { x: this.x[i] + (this.x[i + 1] - this.x[i]) * f, y: this.y[i] + (this.y[i + 1] - this.y[i]) * f }
  }

  private draw() {
    const { ctx, x, y, dot, scale } = this
    ctx.clearRect(0, 0, this.width, this.height)
    if (this.hidden) return
    ctx.strokeStyle = this.ink
    ctx.lineCap = ctx.lineJoin = 'round'
    const thick = Math.max(0.42, scale)
    const last = Math.min(COUNT - 1, Math.floor(this.reached() + SIDE * smooth(this.tail)))
    // A brush held at one angle: broad on the way up and down, fine across.
    // Neighbours of nearly the same width share a stroke, or their round ends
    // would show as beads.
    let body = 0.3, width = 0
    for (let i = 0; i < last; i++) {
      const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i]
      body += ((Math.abs(dy) / (Math.hypot(dx, dy) || 1)) - body) * 0.12
      const now = thick * (5.5 + 8.5 * body)
      if (Math.abs(now - width) > 0.08) {
        if (i) ctx.stroke()
        ctx.lineWidth = width = now
        ctx.beginPath()
        ctx.moveTo(x[i], y[i])
      }
      ctx.lineTo(x[i + 1], y[i + 1])
    }
    if (last > 0) ctx.stroke()
    ctx.fillStyle = this.seal
    ctx.beginPath()
    const r = 15.5 * thick
    ctx.ellipse(dot.x, dot.y, r * Math.max(1, dot.open), r * dot.open, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  dispose() {
    cancelAnimationFrame(this.frame)
  }
}
