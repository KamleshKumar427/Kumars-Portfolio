/**
 * Which koi the pointer means, and where its name floats. Everything here is in
 * pixels on screen, so a koi deep in the water answers where the visitor sees it.
 */

/** A koi as it appears: a line from nose to tail, and half its width. */
export type Body = { noseX: number; noseY: number; tailX: number; tailY: number; half: number }
export type Box = { x: number; y: number; width: number; height: number }

/** How near the pointer has to come, and how far it may slip before the name lets go. */
const near = 18
const grip = 26
/** The name rests up and to the right of the koi. */
const rest = { x: 34, y: -62 }
const gap = 6
const margin = 12

/** Pixels from the pointer to the edge of a koi. 0 anywhere on it. */
function distance({ noseX, noseY, tailX, tailY, half }: Body, x: number, y: number) {
  const alongX = tailX - noseX, alongY = tailY - noseY
  const at = ((x - noseX) * alongX + (y - noseY) * alongY) / (alongX * alongX + alongY * alongY || 1)
  const t = Math.min(1, Math.max(0, at))
  return Math.max(0, Math.hypot(noseX + t * alongX - x, noseY + t * alongY - y) - half)
}

/** The koi under the pointer, or -1. The one already named keeps its name until
 * the pointer has left it, and has either reached another koi or open water. */
export function pointedAt(bodies: Body[], x: number, y: number, current: number) {
  let best = -1, least = near
  bodies.forEach((body, i) => {
    let away = distance(body, x, y)
    if (i === current) away = away === 0 ? -1 : Math.max(0.5, away - grip)
    if (away < least) { best = i; least = away }
  })
  return best
}

/** Move `box` out of `other` the short way. `share` is how much of it this box takes. */
function part(box: Box, other: Box, share: number) {
  const dx = box.x + box.width / 2 - other.x - other.width / 2
  const dy = box.y + box.height / 2 - other.y - other.height / 2
  const overX = (box.width + other.width) / 2 + gap - Math.abs(dx)
  const overY = (box.height + other.height) / 2 + gap - Math.abs(dy)
  if (overX <= 0 || overY <= 0) return
  if (overX < overY) {
    const push = overX * (dx < 0 ? -1 : 1)
    box.x += push * share
    if (share < 1) other.x -= push * (1 - share)
  } else {
    const push = overY * (dy < 0 ? -1 : 1)
    box.y += push * share
    if (share < 1) other.y -= push * (1 - share)
  }
}

/** Let each name follow its koi, clear of the other names, the text and the edges.
 * `follow` runs from 0 (stay) to 1 (jump straight there). Every frame starts over
 * from the koi, so the names stack in the same order as the koi and lines don't cross. */
export function float(labels: (Box & { atX: number; atY: number; follow: number })[], walls: Box[], width: number, height: number) {
  const spots = labels.map(l => ({ x: l.atX + rest.x, y: l.atY + rest.y - l.height / 2, width: l.width, height: l.height }))
  for (let round = 0; round < 16; round++) {
    spots.forEach((spot, i) => {
      for (let j = i + 1; j < spots.length; j++) part(spot, spots[j], 0.5)
      for (const wall of walls) part(spot, wall, 1)
      spot.x = Math.max(margin, Math.min(width - margin - spot.width, spot.x))
      spot.y = Math.max(margin, Math.min(height - margin - spot.height, spot.y))
    })
  }
  labels.forEach((label, i) => {
    label.x += (spots[i].x - label.x) * label.follow
    label.y += (spots[i].y - label.y) * label.follow
  })
}
