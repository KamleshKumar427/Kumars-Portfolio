import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { ShoreAudio } from './shoreAudio'

type SoundState = 'off' | 'waiting' | 'loading' | 'on' | 'error'
const pondActions = { off: 'Unmute sound', waiting: 'Enable sound', loading: 'Mute sound', on: 'Mute sound', error: 'Retry sound' }
const muteKey = 'koi-pond-muted'

export type PondSoundHandle = { setPresence: (level: number) => void; drop: () => void; splash: () => void }

export function ShoreSound({ epoch, pondRef }: { epoch: number; pondRef: Ref<PondSoundHandle> }) {
  const button = useRef<HTMLButtonElement>(null)
  const player = useRef<ShoreAudio | null>(null)
  const requested = useRef(false)
  const muted = useRef(false)
  const presence = useRef(0)
  const exitTimer = useRef<number>(undefined)
  const [state, setState] = useState<SoundState>('off')

  const pause = useCallback(() => {
    window.clearTimeout(exitTimer.current)
    exitTimer.current = undefined
    if (requested.current) player.current?.pause()
    requested.current = false
    setState('off')
  }, [])

  const play = useCallback(async (automatic: boolean) => {
    const section = button.current?.closest('section')
    if (!section || document.hidden || requested.current) return
    requested.current = true
    try {
      player.current ??= new ShoreAudio()
      player.current.setPresence(presence.current)
      setState(automatic && !player.current.running ? 'waiting' : 'loading')
      if (await player.current.play(epoch, section, pause)) setState('on')
    } catch (error) {
      pause()
      setState(automatic && error instanceof DOMException && error.name === 'NotAllowedError' ? 'waiting' : 'error')
    }
  }, [epoch, pause])

  const setPresence = useCallback((level: number) => {
    const entering = presence.current === 0 && level > 0
    presence.current = level
    player.current?.setPresence(level)
    if (level > 0) {
      window.clearTimeout(exitTimer.current)
      exitTimer.current = undefined
      if (entering && !muted.current && !document.hidden) void play(true)
    } else if (!player.current?.running) {
      pause()
    } else if (exitTimer.current === undefined) {
      // Also fade on a rapid jump past the pond. Reversing scroll cancels
      // this stop and rejoins the same wave without restarting playback.
      exitTimer.current = window.setTimeout(pause, 1500)
    }
  }, [pause, play])

  useImperativeHandle(pondRef, () => ({
    setPresence,
    drop() {
      if (muted.current || presence.current <= 0 || document.hidden) return
      if (!requested.current) void play(false)
      player.current?.drop()
    },
    // Nobody asked for this one, so it never starts the sound by itself.
    splash() {
      if (!muted.current && presence.current > 0 && !document.hidden) void player.current?.drop(0.58)
    },
  }), [play, setPresence])

  useEffect(() => {
    const section = button.current?.closest('section')
    if (!section) return
    try { muted.current = sessionStorage.getItem(muteKey) === 'true' } catch { /* Storage is optional. */ }
    const sync = () => {
      if (presence.current <= 0 || document.hidden) pause()
      else if (!muted.current) void play(true)
    }
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pagehide', pause)
    window.addEventListener('pageshow', sync)
    return () => {
      window.clearTimeout(exitTimer.current)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pagehide', pause)
      window.removeEventListener('pageshow', sync)
      requested.current = false
      player.current?.dispose()
      player.current = null
    }
  }, [pause, play])

  // Some browsers leave an autoplay resume pending until a trusted gesture.
  // A feeding tap unlocks that same request and still reaches the fish.
  const unlock = useCallback(() => {
    if (!requested.current) { void play(false); return }
    void player.current?.unlock().catch(pause)
  }, [play, pause])

  useEffect(() => {
    const section = button.current?.closest('section')
    if (!section || state !== 'waiting') return
    const onGesture = (event: Event) => {
      if (presence.current > 0 && !muted.current && !button.current?.contains(event.target as Node)) unlock()
    }
    // Touch browsers can unlock on release. Capture both ends of a feeding
    // gesture so audio is available by the time the first grain lands.
    const events = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']
    for (const type of events) section.addEventListener(type, onGesture, true)
    return () => {
      for (const type of events) section.removeEventListener(type, onGesture, true)
    }
  }, [state, unlock])

  const toggle = () => {
    const turnOff = requested.current && state !== 'waiting'
    muted.current = turnOff
    try { sessionStorage.setItem(muteKey, String(turnOff)) } catch { /* Storage is optional. */ }
    if (turnOff) pause()
    else unlock()
  }

  const label = pondActions[state]
  const description = label.replace('sound', 'pond sound')
  const soundEnabled = state === 'on' || state === 'loading'
  return (
    <div className="shore-sound">
      <button ref={button} type="button" onClick={toggle} aria-label={description} title={description}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 9h4L12 5.5v13L7.5 15h-4z" />
          {soundEnabled ? <path d="M15.5 8.5a5 5 0 0 1 0 7m2.7-9.7a8.8 8.8 0 0 1 0 12.4" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
        </svg>
      </button>
      <span className="sr-only" role="status">{state === 'error' ? 'Wave sound is unavailable. Try again.' : state === 'loading' ? 'Loading wave sound.' : ''}</span>
    </div>
  )
}
