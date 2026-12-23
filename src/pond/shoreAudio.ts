// Single impact from “Water Plop - Sound Effect (HD)”, uploaded by Gaming Sound FX.
// https://www.youtube.com/watch?v=bCPKfDOYyOc
import dropletUrl from '../assets/pond-droplet.mp3'
import shoreUrl from '../assets/pebble-shore.mp3'
import { arrivalAtCenter, shoreSet } from './shoreSet'

// Both the washes and the feeding sound pass through this master gain.
const pondMasterGain = 0.312 * 0.60

// Stereo field recording by apintofmild, CC0. Trimmed, equalised and levelled.
// https://freesound.org/people/apintofmild/sounds/819474/
// The first eight seconds are a crossfaded bed. Each following cut contains
// one complete wash and retreat. 'peak' is the centre of its loudest 200 ms.
const bedSeconds = 8
const ripple = { offset: 8, length: 3.5, peak: 2.14 }
const swell = { offset: 11.5, length: 5, peak: 2.45 }
const breaker = { offset: 16.5, length: 6, peak: 1.67 }
const lap = { offset: 22.5, length: 4, peak: 1.41 }

function selectWash(broad: boolean, strength: number, slot: number) {
  if (broad) return breaker
  if (slot % 2 === 0) return strength > 0.52 ? swell : lap
  return strength > 0.52 ? lap : ripple
}

export class ShoreAudio {
  private context = new AudioContext()
  private master = this.context.createGain()
  private waves = this.context.createGain()
  private presence = 0
  private droplet?: Promise<AudioBuffer | null>
  private dropBuffer?: AudioBuffer
  private abort = new AbortController()
  private recording?: Promise<AudioBuffer>
  private sources = new Set<AudioBufferSourceNode>()
  private timer?: number
  private suspendTimer?: number
  private generation = 0

  constructor() {
    this.master.gain.value = 0
    this.waves.connect(this.master)
    this.master.connect(this.context.destination)
  }

  get running() { return this.context.state === 'running' }

  unlock() { return this.context.resume() }

  private async load(url: string) {
    const response = await fetch(url, { signal: this.abort.signal })
    if (!response.ok) throw new Error('The shore recording could not be loaded.')
    return this.context.decodeAudioData(await response.arrayBuffer())
  }

  private source(buffer: AudioBuffer, volume: number, destination = this.waves) {
    const node = this.context.createBufferSource()
    const gain = this.context.createGain()
    node.buffer = buffer
    gain.gain.value = volume
    node.connect(gain).connect(destination)
    this.sources.add(node)
    node.onended = () => {
      this.sources.delete(node)
      node.disconnect()
      gain.disconnect()
    }
    return node
  }

  setPresence(level: number) {
    const previous = this.presence
    this.presence = level
    if (this.timer !== undefined && previous !== level) {
      this.waves.gain.setTargetAtTime(level, this.context.currentTime, level > previous ? 0.9 : 0.32)
    }
  }

  private loadDroplet() {
    this.droplet ??= this.load(dropletUrl).then(buffer => {
      this.dropBuffer = buffer
      return buffer
    }).catch(() => {
      this.droplet = undefined
      return null
    })
    return this.droplet
  }

  /** Play the impact slower for something heavier than a grain. */
  async drop(rate = 1) {
    const id = this.generation
    const impact = performance.now()
    const buffer = this.dropBuffer ?? await this.loadDroplet()
    if (!buffer || !this.running || id !== this.generation || performance.now() - impact > 250) return
    const voice = this.source(buffer, 0.54, this.master)
    voice.playbackRate.value = rate * (0.96 + Math.random() * 0.08)
    voice.start()
  }

  async play(epoch: number, section: HTMLElement, onInterruption: () => void) {
    const id = ++this.generation
    const ctx = this.context
    window.clearTimeout(this.suspendTimer)
    void this.loadDroplet()
    this.master.gain.cancelScheduledValues(ctx.currentTime)
    this.master.gain.setTargetAtTime(pondMasterGain, ctx.currentTime, 0.012)
    // Unlock directly in the click handler, even on a cold network load.
    const unlocked = this.unlock()
    this.recording ??= this.load(shoreUrl).catch((error: unknown) => {
      this.recording = undefined
      throw error
    })
    try {
      const [buffer] = await Promise.all([this.recording, unlocked])
      if (id !== this.generation) return false
      if (ctx.state !== 'running') throw new Error('Audio output is unavailable.')
      const elapsed = () => (performance.now() - epoch) / 1000
      const bed = this.source(buffer, 0.65)
      bed.loop = true
      bed.loopEnd = bedSeconds
      bed.start(ctx.currentTime, elapsed() % bedSeconds)
      this.waves.gain.cancelScheduledValues(ctx.currentTime)
      this.waves.gain.setValueAtTime(0, ctx.currentTime)
      this.waves.gain.setTargetAtTime(this.presence, ctx.currentTime, 0.9)

      const scheduled = new Set<number>()
      const schedule = () => {
        const time = elapsed(), now = ctx.currentTime
        const aspect = section.clientWidth / Math.max(1, section.clientHeight)
        const slot = Math.floor((-shoreSet.origin - shoreSet.speed * time) / shoreSet.spacing)
        for (const old of scheduled) if (old > slot + 3) scheduled.delete(old)
        for (let i = slot + 3; i >= slot - 3; i--) {
          if (scheduled.has(i)) continue
          const crest = arrivalAtCenter(i, aspect)
          const wash = selectWash(crest.broad, crest.strength, i)
          const rate = crest.broad ? 0.90 : 0.96 + 0.08 * (1 - crest.strength)
          const untilStart = crest.at - wash.peak / rate - time
          const skip = Math.max(0, -untilStart * rate)
          if (untilStart > 0.55 || skip >= wash.length) continue
          scheduled.add(i)
          const voice = this.source(buffer, 0.12 + 0.86 * crest.strength ** 2)
          voice.playbackRate.value = rate
          // Joining halfway through a visible wave also joins its sound there.
          voice.start(now + Math.max(0, untilStart), wash.offset + skip, wash.length - skip)
        }
      }
      schedule()
      this.timer = window.setInterval(schedule, 220)
      ctx.onstatechange = () => {
        if (ctx.state !== 'running' && id === this.generation) onInterruption()
      }
      return true
    } catch (error) {
      if (id !== this.generation) return false
      throw error
    }
  }

  pause() {
    const id = ++this.generation
    const ctx = this.context
    ctx.onstatechange = null
    window.clearInterval(this.timer)
    this.timer = undefined
    window.clearTimeout(this.suspendTimer)
    const now = ctx.currentTime
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setTargetAtTime(0, now, 0.018)
    for (const node of this.sources) node.stop(now + 0.09)
    this.suspendTimer = window.setTimeout(() => {
      if (id === this.generation && ctx.state === 'running') void ctx.suspend().catch(() => {})
    }, 100)
  }

  dispose() {
    this.pause()
    window.clearTimeout(this.suspendTimer)
    this.abort.abort()
    void this.context.close().catch(() => {})
  }
}
