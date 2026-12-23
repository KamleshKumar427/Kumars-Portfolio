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
  /** Seconds for a single bite and for uneaten feed to become waterlogged. */
  biteDuration: number
  /** How far below the surface the school cruises, shallowest and deepest. */
  cruise: [number, number]
  pelletLifetime: number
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

  /** Elliptical fish swim area half-extents (wide × shallow). */
  swimHalfWidth: number
  swimHalfDepth: number
  /** The camera looks down at a slant, so the middle of the view is up the page. */
  swimCentre: number
  /** Column of water over a place in the pond. Low over the rock, negative where it stands dry. */
  water: (x: number, z: number) => number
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

/** Limits for the wake simulation. A step below 0.7 is stable on its own, but
 * uneven frames feed a checkerboard into the water unless the step is shorter
 * and the finest ripples are damped. scripts/check-pond-light.mjs proves it. */
export const wakeLimits = { step: 0.45, viscosity: 0.08 }

export const koiConfig: KoiConfig = {
  fishCount: 8,
  fishScale: 1.5,
  swimSpeed: 0.62,
  fedSpeedBoost: 1.9,
  foodAttraction: 1.85,
  biteDuration: 0.86,
  cruise: [0.12, 1.35],
  pelletLifetime: 20,
  pelletsPerClick: 7,

  weights: {
    separation: 1.5,
    cohesion: 0.4,
    alignment: 0.55,
    wander: 0.9,
    bounds: 1.7,
  },
  radii: {
    separation: 1.275,
    cohesion: 1.7,
    alignment: 1.25,
    arrive: 1.5,
    eat: 0.21, // suction distance measured from the lips
  },

  swimHalfWidth: 11,
  swimHalfDepth: 3.5,
  swimCentre: -0.95,
  water: () => 9,
  pelletSize: 0.046,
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
    fishCount: Math.min(base.fishCount, 5),
    limits: { ...base.limits, maxPellets: 28 },
  }
}
