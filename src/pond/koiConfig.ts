/**
 * ════════════════════════════════════════════════════════════════
 *  KOI POND · "Feed my pet" — tunable parameters (single source).
 *  Realizes the §8 Fish companion as the Lab chapter's centerpiece.
 *  Every feel-knob the brief asked for lives here; tweak freely.
 * ════════════════════════════════════════════════════════════════
 */
export type KoiConfig = {
  fishCount: number
  fishScale: number
  swimSpeed: number
  fedSpeedBoost: number
  foodAttraction: number
  foodLifespanMs: number
  /** how fast one nibbling fish drains a pellet (mass/sec). Lower = food lingers. */
  eatRatePerSec: number
  pelletsPerClick: number

  weights: {
    separation: number
    cohesion: number
    alignment: number
    wander: number
    bounds: number
  }
  radii: {
    separation: number
    cohesion: number
    alignment: number
    arrive: number
    eat: number
  }

  /** Visible water plane size (world units) — wide so it fills the screen width. */
  waterWidth: number
  waterDepth: number
  /** Elliptical fish swim area half-extents (wide × shallow). */
  swimHalfWidth: number
  swimHalfDepth: number
  /** Food pellet display radius. */
  pelletSize: number
  cameraAngle: 'angled' | 'topdown'

  limits: {
    maxPellets: number
    maxFoodPoints: number
  }

  palette: {
    light: string
    sky: string
    /** warm golden-hour color the water reflects at grazing angles + the surrounding bank */
    horizon: string
    bank: string
  }
}

export const koiConfig: KoiConfig = {
  fishCount: 6,
  fishScale: 1.5,
  swimSpeed: 0.62,
  fedSpeedBoost: 1.9,
  foodAttraction: 1.85,
  /** ms after a fish reaches the food before uneaten pellets fade (was ~13s). */
  foodLifespanMs: 4300,
  eatRatePerSec: 1.85,
  pelletsPerClick: 7,

  weights: {
    separation: 1.5,
    cohesion: 0.62,
    alignment: 0.55,
    wander: 0.9,
    bounds: 1.7,
  },
  radii: {
    separation: 1.275,
    cohesion: 1.7,
    alignment: 1.25,
    arrive: 1.5,
    eat: 0.6, // mouth reach at the current fish scale
  },

  waterWidth: 64,
  waterDepth: 38,
  swimHalfWidth: 11,
  swimHalfDepth: 4.5,
  pelletSize: 0.078,
  cameraAngle: 'angled',

  limits: {
    maxPellets: 64,
    maxFoodPoints: 6,
  },

  palette: {
    light: '#ffecca', // golden-hour sun
    sky: '#cfe9ea', // soft bright horizon — keeps the scene from reading dark
    horizon: '#f5dca6', // warm reflection at grazing angles
    bank: '#5f7b46', // mossy garden bank around the pond
  },
}

export function liteConfig(base: KoiConfig = koiConfig): KoiConfig {
  return {
    ...base,
    fishCount: Math.min(base.fishCount, 4),
    limits: { ...base.limits, maxPellets: 28 },
  }
}
