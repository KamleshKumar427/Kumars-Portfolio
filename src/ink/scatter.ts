/**
 * The theme change, in grains. The new theme spreads from the switch as a wave.
 * Where it passes, the words and pictures on screen come apart into grains of
 * their own colour, drift outward, and swim back to their places in the new
 * theme. Each word or picture sharpens while its own grains arrive, so nothing
 * ever stands still waiting for the rest. The page itself never moves, so nothing has to be laid out again.
 *
 * Each grain's path is worked out in the shader from the time alone, so tens of
 * thousands cost next to nothing. storeTheme (lib/theme.ts) decides when.
 */
import { compile } from './grains'

/** The wave: how far it runs and how soft its edge is, in vmax, and for how
 *  long, in seconds. The same three numbers are in THEME CHANGE in index.css. */
const REACH = 165
const EDGE = 22
const WAVE = 0.9
/** Seconds from the wave leaving a word or picture until its grains are home. */
const AWAY = 1.05
/** The last seconds of that: the grains thin out as the real thing comes in. */
const LANDING = 0.26
/** The most grains, and the closest they sit, in px. Fine as dust, but enough
 *  of them that the ink on the page stays as dense as it was. */
const MOST_WORDS = 110000
const MOST_PICTURE = 90000
const FINEST_WORDS = 0.85
const FINEST_PICTURE = 1.3

const vertexSource = `#version 300 es
  layout(location=0) in vec4 seat; // x, y, size, luck
  layout(location=1) in vec4 was;
  layout(location=2) in vec4 becomes;
  layout(location=3) in float land;
  uniform vec2 size, source;
  uniform float time, pixel, speed, edge;
  out vec3 colour;
  out float strength;
  void main() {
    float luck = seat.w, other = fract(luck*57.31);
    vec2 away = seat.xy - source;
    float far = length(away);
    float leave = (far + edge*0.5)/speed + 0.05*other;
    float home = land - 0.08*luck;
    float t = time - leave;
    float x = clamp(t / (home - leave), 0.0, 1.0);
    // Leaves quickly and keeps moving until it is home.
    float out_ = 5.35 * pow(x, 0.9) * pow(1.0 - x, 1.7);
    // Neighbours feel the same current, so words leave in strands.
    float bend = 2.1*sin(seat.x*0.009 + time*0.9) + 2.3*cos(seat.y*0.012 - time*0.7);
    vec2 path = away/max(far, 1.0)*(50.0 + 150.0*luck) + vec2(cos(bend), sin(bend))*(45.0 + 75.0*other);
    vec2 at = seat.xy + path*out_;
    gl_Position = t < 0.0 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4(at/size*vec2(2.0,-2.0) + vec2(-1.0,1.0), 0.0, 1.0);
    gl_PointSize = pixel * seat.z * mix(1.0, 0.68 + 0.35*luck*luck, min(1.0, out_));
    vec4 own = mix(was, becomes, smoothstep(0.0, 0.16, t));
    colour = own.rgb;
    strength = own.a * smoothstep(0.0, 0.05, t) * mix(1.0, 0.55 + 0.35*luck, min(1.0, out_))
      * (1.0 - smoothstep(home - ${(LANDING * 0.6).toFixed(3)}, home, time));
  }`
const fragmentSource = `#version 300 es
  precision mediump float;
  in vec3 colour;
  in float strength;
  out vec4 result;
  void main() {
    float a = smoothstep(0.5, 0.26, length(gl_PointCoord - 0.5)) * strength;
    result = vec4(colour*a, a);
  }`

type Word = { text: string; x: number; y: number; box: DOMRect; holder: Element; look: CSSStyleDeclaration }
type Picture = {
  source: HTMLImageElement | HTMLCanvasElement
  box: DOMRect
  seen: View
  /** A see-through canvas, drawn in the page's own ink. */
  inked?: boolean
}
/** What of an element can be seen: its window, and how opaque it is. */
type View = { left: number; top: number; right: number; bottom: number; alpha: number; look: CSSStyleDeclaration }

/** Every word and picture on screen, where the browser put it. */
function readPage(width: number, height: number) {
  const views = new Map<Element, View>()
  const view = (el: Element): View => {
    const known = views.get(el)
    if (known) return known
    const look = getComputedStyle(el)
    const outer = el.parentElement ? view(el.parentElement) : { left: 0, top: 0, right: width, bottom: height, alpha: 1 }
    const own = { ...outer, alpha: outer.alpha * Number(look.opacity), look }
    if (look.overflow !== 'visible') {
      const box = el.getBoundingClientRect()
      own.left = Math.max(own.left, box.left)
      own.top = Math.max(own.top, box.top)
      own.right = Math.min(own.right, box.right)
      own.bottom = Math.min(own.bottom, box.bottom)
    }
    views.set(el, own)
    return own
  }
  const shows = (el: Element, box: DOMRect) => {
    const { left, top, right, bottom, alpha, look } = view(el)
    const x = box.left + box.width / 2, y = box.top + box.height / 2
    return alpha > 0.2 && look.visibility === 'visible' && x > left && x < right && y > top && y < bottom
  }

  const bar = document.querySelector('.nav.is-scrolled')
  const barBottom = bar?.getBoundingClientRect().bottom ?? 0
  const words: Word[] = []
  const pictures: Picture[] = []
  const range = document.createRange()
  const pen = document.createElement('canvas').getContext('2d')!
  const walker = document.createTreeWalker(document.getElementById('root')!, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, node => {
    if (!(node instanceof Element)) return NodeFilter.FILTER_ACCEPT
    const box = node.getBoundingClientRect()
    const offScreen = box.height > 0 && (box.bottom < 0 || box.top > height)
    return offScreen ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  })
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (node instanceof HTMLImageElement || node instanceof HTMLCanvasElement) {
      const box = node.getBoundingClientRect()
      const drawn = node instanceof HTMLCanvasElement || (node.complete && node.naturalWidth > 0)
      const seen = view(node)
      const inside = box.right > seen.left && box.left < seen.right && box.bottom > seen.top && box.top < seen.bottom
      if (drawn && inside && box.width && seen.alpha > 0.2) pictures.push({ source: node, box, seen })
      continue
    }
    const holder = node.parentElement
    if (!(node instanceof Text) || !holder) continue
    for (const found of node.data.matchAll(/\S+/g)) {
      range.setStart(node, found.index)
      range.setEnd(node, found.index + found[0].length)
      const box = range.getBoundingClientRect()
      if (!box.width || !shows(holder, box) || (box.top < barBottom && !bar?.contains(holder))) continue
      const { look } = view(holder)
      dress(pen, look)
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText('x')
      const text = look.textTransform === 'uppercase' ? found[0].toUpperCase() : found[0]
      words.push({ text, x: box.left, y: box.top + (box.height - up - down) / 2 + up, box, holder, look })
    }
  }
  return { words, pictures }
}

function dress(ctx: CanvasRenderingContext2D, look: CSSStyleDeclaration) {
  ctx.font = `${look.fontStyle} ${look.fontWeight} ${look.fontSize} ${look.fontFamily}`
  ctx.letterSpacing = look.letterSpacing === 'normal' ? '0px' : look.letterSpacing
}

/** Pictures are read at half size: their grains are coarser than that anyway. */
const HALF = 0.5

/** `read`: keep it in memory, for a sheet that is read back again. */
function sheet(width: number, height: number, read = false) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(width))
  canvas.height = Math.max(1, Math.ceil(height))
  return canvas.getContext('2d', { willReadFrequently: read })!
}

/** The words in the colours they have right now. */
function paintWords(words: Word[], width: number, height: number) {
  const ctx = sheet(width, height, true)
  for (const { text, x, y, look } of words) {
    dress(ctx, look)
    ctx.fillStyle = look.color
    ctx.fillText(text, x, y)
  }
  return ctx.getImageData(0, 0, width, height).data
}

/** The pictures, cropped as the page crops them. Pictures of nothing but their
 *  own background, or that are all background to the page (the pond), stay. */
function paintPictures(pictures: Picture[], width: number, height: number) {
  const ctx = sheet(width * HALF, height * HALF)
  const loose: Picture[] = []
  for (const picture of pictures) {
    const { source, box, seen } = picture
    const { look } = seen
    // Only the part of the picture that shows.
    const left = Math.max(seen.left, box.left), top = Math.max(seen.top, box.top)
    const own = sheet((Math.min(seen.right, box.right) - left) * HALF, (Math.min(seen.bottom, box.bottom) - top) * HALF)
    own.scale(HALF, HALF)
    own.translate(-left, -top)
    const natural = source instanceof HTMLImageElement ? [source.naturalWidth, source.naturalHeight] : [source.width, source.height]
    const fit = look.objectFit === 'cover' ? Math.max : look.objectFit === 'contain' ? Math.min : null
    const scale = fit?.(box.width / natural[0], box.height / natural[1])
    const w = scale ? natural[0] * scale : box.width, h = scale ? natural[1] * scale : box.height
    own.beginPath()
    own.roundRect(box.left, box.top, box.width, box.height, parseFloat(look.borderTopLeftRadius) || 0)
    own.clip()
    const [beside, above] = look.objectPosition.split(' ').map(part => parseFloat(part) / 100)
    own.drawImage(source, box.left + (box.width - w) * beside, box.top + (box.height - h) * above, w, h)
    if (source instanceof HTMLCanvasElement) {
      // An opaque canvas: keep what stands out from its paper, and take the
      // paper out of its colour, or pale edges would show in the dark. A
      // see-through one (the hero's line) is all ink already.
      const image = own.getImageData(0, 0, own.canvas.width, own.canvas.height)
      const { data } = image
      const corner = 4 * (image.width + 1)
      const [r, g, b, paper] = data.slice(corner, corner + 4)
      // On dark paper ink glows, and its dim halo is light, not ink.
      const full = r + g + b < 200 ? 330 : 210
      let ink = 0
      picture.inked = !paper
      for (let i = 0; i < data.length; i += 4) {
        if (!paper) { if (data[i + 3]) ink++; continue }
        const depth = Math.min(1, (Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b)) / full)
        if (depth < 0.42) { data[i + 3] = 0; continue }
        data[i] = r + (data[i] - r) / depth
        data[i + 1] = g + (data[i + 1] - g) / depth
        data[i + 2] = b + (data[i + 2] - b) / depth
        ink++
      }
      if (!ink || ink > image.width * image.height * 0.45) continue
      own.putImageData(image, 0, 0)
    }
    ctx.drawImage(own.canvas, left * HALF, top * HALF)
    loose.push(picture)
  }
  return { data: ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data, loose }
}

/** An even, slightly shaken spread of at most `most` grains over what's drawn. */
function seats(data: Uint8ClampedArray, width: number, height: number, finest: number, most: number, scale = 1) {
  const across = Math.max(1, Math.ceil(width * scale))
  // Which rows hold anything: most of a page is paper, and skipping it is what
  // keeps the start quick with grains this fine.
  const inRow = new Uint32Array(Math.ceil(height * scale) + 2)
  let drawn = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] > 90) { drawn++; inRow[((i / 4 / across) | 0) + 1]++ }
  const step = Math.max(finest, Math.sqrt(drawn / scale ** 2 / most))
  const found: { at: number; x: number; y: number }[] = []
  for (let row = step / 2; row < height; row += step) {
    const n = (row * scale) | 0
    if (step < 2 && !(inRow[n] || inRow[n + 1] || inRow[n + 2])) continue
    for (let column = step / 2; column < width; column += step) {
      const x = Math.min(width - 1, Math.max(0, column + (Math.random() - 0.5) * step * 0.7))
      const y = Math.min(height - 1, Math.max(0, row + (Math.random() - 0.5) * step * 0.7))
      const at = (((y * scale) | 0) * across + ((x * scale) | 0)) * 4
      if (data[at + 3] > 90) found.push({ at, x, y })
    }
  }
  return { found, body: 1.75 * step }
}

/** What lands together: the words of one element, or one picture. */
type Home = { el: Element; look: CSSStyleDeclaration; land: number }

/** Groups boxes by element, and finds the group under any point on screen. */
function homesOf(items: { el: Element; look: CSSStyleDeclaration; box: DOMRect }[], width: number, height: number, landing: (far: number) => number, source: { x: number; y: number }) {
  const cell = 4
  const across = Math.ceil(width / cell) + 1, down = Math.ceil(height / cell) + 1
  const map = new Uint16Array(across * down)
  const homes: Home[] = []
  const known = new Map<Element, number>()
  for (const { el, look, box } of items) {
    let n = known.get(el)
    if (n === undefined) {
      known.set(el, n = homes.length)
      homes.push({ el, look, land: 0 })
    }
    const left = Math.max(0, box.left), right = Math.min(width, box.right), top = Math.max(0, box.top), bottom = Math.min(height, box.bottom)
    // The wave reaches its farthest corner last.
    const far = Math.hypot(Math.max(source.x - left, right - source.x), Math.max(source.y - top, bottom - source.y))
    homes[n].land = Math.max(homes[n].land, landing(far))
    for (let row = (top / cell) | 0; row <= bottom / cell; row++) map.fill(n, row * across + ((left / cell) | 0), row * across + ((right / cell) | 0) + 1)
  }
  return { homes, landAt: (x: number, y: number) => homes[map[((y / cell) | 0) * across + ((x / cell) | 0)]].land }
}

/** After every animation on the page has drawn this frame, while WebGL canvases
 *  can still be read: that is when resize observers report. */
const afterDrawing = () => new Promise<void>(done => {
  requestAnimationFrame(() => {
    const observer = new ResizeObserver(() => { observer.disconnect(); done() })
    observer.observe(document.body)
  })
})

/** Ends the change that is still settling, if there is one. */
let settle: (() => void) | undefined
/** Counts the presses, so a quick second one takes over from the first. */
let latest = 0

/** Run `change` as a wave from a point on screen. Throws before changing
 *  anything if this browser can't draw it. */
export async function scatter(source: { x: number; y: number }, change: () => void) {
  const run = ++latest
  settle?.()
  const root = document.documentElement
  const width = root.clientWidth, height = window.innerHeight
  const canvas = document.createElement('canvas')
  canvas.className = 'theme-grains'
  canvas.setAttribute('aria-hidden', 'true')
  const pixel = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = Math.round(width * pixel)
  canvas.height = Math.round(height * pixel)
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false })
  if (!gl) throw new Error('no WebGL2')
  const program = compile(gl, vertexSource, fragmentSource)

  await afterDrawing()
  if (run !== latest) return
  const { words, pictures } = readPage(width, height)
  const picture = paintPictures(pictures, width, height)
  const wordsWere = paintWords(words, width, height)
  const inWords = seats(wordsWere, width, height, FINEST_WORDS, MOST_WORDS)
  const inPictures = seats(picture.data, width, height, FINEST_PICTURE, MOST_PICTURE, HALF)
  const count = inWords.found.length + inPictures.found.length

  const vmax = Math.max(width, height) / 100
  const speed = (REACH * vmax) / WAVE
  const landing = (far: number) => (far + EDGE * vmax * 0.5) / speed + AWAY
  const wordHomes = homesOf(words.map(w => ({ ...w, el: w.holder })), width, height, landing, source)
  const pictureHomes = homesOf(picture.loose.map(p => ({ el: p.source, look: p.seen.look, box: p.box })), width, height, landing, source)
  const lasts = Math.max(0, ...[...wordHomes.homes, ...pictureHomes.homes].map(home => home.land))
  let returns: Animation[] = []
  // Ended early, perhaps before the browser was ready to begin.
  let over = false

  const flip = () => {
    if (over || run !== latest) return change()
    // Freezes transitions first, so the new colours are read at once.
    root.classList.add('is-scattered')
    change()
    // Each comes back in the last moments of its own grains' way home. From 1%,
    // not 0: what is fully invisible isn't drawn, and the first time a browser
    // draws half-transparent words or pictures it can freeze mid-flight.
    const back = ({ el, land }: Home, frames: PropertyIndexedKeyframes) => {
      const animation = el.animate(frames, { delay: (land - LANDING) * 1000, duration: LANDING * 1000, fill: 'both' })
      animation.pause()
      return animation
    }
    returns = [
      ...pictureHomes.homes.map(home => back(home, { opacity: ['0.01', home.look.opacity] })),
      ...wordHomes.homes.map(home => back(home, { '--ink-back': ['1%', '100%'], textShadow: ['none', home.look.textShadow] })),
    ]
    document.body.append(canvas)
    const wordsAre = paintWords(words, width, height)
    // Pictures keep their colours, but what is drawn in ink changes with it.
    const inked = picture.loose.filter(p => p.inked)
    inked.forEach(p => p.source.dispatchEvent(new Event('recolour')))
    const picturesAre = inked.length ? paintPictures(pictures, width, height).data : picture.data
    const seat = new Float32Array(count * 4)
    const was = new Uint8Array(count * 4), becomes = new Uint8Array(count * 4)
    const land = new Float32Array(count)
    let n = 0
    for (const [{ found, body }, before, after, { landAt }] of [[inPictures, picture.data, picturesAre, pictureHomes], [inWords, wordsWere, wordsAre, wordHomes]] as const) {
      for (const { at, x, y } of found) {
        seat.set([x, y, body, Math.random()], n * 4)
        was.set(before.subarray(at, at + 4), n * 4)
        becomes.set(after.subarray(at, at + 4), n * 4)
        land[n] = landAt(x, y)
        n++
      }
    }
    gl.useProgram(program)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    ;[seat, was, becomes, land].forEach((data, slot) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      gl.enableVertexAttribArray(slot)
      const isColour = data instanceof Uint8Array
      gl.vertexAttribPointer(slot, data === land ? 1 : 4, isColour ? gl.UNSIGNED_BYTE : gl.FLOAT, isColour, 0, 0)
    })
    const set = (name: string) => gl.getUniformLocation(program, name)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(set('size'), width, height)
    gl.uniform2f(set('source'), source.x, source.y)
    gl.uniform1f(set('pixel'), pixel)
    gl.uniform1f(set('speed'), speed)
    gl.uniform1f(set('edge'), EDGE * vmax)
  }

  root.style.setProperty('--drop-x', `${source.x}px`)
  root.style.setProperty('--drop-y', `${source.y}px`)
  const wave = document.startViewTransition?.(flip)
  if (!wave) flip()

  let frame = 0
  let start = Infinity
  const finish = () => {
    if (over) return
    over = true
    settle = undefined
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', finish)
    window.removeEventListener('resize', finish)
    root.classList.remove('is-scattered')
    returns.forEach(animation => animation.cancel())
    // Only an interrupted change still has grains out, and they fade.
    const landed = (performance.now() - start) / 1000 >= lasts
    canvas.style.opacity = '0'
    canvas.style.viewTransitionName = 'none' // the next change needs the name
    window.setTimeout(() => {
      canvas.remove()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }, landed ? 0 : 350)
  }
  settle = finish
  // Someone who scrolls or resizes gets the page back at once.
  window.addEventListener('scroll', finish, { passive: true })
  window.addEventListener('resize', finish)

  await wave?.ready.catch(() => {})
  if (over) return
  start = performance.now()
  returns.forEach(animation => animation.play())
  const time = gl.getUniformLocation(program, 'time')
  const draw = () => {
    const now = (performance.now() - start) / 1000
    gl.uniform1f(time, now)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.POINTS, 0, count)
    if (now > lasts) finish()
    else frame = requestAnimationFrame(draw)
  }
  draw()
}
