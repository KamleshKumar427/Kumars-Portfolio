/**
 * The ground under the pond: sand that falls away into a deep channel, and one
 * giant granite rock that climbs out of it. Traced from granite-bed.webp, so
 * the relief sits exactly under the ledges and cracks in the photograph.
 *
 * Heights are columns of water: 0 is the surface, above it is negative. The
 * shader reads them from a small texture, the koi and their food read the same
 * numbers here, so what looks solid is solid. No Three.js.
 */
type Point = [number, number]

/** Water over the sand at the foot of the rock, and how much deeper the channel is. */
export const shelfLevel = 2.4
export const channelRelief = 3.0
/** The highest the rock may stand above the water. */
export const crest = 0.34

/** Outlines in the photograph, from its top left corner: the whole rock, and the
 * three blocks that the cracks divide it into. */
const rock: Point[] = [[.86, 0], [.83, .04], [.815, .07], [.8, .11], [.76, .14], [.725, .185], [.715, .22], [.7, .27], [.65, .3], [.6, .34], [.575, .38], [.565, .43], [.575, .48], [.6, .5], [.645, .497], [.665, .51], [.685, .53], [.68, .565], [.64, .6], [.605, .66], [.585, .7], [.56, .76], [.55, .8], [.5, .83], [.46, .87], [.43, .92], [.405, .99], [.33, 1.25], [1.6, 1.25], [1.6, -.4], [.9, -.4]]
const blocks: Point[][] = [
  [[.5, .43], [.575, .3], [.7, .2], [.8, 0], [.8, -.4], [1.6, -.4], [1.6, -.27], [1, .135], [.95, .215], [.9, .28], [.85, .336], [.8, .386], [.75, .44], [.7, .497], [.68, .54], [.5, .54]],
  [[.7, .497], [.6, .56], [.52, .7], [.585, .702], [.62, .696], [.7, .661], [.79, .646], [.81, .596], [.83, .592], [.9, .58], [1, .561], [1.6, .5], [1.6, -.27], [1, .135], [.95, .215], [.9, .28], [.85, .336], [.8, .386], [.75, .44]],
  [[.52, .7], [.3, 1], [.3, 1.25], [1.6, 1.25], [1.6, .5], [1, .561], [.9, .58], [.83, .592], [.81, .596], [.79, .646], [.7, .661], [.62, .696], [.585, .702]],
]

const smooth = (x: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** Smooth random hills, 0 to 1. */
function noise(x: number, y: number) {
  const hash = (i: number, j: number) => { const h = Math.sin(127.1 * i + 311.7 * j) * 43758.5453; return h - Math.floor(h) }
  const i = Math.floor(x), j = Math.floor(y), s = smooth(x - i, 0, 1), t = smooth(y - j, 0, 1)
  return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t
}

/** How far inside an outline a point is, in heights of the photograph. 0 outside. */
function inside(x: number, y: number, edge: Point[]) {
  let nearest = Infinity, within = false
  for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) {
    const [ax, ay] = edge[j], [bx, by] = edge[i]
    if (ay > y !== by > y && x < ax + (bx - ax) * (y - ay) / (by - ay)) within = !within
    const dx = 1.5 * (bx - ax), dy = by - ay, px = 1.5 * (x - ax), py = y - ay
    const t = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy)))
    nearest = Math.min(nearest, (px - t * dx) ** 2 + (py - t * dy) ** 2)
  }
  return within ? Math.sqrt(nearest) : 0
}

/** The column of water over a point of the photograph, with v pointing up. */
function columnAt(u: number, v: number) {
  const channel = smooth(0.41 + 0.43 * v + 0.023 * Math.sin(13 * v) - u, -0.05, 0.4)
  const sand = shelfLevel + channel * (1.95 + (channelRelief - 1.95) * smooth(v, 0.1, 0.95))
  const y = 1 - v, t = Math.min(1, inside(u, y, rock) / 0.4)
  if (!t) return sand
  // Rounded shoulders, steep at the foot, and highest nearest the visitor. All
  // of it lies under water but the crown, at the far edge of the page.
  const crown = 0.95 * smooth(u + 0.4 * (y - 0.5), 0.75, 0.93)
  let rise = (1.25 + 0.55 * smooth(y + 0.5 * (u - 0.7), 0.2, 0.5) + crown) * (1 - (1 - t) ** 2) ** 0.6
  const deep = Math.max(...blocks.map(block => inside(u, y, block)))
  rise -= Math.min(rise, 0.34) * (1 - Math.min(1, deep / 0.085)) ** 2
  // The grain of the granite runs up to the right. Weather has worn ledges along it.
  const along = 1.25 * u + 0.55 * v, across = 0.83 * v - 0.82 * u
  rise += Math.min(1, rise) * (0.34 * noise(7 * along, 17 * across) + 0.17 * noise(19 * along + 5, 41 * across) - 0.24)
  return Math.max(-crest, sand - rise)
}

const wide = 192, tall = 128
let baked: Float32Array | null = null

/** Column, its slope along u and v, and how open each point is to the sky. */
export function bakeBed() {
  if (baked) return { data: baked, wide, tall }
  const raw = new Float32Array(wide * tall)
  for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) raw[y * wide + x] = columnAt((x + 0.5) / wide, (y + 0.5) / tall)
  const at = (x: number, y: number) => raw[Math.min(tall - 1, Math.max(0, y)) * wide + Math.min(wide - 1, Math.max(0, x))]
  const data = new Float32Array(4 * wide * tall)
  for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
    const here = at(x, y)
    // Rock standing over a point hides the sky from it. Most of all at the foot.
    let hidden = 0
    for (let i = 0; i < 16; i++) {
      const reach = i % 2 ? 9 : 3.5, turn = i * Math.PI / 8
      hidden += Math.max(0, here - at(Math.round(x + reach * Math.cos(turn)), Math.round(y + reach * Math.sin(turn)))) / (reach * 0.11)
    }
    data.set([here, (at(x + 1, y) - at(x - 1, y)) * wide / 2, (at(x, y + 1) - at(x, y - 1)) * tall / 2, 1 / (1 + 0.055 * hidden)], 4 * (y * wide + x))
  }
  baked = data
  return { data, wide, tall }
}

/** Where the photograph lies under the page, in screen heights. */
export function plate(aspect: number) {
  const tall = 1.82 * Math.max(1, aspect / 1.5)
  const landscape = smooth(aspect, 0.5, 1.3)
  return { u: 0.665 - 0.065 * landscape, v: 0.5, wide: 1.5 * tall, tall }
}

/** Water over a point of the page (0 to 1, y up), seen straight down. Negative on dry rock. */
export function waterAt(x: number, y: number, aspect: number) {
  const { data } = bakeBed(), p = plate(aspect)
  const across = (p.u + (x - 0.5) * aspect / p.wide) * wide - 0.5, up = (p.v + (y - 0.5) / p.tall) * tall - 0.5
  const i = Math.min(wide - 2, Math.max(0, Math.floor(across))), j = Math.min(tall - 2, Math.max(0, Math.floor(up)))
  const s = Math.min(1, Math.max(0, across - i)), t = Math.min(1, Math.max(0, up - j))
  const at = (a: number, b: number) => data[4 * (b * wide + a)]
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
}
