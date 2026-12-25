/**
 * The line drawings of the hero and of Education. Each is one line in a 1000 x 700 box: it comes in on
 * the ground at the left, makes the picture and leaves on the ground at the
 * right, so any drawing can turn into any other without the line breaking.
 * The red dot goes in last. No imports, so scripts/check-hero-line.mjs can
 * read this file as it is.
 */
export type Point = readonly [number, number]
export type DrawingId = 'card' | 'handshake' | 'elephant' | 'mosque' | 'cathedral' | 'cat'
/** How far something is moved: x, y, and for the dot how open it is. */
export type Nudge = { x: number; y: number; open: number }
type Drawing = {
  line: Point[]
  dot: Point
  /** What it does once the dot has landed, `t` from 0 to 1. */
  lineMoves: (x: number, y: number, t: number) => [number, number]
  dotMoves: (t: number) => Nudge
}

export const GROUND = 600
export const WIDE = 1000

const circle = (cx: number, cy: number, r: number, from: number, to: number, n: number): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })
/** The card lies a little turned, around its own middle. */
const turned = ([x, y]: Point): Point => {
  const c = Math.cos(-0.2), s = Math.sin(-0.2)
  return [392 + x * c - y * s, 330 + x * s + y * c]
}
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const swell = (t: number) => Math.sin(Math.PI * t)
const near = (x: number, y: number, cx: number, cy: number, reach: number) =>
  Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / reach ** 2)
/** How far the dome sinks when the dot comes down halfway through. */
const give = (t: number) => 14 * Math.exp(-(((t - 0.5) / 0.09) ** 2))
const still: Nudge = { x: 0, y: 0, open: 1 }

const CARD: Point[] = [
  [-235, -36], [-205, -46], [-60, -46], [80, -46], [191, -46], [205, -59], [205, -102], [197, -120], [179, -128],
  [80, -128], [-60, -128], [-179, -128], [-197, -120], [-205, -102], [-205, -40], [-205, 50], [-205, 102],
  [-197, 120], [-179, 128], [-60, 128], [80, 128], [179, 128], [197, 120], [205, 102], [205, 40], [206, -20],
  [214, -50],
]
/** The waves of a contactless card go out from here. */
const TAP: Point = [572, 302]
const wave = (r: number, from: number, to: number) => circle(...TAP, r, from, to, 7)

/** Up and back down on itself, with a balcony and a pointed top. */
const minaret = (x: number, top: number): Point[] => {
  const up: Point[] = [[24, 600], [7, 592], [2, 566], [2, 430], [2, top + 158], [3, top + 134], [12, top + 118], [12, top + 110], [3, top + 98], [2, top + 74]]
  return [...up.map(([w, y]): Point => [x - w, y]), [x, top], ...up.reverse().map(([w, y]): Point => [x + w, y])]
}
/** The cathedral's columns, from right to left. */
const COLUMNS: Point[] = [604, 540, 460, 396].flatMap((x, i): Point[] => [
  [x + 12, 556], [x + 12, 424], [x, 410], [x - 12, 424], [x - 12, 556], [[572, 500, 428, 374][i], 566],
])

export const drawings: Record<DrawingId, Drawing> = {
  cat: {
    line: [
      [0, 600], [120, 603], [250, 599], [330, 604], [346, 596], [348, 582], [370, 570], [390, 552], [396, 500],
      [388, 446], [366, 396], [350, 352], [348, 326], [326, 322], [298, 314], [280, 298], [276, 280], [266, 270],
      [272, 256], [282, 240], [290, 216], [304, 190], [326, 170], [340, 158], [344, 130], [356, 102], [364, 102],
      [378, 124], [394, 146], [420, 148], [446, 132], [468, 108], [476, 112], [478, 142], [484, 172], [492, 206],
      [490, 246], [478, 280], [474, 306], [500, 334], [548, 374], [592, 424], [616, 480], [616, 534], [594, 580],
      [548, 604], [490, 606], [446, 606], [428, 598], [436, 580], [462, 574], [468, 550], [468, 512], [488, 472],
      [526, 452], [568, 462], [596, 500], [614, 556], [652, 594], [714, 604], [778, 590], [822, 548], [832, 490],
      [808, 446], [768, 436], [740, 462], [748, 498], [786, 512], [828, 524], [868, 560], [922, 592], [1000, 600],
    ],
    dot: [330, 236],
    // The tail flicks and the eye blinks twice.
    lineMoves: (x, y, t) => {
      const tail = clamp((x - 640) / 100) * clamp((596 - y) / 100)
      return [tail * 30 * Math.sin(t * 4 * Math.PI) * (1 - t), 0]
    },
    dotMoves: (t) => {
      const blink = Math.min(1, Math.abs(t - 0.32) / 0.055, Math.abs(t - 0.52) / 0.055)
      return { x: 0, y: 0, open: 0.12 + 0.88 * blink }
    },
  },
  handshake: {
    line: [
      [0, 600], [90, 603], [150, 592], [172, 540], [176, 460], [182, 380], [204, 316], [246, 284], [274, 264],
      ...circle(292, 196, 58, 112, 428, 12),
      [330, 268], [372, 300], [404, 344], [440, 376], [474, 380], [506, 366], [532, 362], [546, 376], [536, 394],
      [508, 400], [484, 392], [478, 374], [496, 358], [530, 364], [566, 378], [600, 362], [632, 318], [664, 284],
      [692, 266], ...circle(712, 196, 58, 112, 428, 12),
      [752, 268], [800, 292], [824, 340], [832, 420], [836, 500], [850, 566], [890, 598], [1000, 600],
    ],
    dot: [512, 378],
    lineMoves: (x, y, t) => [0, near(x, y, 512, 378, 110) * 26 * Math.sin(t * 6 * Math.PI) * swell(t)],
    dotMoves: (t) => ({ ...still, y: 26 * Math.sin(t * 6 * Math.PI) * swell(t) }),
  },
  card: {
    line: [
      [0, 600], [80, 602], [132, 584], [152, 520], [146, 440], [150, 384], ...CARD.map(turned),
      ...wave(64, -77, -77).slice(1, 2), ...wave(76, -61, 33), ...wave(101, 45, 45).slice(1, 2), ...wave(126, 34, -57),
      ...wave(151, -65, -65).slice(1, 2), ...wave(176, -57, 23),
      [720, 412], [718, 470], [738, 536], [784, 582], [850, 600], [920, 602], [1000, 600],
    ],
    dot: turned([-143, 18]),
    // The tap: a pulse goes out through the waves.
    lineMoves: (x, y, t) => {
      const dx = x - TAP[0], dy = y - TAP[1], far = Math.hypot(dx, dy) || 1
      const push = 18 * clamp((x - 600) / 40) * clamp((250 - far) / 60) * Math.sin(clamp(t * 2.2 - far / 260) * 2 * Math.PI)
      return [(push * dx) / far, (push * dy) / far]
    },
    dotMoves: (t) => ({ ...still, open: 1 + 0.45 * Math.sin(Math.min(1, t * 3) * Math.PI) }),
  },
  elephant: {
    line: [
      [0, 600], [140, 603], [300, 599], [440, 604], [466, 598], [474, 560], [474, 500], [458, 452], [420, 434],
      [388, 408], [380, 430], [368, 480], [334, 540], [270, 566], [210, 544], [182, 490], [184, 442], [200, 426],
      [216, 444], [222, 486], [250, 508], [280, 494], [298, 446], [300, 380], [298, 320], [316, 256], [362, 208],
      [424, 188], [496, 192], [552, 236], [572, 310], [548, 384], [494, 416], [444, 384], [426, 312], [444, 240],
      [498, 190], [580, 164], [668, 162], [752, 186], [812, 240], [842, 316], [850, 384], [874, 430], [888, 490],
      [882, 536], [870, 492], [852, 440], [846, 500], [850, 566], [848, 600], [812, 608], [774, 602], [768, 556],
      [760, 506], [716, 484], [650, 484], [592, 496], [568, 536], [566, 590], [540, 606], [500, 607], [560, 606],
      [700, 604], [860, 602], [1000, 600],
    ],
    dot: [198, 398],
    // It tosses the ball and catches it: the trunk dips, throws and gives.
    lineMoves: (x, y, t) => [0, near(x, y, 200, 440, 70) * (t < 0.2 ? 60 * t : 12 * Math.exp(-14 * (t - 0.2)) + 20 * swell(Math.max(0, (t - 0.8) / 0.2)))],
    dotMoves: (t) => {
      const up = clamp((t - 0.2) / 0.6)
      const give = 20 * swell(Math.max(0, (t - 0.8) / 0.2))
      return { ...still, y: t < 0.2 ? 60 * t : 12 * (1 - up) - 640 * up * (1 - up) + give }
    },
  },
  // Islamabad: the Faisal Mosque, a low tent between four thin minarets.
  mosque: {
    line: [
      [0, 600], [70, 602], ...minaret(142, 92), ...minaret(232, 142), [276, 598], [306, 574], [372, 508], [432, 430],
      [492, 326], [500, 316], [508, 326], [568, 430], [628, 508], [694, 574], [716, 594], [702, 604], [640, 604],
      [618, 594], [572, 520], [508, 424], [500, 414], [492, 424], [428, 520], [382, 594], [396, 605], [500, 604],
      [640, 603], ...minaret(768, 142), ...minaret(858, 92), [930, 601], [1000, 600],
    ],
    dot: [616, 214],
    // The sun climbs a little and glows.
    lineMoves: () => [0, 0],
    dotMoves: (t) => ({ x: 0, y: -46 * swell(t), open: 1 + 0.5 * swell(t) }),
  },
  // Helsinki: the cathedral on Senate Square, next to the university.
  cathedral: {
    line: [
      [0, 600], [80, 602], [176, 598], [186, 586], [216, 584], [226, 572], [254, 568], [262, 550], [262, 420],
      [262, 350], [266, 322], ...circle(300, 316, 30, 190, 350, 7), [334, 322], [338, 344], [360, 352], [404, 350],
      [418, 340], [420, 290], [418, 262], ...circle(500, 250, 80, 176, 262, 7), [497, 140], [500, 122], [503, 140],
      ...circle(500, 250, 80, 278, 364, 7), [582, 262], [580, 290], [582, 340], [596, 350], [640, 352], [662, 344],
      [666, 322], ...circle(700, 316, 30, 190, 350, 7), [734, 322], [738, 350], [738, 420], [737, 540], [728, 566],
      [690, 569], [634, 568], ...COLUMNS, [360, 552], [360, 424], [356, 410], [338, 404], [334, 396], [348, 386],
      [420, 352], [494, 322], [506, 322], [580, 352], [652, 386], [666, 396], [662, 404], [646, 410], [642, 424],
      [642, 552], [654, 567], [700, 571], [776, 573], [786, 584], [816, 586], [826, 598], [910, 602], [1000, 600],
    ],
    dot: [500, 106],
    // The dot hops twice on top of the dome, which gives a little.
    lineMoves: (x, y, t) => [0, near(x, y, 500, 140, 90) * give(t)],
    dotMoves: (t) => ({ ...still, y: give(t) - 62 * Math.abs(Math.sin(2 * Math.PI * t)) * (1 - 0.6 * t) }),
  },
}

/** A smooth curve through the points (centripetal Catmull-Rom), as `n` places
 *  an even step apart along the line. */
export function trace(points: Point[], n: number): { x: Float32Array; y: Float32Array; length: number } {
  const x: number[] = [], y: number[] = [], run: number[] = [0]
  const gap = (a: Point, b: Point) => Math.max(1e-3, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])))
  const beyond = (a: Point, b: Point): Point => [2 * a[0] - b[0], 2 * a[1] - b[1]]
  const between = (a: Point, b: Point, ta: number, tb: number, t: number): Point => {
    const k = (t - ta) / (tb - ta)
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  }
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i], p2 = points[i + 1]
    const p0 = points[i - 1] ?? beyond(p1, p2), p3 = points[i + 2] ?? beyond(p2, p1)
    const t1 = gap(p0, p1), t2 = t1 + gap(p1, p2), t3 = t2 + gap(p2, p3)
    for (let j = 0; j < 16; j++) {
      const t = t1 + ((t2 - t1) * j) / 16
      const a1 = between(p0, p1, 0, t1, t), a2 = between(p1, p2, t1, t2, t), a3 = between(p2, p3, t2, t3, t)
      const [px, py] = between(between(a1, a2, 0, t2, t), between(a2, a3, t1, t3, t), t1, t2, t)
      x.push(px)
      y.push(py)
    }
  }
  x.push(points[points.length - 1][0])
  y.push(points[points.length - 1][1])
  for (let i = 1; i < x.length; i++) run.push(run[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]))
  const length = run[run.length - 1]
  const out = { x: new Float32Array(n), y: new Float32Array(n), length }
  for (let i = 0, k = 1; i < n; i++) {
    const at = (length * i) / (n - 1)
    while (k < run.length - 1 && run[k] < at) k++
    const f = (at - run[k - 1]) / (run[k] - run[k - 1] || 1)
    out.x[i] = x[k - 1] + (x[k] - x[k - 1]) * f
    out.y[i] = y[k - 1] + (y[k] - y[k - 1]) * f
  }
  return out
}
