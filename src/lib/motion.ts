/** Motion constants: slow, viscous, deliberate. No bounce, no overshoot.
 *  Scroll position → GSAP; hover, press and state → CSS transitions. */

/** GSAP easing name for a quick onset and a long glide. */
export const gsapEase = { water: 'power3.out' }

/** Seconds. */
export const duration = { reveal: 1.05 }

/** The signature scroll reveal, "ink bloom". Used by <Reveal>. */
export const inkBloom = {
  from: { autoAlpha: 0, y: 24, scale: 1.01, filter: 'blur(8px)' },
  to: { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)' },
  stagger: 0.1,
}
