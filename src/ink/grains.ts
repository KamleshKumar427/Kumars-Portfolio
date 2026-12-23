/**
 * Ink that writes. A few thousand grains hold the shape of a red kanji, then
 * unravel into a line of text from left to right, turning to ink on the way. Stirred by a pointer they
 * scatter like ink in water and swim back to their places.
 *
 * Plain WebGL2 and no library: positions are worked out here, once per frame,
 * and drawn as soft points. InkWriting.tsx owns when it runs.
 */

/** Where each grain belongs, in CSS pixels from the canvas's corner. */
type Trace = { x: Float32Array; y: Float32Array; red: Float32Array; order: Float32Array; count: number }

export type InkState = 'writing' | 'stirred' | 'resting'

const MAX_GRAINS = 9000
/** Seconds: the kanji gathers, then the line is written. */
const GATHER = 0.85
const WRITE = 1.15
/** How far a pointer stirs the ink, in CSS pixels. */
const REACH = 84

const vertexSource = `#version 300 es
  layout(location=0) in vec4 at; // x, y, speed, how red
  layout(location=1) in float luck;
  uniform vec2 size;
  uniform float pixel, body;
  out float tint, strength;
  void main() {
    // Moving ink thins out and spreads; settled ink is small and dark.
    float loose = smoothstep(20.0, 420.0, at.z);
    gl_Position = vec4(at.xy / size * vec2(2.0,-2.0) + vec2(-1.0,1.0), 0.0, 1.0);
    gl_PointSize = pixel * body * mix(1.15, 0.75 + 1.5*luck*luck, loose);
    tint = at.w;
    strength = mix(1.0, 0.30 + 0.55*luck, loose);
  }`
const fragmentSource = `#version 300 es
  precision mediump float;
  in float tint, strength;
  uniform vec3 ink, seal;
  out vec4 colour;
  void main() {
    float a = smoothstep(0.5, 0.26, length(gl_PointCoord - 0.5)) * strength;
    colour = vec4(mix(ink, seal, tint) * a, a);
  }`

/** Find every inked pixel of an element's text exactly where the browser put
 *  it, and thin them to an even spread of at most `limit` grains. */
function trace(width: number, height: number, limit: number, draw: (ctx: CanvasRenderingContext2D) => void): Trace {
  const scale = 2
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.scale(scale, scale)
  draw(ctx)
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  let inked = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] > 127) inked++
  const step = Math.max(1.2, Math.sqrt(inked / scale ** 2 / limit)) * scale
  const x: number[] = [], y: number[] = [], red: number[] = []
  for (let row = step / 2; row < canvas.height; row += step) {
    for (let column = step / 2; column < canvas.width; column += step) {
      const px = column + (Math.random() - 0.5) * step * 0.7
      const py = row + (Math.random() - 0.5) * step * 0.7
      const i = (Math.min(canvas.height - 1, Math.max(0, py | 0)) * canvas.width + Math.min(canvas.width - 1, Math.max(0, px | 0))) * 4
      if (data[i + 3] < 128) continue
      x.push(px / scale)
      y.push(py / scale)
      red.push(data[i] > 127 ? 1 : 0)
    }
  }
  return { x: Float32Array.from(x), y: Float32Array.from(y), red: Float32Array.from(red), order: new Float32Array(x.length), count: x.length }
}

/** The heading, letter by letter, so kerning and line breaks match the page. */
function traceHeading(heading: HTMLElement, frame: DOMRect, limit: number) {
  const lines: { top: number; left: number; right: number }[] = []
  const shape = trace(frame.width, frame.height, limit, ctx => {
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      const style = getComputedStyle(node.parentElement!)
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      ctx.fillStyle = node.parentElement!.closest('em') ? '#f00' : '#000'
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText('x')
      for (let i = 0; i < node.length; i++) {
        if (!node.data[i].trim()) continue
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const box = range.getBoundingClientRect()
        ctx.fillText(node.data[i], box.left - frame.left, box.top - frame.top + (box.height - up - down) / 2 + up)
        const line = lines.find(l => Math.abs(l.top - box.top) < box.height / 2)
        if (line) line.right = Math.max(line.right, box.right)
        else lines.push({ top: box.top, left: box.left, right: box.right })
      }
    }
  })
  // When the pen reaches each grain, from 0 to 1 along all the lines.
  const total = lines.reduce((sum, l) => sum + l.right - l.left, 0)
  for (let i = 0; i < shape.count; i++) {
    let before = 0
    let n = 0
    while (n < lines.length - 1 && shape.y[i] + frame.top > lines[n + 1].top) { before += lines[n].right - lines[n].left; n++ }
    shape.order[i] = (before + shape.x[i] + frame.left - lines[n].left) / total
  }
  return shape
}

export function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'ink shader')
  return program
}

const rgb = (colour: string) => {
  const ctx = document.createElement('canvas').getContext('2d')!
  ctx.fillStyle = colour
  ctx.fillRect(0, 0, 1, 1)
  return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(v => v / 255)
}

export class InkGrains {
  private gl: WebGL2RenderingContext
  private program: WebGLProgram
  private moving: WebGLBuffer
  private fixed: WebGLBuffer
  private at = new Float32Array(0)
  private vx = new Float32Array(0)
  private vy = new Float32Array(0)
  private luck = new Float32Array(0)
  private words!: Trace
  private kanji!: Trace
  private clock = Infinity
  private frame = 0
  private last = 0
  private width = 1
  private height = 1
  private pixel = 1
  private hand = { x: 0, y: 0, vx: 0, vy: 0, seen: -1e9 }
  private canvas: HTMLCanvasElement
  private heading: HTMLElement
  private mark: string
  private onChange: (state: InkState) => void

  constructor(canvas: HTMLCanvasElement, heading: HTMLElement, mark: string, onChange: (state: InkState) => void) {
    this.canvas = canvas
    this.heading = heading
    this.mark = mark
    this.onChange = onChange
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false })
    if (!gl) throw new Error('no WebGL2')
    this.gl = gl
    this.program = compile(gl, vertexSource, fragmentSource)
    this.moving = gl.createBuffer()!
    this.fixed = gl.createBuffer()!
    gl.useProgram(this.program)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.measure()
  }

  /** Read the heading's layout again, after a resize. The ink is at rest. */
  measure() {
    const { gl, canvas } = this
    const box = canvas.getBoundingClientRect()
    if (!box.width || !box.height) return
    this.width = box.width
    this.height = box.height
    this.pixel = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(box.width * this.pixel)
    canvas.height = Math.round(box.height * this.pixel)
    this.words = traceHeading(this.heading, box, MAX_GRAINS)
    const n = this.words.count
    const title = this.heading.getBoundingClientRect()
    // Tall enough to cover the label above, short enough to clear the buttons.
    const size = title.height * 1.55
    const { fontFamily } = getComputedStyle(this.heading)
    const drawn = trace(box.width, box.height, n * 1.5, ctx => {
      ctx.font = `500 ${size}px ${fontFamily}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(this.mark, title.left - box.left + title.width / 2, title.top - box.top + title.height / 2)
    })
    // One place in the kanji for each grain of the line. The left of the
    // kanji writes the first letters, so it unravels like a pulled thread.
    const seats = Array.from({ length: n }, (_, i) => Math.floor(((i + Math.random()) / n) * drawn.count))
      .sort((a, b) => drawn.x[a] - drawn.x[b])
    const queue = Array.from({ length: n }, (_, i) => i).sort((a, b) => this.words.order[a] - this.words.order[b])
    this.kanji = { ...this.words, x: new Float32Array(n), y: new Float32Array(n) }
    queue.forEach((grain, i) => {
      this.kanji.x[grain] = drawn.x[seats[i]]
      this.kanji.y[grain] = drawn.y[seats[i]]
    })
    this.at = new Float32Array(n * 4)
    this.vx = new Float32Array(n)
    this.vy = new Float32Array(n)
    this.luck = Float32Array.from({ length: n }, Math.random)
    for (let i = 0; i < n; i++) this.at.set([this.words.x[i], this.words.y[i], 0, this.words.red[i]], i * 4)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fixed)
    gl.bufferData(gl.ARRAY_BUFFER, this.luck, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.moving)
    gl.bufferData(gl.ARRAY_BUFFER, this.at, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(gl.getUniformLocation(this.program, 'size'), this.width, this.height)
    gl.uniform1f(gl.getUniformLocation(this.program, 'pixel'), this.pixel)
    gl.uniform1f(gl.getUniformLocation(this.program, 'body'), 1.35 * Math.max(1.2, Math.sqrt((title.width * title.height * 0.26) / n)))
    this.colour()
  }

  /** Take the ink and the seal red from the page, in either theme. */
  colour() {
    const { gl, program, heading } = this
    const em = heading.querySelector('em')
    const read = (el: Element, name: string) => rgb(getComputedStyle(el).getPropertyValue(name))
    gl.uniform3fv(gl.getUniformLocation(program, 'ink'), read(heading, '--ink'))
    gl.uniform3fv(gl.getUniformLocation(program, 'seal'), read(em ?? heading, '--seal'))
    if (this.frame) return
    this.draw()
  }

  /** Scatter everything across the band, then gather and write. */
  write() {
    const { width, height, kanji, luck } = this
    for (let i = 0; i < kanji.count; i++) {
      // Start as a loose turning cloud around the kanji, not as noise.
      const angle = luck[i] * 40 + kanji.y[i] * 0.02
      const far = (0.22 + 0.5 * Math.random()) * Math.min(width * 0.5, 520)
      this.at[i * 4] = kanji.x[i] + Math.cos(angle) * far
      this.at[i * 4 + 1] = kanji.y[i] + Math.sin(angle) * Math.min(far, height * 0.5) * 0.8
      this.at[i * 4 + 3] = 1
      this.vx[i] = -Math.sin(angle) * 260
      this.vy[i] = Math.cos(angle) * 160
    }
    this.clock = 0
    this.wake('writing')
  }

  /** The pointer passes through, in CSS pixels from the canvas's corner. */
  stir(x: number, y: number) {
    const now = performance.now(), { hand } = this
    const gap = (now - hand.seen) / 1000
    if (gap > 0 && gap < 0.12) {
      hand.vx += (Math.max(-1400, Math.min(1400, (x - hand.x) / gap)) - hand.vx) * 0.5
      hand.vy += (Math.max(-1400, Math.min(1400, (y - hand.y) / gap)) - hand.vy) * 0.5
    } else hand.vx = hand.vy = 0
    hand.x = x
    hand.y = y
    hand.seen = now
    if (this.near(x, y, REACH * 0.6)) this.wake()
  }

  /** A tap drops into the ink and pushes a ring outward. */
  drop(x: number, y: number) {
    if (!this.near(x, y, 60)) return
    const { at, vx, vy } = this
    for (let i = 0; i < vx.length; i++) {
      const dx = at[i * 4] - x, dy = at[i * 4 + 1] - y
      const d = Math.hypot(dx, dy) || 1
      if (d > 190) continue
      const push = 620 * (1 - d / 190) ** 1.5 * (0.6 + 0.8 * this.luck[i])
      vx[i] += (dx / d) * push
      vy[i] += (dy / d) * push
    }
    this.wake()
  }

  private near(x: number, y: number, margin: number) {
    const box = this.heading.getBoundingClientRect(), own = this.canvas.getBoundingClientRect()
    return x > box.left - own.left - margin && x < box.right - own.left + margin
      && y > box.top - own.top - margin && y < box.bottom - own.top + margin
  }

  private wake(as: InkState = 'stirred') {
    if (this.frame) return
    this.onChange(as)
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    const dt = Math.min(1 / 24, Math.max(0, now - this.last) / 1000)
    this.last = now
    this.clock += dt
    const busy = this.step(dt, now)
    this.draw()
    if (busy) { this.frame = requestAnimationFrame(this.tick); return }
    this.frame = 0
    this.onChange('resting')
  }

  private step(dt: number, now: number) {
    const { at, vx, vy, luck, words, kanji, hand, clock } = this
    const time = now / 1000
    const writing = clock < GATHER + WRITE + 1.2
    const stirring = now - hand.seen < 120
    const reach2 = REACH * REACH
    let furthest = 0
    for (let i = 0, k = 0; i < vx.length; i++, k += 4) {
      const written = clock > GATHER + words.order[i] * WRITE + luck[i] * 0.16
      const home = written ? words : kanji
      const dx = at[k] - home.x[i], dy = at[k + 1] - home.y[i]
      const away = Math.abs(dx) + Math.abs(dy)
      if (away > 6) {
        // Far from home the water carries it: neighbours feel the same
        // current, so the ink travels in strands.
        const bend = 2.1 * Math.sin(at[k] * 0.011 + time * 0.9) + 2.3 * Math.cos(at[k + 1] * 0.014 - time * 0.7)
        const pull = 1300 * Math.min(1, (away - 6) / 200) * dt
        vx[i] += Math.cos(bend) * pull
        vy[i] += Math.sin(bend) * pull
      }
      if (stirring) {
        const px = at[k] - hand.x, py = at[k + 1] - hand.y
        const d2 = px * px + py * py
        if (d2 < reach2) {
          const near = (1 - d2 / reach2) ** 2 * (0.55 + 0.9 * luck[i])
          const d = Math.sqrt(d2) || 1
          vx[i] += near * (hand.vx * 7 + (px / d) * 1500) * dt
          vy[i] += near * (hand.vy * 7 + (py / d) * 1500) * dt
        }
      }
      // A critically damped pull home, solved exactly: it can't overshoot or
      // blow up, whatever the frame rate.
      const pace = (writing ? 8.5 : 5) * (0.75 + 0.5 * luck[i])
      const fade = Math.exp(-pace * dt)
      const kx = (vx[i] + pace * dx) * dt, ky = (vy[i] + pace * dy) * dt
      vx[i] = (vx[i] - pace * kx) * fade
      vy[i] = (vy[i] - pace * ky) * fade
      at[k] = home.x[i] + (dx + kx) * fade
      at[k + 1] = home.y[i] + (dy + ky) * fade
      at[k + 2] = Math.hypot(vx[i], vy[i])
      at[k + 3] += ((written ? words.red[i] : 1) - at[k + 3]) * Math.min(1, 5 * dt)
      furthest = Math.max(furthest, away)
    }
    return clock < GATHER + WRITE + 0.2 || stirring || furthest > 0.5
  }

  private draw() {
    const { gl } = this
    gl.bindBuffer(gl.ARRAY_BUFFER, this.moving)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.at)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.POINTS, 0, this.vx.length)
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.gl.deleteBuffer(this.moving)
    this.gl.deleteBuffer(this.fixed)
    this.gl.deleteProgram(this.program)
  }
}
