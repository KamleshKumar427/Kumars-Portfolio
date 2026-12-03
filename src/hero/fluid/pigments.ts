import { Color, LinearSRGBColorSpace, Vector3 } from 'three'

// Hue angles in optical-density space. The three brush primaries (Beni red,
// Kin gold, Ruri blue) bracket the orange, leaf-green and violet mixtures.
const hueStops = [3.5, 34, 50.7, 106, 202.2, 283, 363.5]
// Secondary mixtures absorb some light across the whole spectrum. This
// keeps gold and blue leaf-green at the seam instead of fluorescent lime.
const secondaryAbsorption = 0.53

/** Encode absorbance as red/yellow/blue pigment loads. Equal parts of all
 * three carry neutral density; the excess determines hue and strength. */
export function pigmentLoad(hex: string): Vector3 {
  const color = new Color().setStyle(hex, LinearSRGBColorSpace)
  const absorb = (channel: number) => -Math.log(Math.max(channel ** 2.2, 0.004))
  const r = absorb(color.r)
  const g = absorb(color.g)
  const b = absorb(color.b)
  const neutral = Math.min(r, g, b)
  const peak = Math.max(r, g, b)
  const strength = peak - neutral
  if (strength < 1e-6) return new Vector3().setScalar(neutral)

  color.setRGB((peak - r) / strength, (peak - g) / strength, (peak - b) / strength)
  let hue = color.getHSL({ h: 0, s: 0, l: 0 }).h * 360
  if (hue < hueStops[0]) hue += 360
  const end = hueStops.findIndex(stop => stop > hue)
  const fraction = (hue - hueStops[end - 1]) / (hueStops[end] - hueStops[end - 1])
  const position = (end - 1 + fraction) / 2
  const first = Math.floor(position)
  const secondShare = position - first
  // Remove the secondary's built-in neutral absorption before transport.
  // This offset can be signed; the dye buffers are floating point.
  const base = neutral - secondaryAbsorption * strength * Math.min(secondShare, 1 - secondShare)
  const load = new Vector3().setScalar(base)
  load.setComponent(first, base + strength * (1 - secondShare))
  load.setComponent((first + 1) % 3, base + strength * secondShare)
  return load
}

// Inverse of the brush encoding. Decode only when looking at the dye, so
// advection, diffusion and sinking all transport the same pigment mixture.
export const pigmentOptics = /* glsl */ `
  vec3 absorbance(vec3 load) {
    float neutral = min(load.r, min(load.g, load.b));
    vec3 p = load - neutral;
    float strength = p.r + p.g + p.b;
    if (strength < 0.00001) return vec3(max(0.0, neutral));
    neutral += ${secondaryAbsorption} * (strength - max(p.r, max(p.g, p.b)));
    p /= strength;
    float sector;
    if (p.b == 0.0) sector = 2.0 * p.g;
    else if (p.r == 0.0) sector = 2.0 + 2.0 * p.b;
    else sector = 4.0 + 2.0 * p.r;
    const float stops[7] = float[7](${hueStops.map(h => (h / 360).toFixed(7)).join(', ')});
    int i = min(int(sector), 5);
    float h = mix(stops[i], stops[i+1], sector - float(i));
    vec3 hue = clamp(abs(fract(h + vec3(0., 2./3., 1./3.)) * 6. - 3.) - 1., 0., 1.);
    return max(vec3(0.0), neutral + strength * (1.0 - hue));
  }
`
