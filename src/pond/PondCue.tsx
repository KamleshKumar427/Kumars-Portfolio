import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { koiVarieties } from './varieties'

export type PondCueHandle = { ate: (fish: number, left: number) => void; dropped: () => void }

const touch = () => window.matchMedia('(pointer: coarse)').matches

/** One line under the title. It says how to feed the koi, then who is eating. */
export function PondCue({ ref }: { ref: Ref<PondCueHandle> }) {
  const [line, setLine] = useState(() => `Take a break. ${touch() ? 'Tap' : 'Click'} the water to drop some food.`)
  const bites = useRef(new Map<number, number>())
  const hint = useRef<number>(undefined)
  const waiting = useRef(false)

  useImperativeHandle(ref, () => ({
    dropped() {
      window.clearTimeout(hint.current)
      if (!bites.current.size) waiting.current = true
    },
    ate(fish, left) {
      const tally = bites.current
      tally.set(fish, (tally.get(fish) ?? 0) + 1)
      const name = (i: number) => koiVarieties[i % koiVarieties.length].name
      if (waiting.current) {
        waiting.current = false
        setLine(`${name(fish)} got there first.`)
      }
      if (left) return
      const [[first, most], second] = [...tally].sort((a, b) => b[1] - a[1])
      const won = most > 1 && most !== second?.[1]
      setLine(won ? `All gone. ${name(first)} had the most, ${most} bites.` : 'All gone. They shared that one evenly.')
      tally.clear()
      hint.current = window.setTimeout(() => {
        setLine(touch() ? 'Tap again. They’ll keep eating.' : 'Now hold and drag to lead them around.')
      }, 5200)
    },
  }), [])

  useEffect(() => () => window.clearTimeout(hint.current), [])
  // Keying the text replays its fade each time the line changes.
  return <p className="pond-cue" role="status"><span key={line}>{line}</span></p>
}
