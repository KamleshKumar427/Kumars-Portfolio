import * as THREE from 'three'
import graniteUrl from '../../assets/granite-bed.webp'
import { bakeBed, plate } from './bedShape'
import nightPinesUrl from '../../assets/night-pines.webp'
import { waterBed } from './waterBed'
import { surfWaves } from './surfWaves'
import { koiConfig, wakeLimits } from '../koiConfig'

// Both maps cover a margin outside the screen. A ray through the edge of
// the surface can see a patch of the bed beyond the viewport.
const MARGIN = 0.74
export const MAX_WAKES = 12
// Every koi stirs the water with its tail, and the visitor with a fingertip.
const MAX_KICKS = koiConfig.fishCount + 1
const WAKE_SECONDS = 2.25
const RAYS_X = 300
const RAYS_Y = 216
const flatVertex = /* glsl */ `
  varying vec2 coord;
  void main() {
    coord = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const normalsFragment = /* glsl */ `
  varying vec2 coord;
  uniform vec2 extent;
  uniform sampler2D previousSurface;
  uniform vec2 cell;
  uniform float waveStep, retention;
  uniform int kickCount;
  uniform vec3 kicks[${MAX_KICKS}];
  uniform float aspect, time;
  uniform float night;
  uniform int wakeCount;
  uniform vec4 wakes[${MAX_WAKES}];
  ${surfWaves}

  void main() {
    vec2 screen = vec2(aspect, 1.0);
    vec2 position = (coord - 0.5) * extent + 0.5 * screen;
    float landscape = smoothstep(0.45, 1.15, aspect);
    Swell breaker = incomingSwell(position, aspect, time);
    // The ripples ride forward under a crest and ease back in its trough,
    // with a small net drift. Their light moves over the fixed lake bed.
    vec2 ripplePosition = position + mix(0.008,0.034,breaker.strength)*sin(breaker.phase)*breaker.gradient
                        - 0.015*time*normalize(vec2(aspect,-1.0));
    float scale = mix(1.55, 1.0, landscape);

    // Ripples run every way at once, each bending the ones that ride on it.
    // They are small beside a koi and all equally curved, so they only just
    // focus the sun by the time it reaches the shelf: a fine, faint net.
    vec2 slope = vec2(0.0), p = ripplePosition * scale;
    float heading = 0.7, reach = 19.0;
    for (int i=0; i<8; ++i) {
      vec2 way = vec2(cos(heading), sin(heading));
      float lean = cos(dot(p,way)*reach + time*(0.34 + 0.115*sqrt(reach)) + float(i*i));
      slope += way * lean * 1.3/reach;
      p += vec2(-way.y,way.x) * lean * 0.60/reach + way * lean * 0.22/reach;
      heading += 2.39996;
      reach *= 1.17;
    }
    if (night > 0.0) {
      // Long, low wind ripples break up the reflected branches.
      vec2 q = ripplePosition * scale;
      float wind = dot(q, vec2(11.0, 126.0)) + 2.4*sin(8.0*q.x - time*0.36) - time*1.1;
      float capillary = dot(q, vec2(-16.0, 198.0)) + 1.9*sin(10.0*q.x + 3.8*q.y) - time*1.45;
      float breeze = 0.029 + 0.017*sin(6.0*q.x + 2.0*sin(4.0*q.y) - time*0.24);
      vec2 ripples = vec2(0.10, 1.0)*breeze*(cos(wind) + 0.29*cos(capillary));
      slope = mix(slope, 0.50*slope + ripples, night);
    }

    // A rounded trough and a steeper crest tilt the daylight and the
    // reflected night sky as each wave crosses the stationary bed.
    slope -= breaker.gradient * (0.027 + 0.093*breaker.strength)
           * (sin(breaker.phase) + mix(0.27,0.56,breaker.strength)*sin(2.0*breaker.phase));

    // A tap sets off a short train of outward-travelling gravity waves.
    // Work in physical coordinates so rings stay round on a wide screen.
    for (int i=0; i<${MAX_WAKES}; ++i) {
      if (i >= wakeCount) break;
      vec4 wake = wakes[i];
      vec2 offset = (position - wake.xy * vec2(aspect, 1.0)) * scale;
      float r = length(offset);
      float front = r - 0.215 * wake.z;
      float width = 0.026 + 0.020 * wake.z;
      float envelope = exp(-front*front/(width*width) - 1.45*wake.z);
      float ripple = 0.16 * wake.w * smoothstep(0.0, 0.08, wake.z) * envelope * sin(155.0*front);
      slope += offset / max(r, 0.001) * ripple;
    }
    // The two spare channels carry height and vertical velocity. Exchange
    // height with neighbours so the wake keeps moving after the fish turns.
    vec2 h = vec2(0.0);
    if (retention > 0.0) {
      h = texture2D(previousSurface, coord).zw;
      vec2 l = texture2D(previousSurface, coord - vec2(cell.x,0)).zw;
      vec2 r = texture2D(previousSurface, coord + vec2(cell.x,0)).zw;
      vec2 b = texture2D(previousSurface, coord - vec2(0,cell.y)).zw;
      vec2 t = texture2D(previousSurface, coord + vec2(0,cell.y)).zw;
      vec2 around = l+r+b+t - 4.0*h;
      float force = around.x;
      // The tail pushes down a small patch and lifts the surrounding rim.
      // Their integrals cancel, keeping the average water level steady.
      float radius = 0.024 / scale;
      float cells = radius / (cell.y * extent.y);
      float gain = 1.15 / max(4.0, cells*cells);
      for (int i=0; i<${MAX_KICKS}; ++i) {
        if (i >= kickCount) break;
        vec2 d = (position - kicks[i].xy * screen) / radius;
        float d2 = dot(d,d);
        force -= kicks[i].z * gain * (1.0-d2) * exp(-d2);
      }
      h.y += waveStep * force + ${wakeLimits.viscosity.toFixed(3)} * around.y;
      h.x += waveStep * h.y;
      h *= retention;
      vec2 wake = 0.5 * vec2(r.x-l.x,t.x-b.x);
      // Soften the steepest slopes when several koi feed together.
      slope += wake * inversesqrt(1.0 + 44.0*dot(wake,wake));
    }
    gl_FragColor = vec4(slope, h);
  }
`

// Follow a sheet of sunlight down through the surface to the bed. Where the
// ripples squeeze it the same light covers less ground and burns brighter.
const lightVertex = /* glsl */ `
  uniform sampler2D normals;
  uniform vec2 extent;
  uniform float depth, aspect;
  uniform vec3 light;
  varying vec2 sheet;
  ${waterBed}

  void main() {
    vec3 normal = normalize(vec3(-texture2D(normals, uv).xy, 1.0));
    vec3 ray = refract(-light, normal, 1.0/1.333);
    vec2 point = (uv - 0.5) * extent + 0.5 * vec2(aspect, 1.0);
    vec2 slope = ray.xy / -ray.z;
    vec2 bed = uv + slope * max(0.0, bedIntersection(point, slope, slope, depth, aspect)) / extent;
    sheet = uv;
    gl_Position = vec4(bed * 2.0 - 1.0, 0.0, 1.0);
  }
`
const lightFragment = /* glsl */ `
  varying vec2 sheet;
  uniform vec2 pixels;
  void main() {
    // Sunlight entering per pixel of bed: one for a flat surface.
    vec2 across = dFdx(sheet)*pixels, along = dFdy(sheet)*pixels;
    gl_FragColor = vec4(vec3(min(abs(across.x*along.y - across.y*along.x), 9.0)), 1.0);
  }
`

function target(type: THREE.TextureDataType, mipmaps = false) {
  return new THREE.WebGLRenderTarget(1, 1, {
    type, generateMipmaps: mipmaps, magFilter: THREE.LinearFilter,
    minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false,
  })
}

/** Half floats, so the slopes stay smooth and every phone can filter them. */
function bedTexture() {
  const { data, wide, tall } = bakeBed()
  const texture = new THREE.DataTexture(Uint16Array.from(data, THREE.DataUtils.toHalfFloat), wide, tall, THREE.RGBAFormat, THREE.HalfFloatType)
  texture.magFilter = texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

export function waterUniforms() {
  return {
    waveTime: { value: 0 },
    surfaceNormals: { value: null },
    bedLight: { value: null },
    graniteBed: { value: null },
    bedShape: { value: null },
    bedPlate: { value: new THREE.Vector4() },
    bedDetail: { value: 0 },
    pines: { value: null },
    pineDetail: { value: 0 },
    waterExtent: { value: new THREE.Vector2(1, 1) },
    bedTexel: { value: new THREE.Vector2() },
    wakeCount: { value: 0 },
    wakes: { value: Array.from({ length: MAX_WAKES }, () => new THREE.Vector4()) },
    leaper: { value: new THREE.Vector4() },
    leaperShadow: { value: new THREE.Vector4() },
    twinAt: { value: new THREE.Vector4() },
    twinMap: { value: new THREE.Vector4() },
  }
}

export class WaterSurface {
  private pinesLoadedAt = Infinity
  private pines = new THREE.TextureLoader().load(nightPinesUrl, () => {
    this.pinesLoadedAt = performance.now()
  })
  private bedLoadedAt = Infinity
  private granite = new THREE.TextureLoader().load(graniteUrl, () => {
    this.bedLoadedAt = performance.now()
  })
  private shape = bedTexture()
  private plate = new THREE.Vector4()
  private normals = target(THREE.HalfFloatType)
  private nextNormals = target(THREE.HalfFloatType)
  private hasHistory = false
  private light = target(THREE.HalfFloatType, true)
  private camera = new THREE.Camera()
  private scene = new THREE.Scene()
  private wakes: { x: number; y: number; strength: number; start: number }[] = []
  readonly start: number
  /** A koi in the air: its shadow on the water from nose to tail, in screen units,
   * then how wide and dark that is, how high the koi is, and how clearly it is mirrored. */
  readonly leaper = new THREE.Vector4()
  readonly leaperShadow = new THREE.Vector4()
  /** Its mirror image: the middle of the koi and of its twin, and how to turn a step
   * across the twin into a step across the koi (a 2x2 matrix, by columns). */
  readonly twinAt = new THREE.Vector4()
  readonly twinMap = new THREE.Vector4()
  private extent = new THREE.Vector2()
  private waveMaterial = new THREE.ShaderMaterial({
    vertexShader: flatVertex, fragmentShader: normalsFragment,
    uniforms: {
      extent: { value: this.extent }, aspect: { value: 1 }, time: { value: 0 }, night: { value: 0 },
      previousSurface: { value: null }, cell: { value: new THREE.Vector2() },
      waveStep: { value: 0 }, retention: { value: 0 },
      kickCount: { value: 0 },
      kicks: { value: Array.from({ length: MAX_KICKS }, () => new THREE.Vector3()) },
      wakeCount: { value: 0 },
      wakes: { value: Array.from({ length: MAX_WAKES }, () => new THREE.Vector4()) },
    },
    depthTest: false, depthWrite: false,
  })
  private lightMaterial = new THREE.ShaderMaterial({
    vertexShader: lightVertex, fragmentShader: lightFragment,
    uniforms: {
      extent: { value: this.extent }, normals: { value: this.normals.texture },
      bedShape: { value: this.shape }, bedPlate: { value: this.plate },
      aspect: { value: 1 }, depth: { value: 0 }, light: { value: new THREE.Vector3() }, pixels: { value: new THREE.Vector2() },
    },
    transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthTest: false, depthWrite: false,
  })
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.waveMaterial)
  private grid = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, RAYS_X, RAYS_Y), this.lightMaterial)

  constructor(start = performance.now()) {
    this.start = start
    this.quad.frustumCulled = this.grid.frustumCulled = false
    this.scene.add(this.quad, this.grid)
  }

  resize(width: number, height: number) {
    const aspect = width / height
    this.extent.set(aspect + 2*MARGIN, 1 + 2*MARGIN)
    this.waveMaterial.uniforms.aspect.value = aspect
    this.lightMaterial.uniforms.aspect.value = aspect
    const { u, v, wide, tall } = plate(aspect)
    this.plate.set(u, v, wide, tall)
    const ratio = this.extent.x / this.extent.y
    const h = Math.min(760, Math.ceil(height * 0.86), Math.round(1180 / ratio))
    this.light.setSize(Math.round(h * ratio), h)
    this.normals.setSize(Math.ceil(h * ratio * 0.56), Math.ceil(h * 0.56))
    this.nextNormals.setSize(this.normals.width, this.normals.height)
    this.waveMaterial.uniforms.cell.value.set(1 / this.normals.width, 1 / this.normals.height)
    this.hasHistory = false
    this.lightMaterial.uniforms.pixels.value.set(this.light.width, h)
  }

  kick(x: number, y: number, strength: number) {
    const waves = this.waveMaterial.uniforms
    if (waves.kickCount.value >= MAX_KICKS) return
    waves.kicks.value[waves.kickCount.value++].set(x, y, strength)
  }

  tap(x: number, y: number, strength = 1) {
    if (this.wakes.length === MAX_WAKES) this.wakes.shift()
    this.wakes.push({ x, y, strength, start: performance.now() })
  }

  render(
    renderer: THREE.WebGLRenderer, display: THREE.ShaderMaterial,
    dt: number, depth: number, sunDirection: THREE.Vector3, night: number,
  ) {
    const now = performance.now()
    while (this.wakes.length && now - this.wakes[0].start > WAKE_SECONDS * 1000) this.wakes.shift()
    const waves = this.waveMaterial.uniforms
    waves.night.value = night
    waves.previousSurface.value = this.normals.texture
    // Advance at 0.12 screen heights/sec, a little slower on a slow frame.
    waves.waveStep.value = Math.min(wakeLimits.step, dt * 0.12 * this.normals.height / this.extent.y)
    waves.retention.value = this.hasHistory && dt < 0.25 ? Math.exp(-1.2 * dt) : 0
    waves.time.value = (now - this.start) / 1000
    display.uniforms.waveTime.value = waves.time.value
    waves.wakeCount.value = this.wakes.length
    this.wakes.forEach((wake, i) => {
      waves.wakes.value[i].set(wake.x, wake.y, (now-wake.start)/1000, wake.strength)
    })
    this.quad.visible = true
    this.grid.visible = false
    renderer.setRenderTarget(this.nextNormals)
    renderer.render(this.scene, this.camera)
    waves.kickCount.value = 0
    this.hasHistory = true
    const previous = this.normals
    this.normals = this.nextNormals
    this.nextNormals = previous

    // The same pines lean over the water all day. Their reflection only
    // stands out once the sky behind them outshines the bed.
    display.uniforms.pines.value = this.pines
    display.uniforms.pineDetail.value = THREE.MathUtils.clamp((now - this.pinesLoadedAt) / 350, 0, 1)
    if (night < 1) {
      this.lightMaterial.uniforms.normals.value = this.normals.texture
      this.lightMaterial.uniforms.depth.value = depth
      this.lightMaterial.uniforms.light.value.copy(sunDirection)
      this.quad.visible = false
      this.grid.visible = true
      renderer.setRenderTarget(this.light)
      renderer.setClearColor(0, 0)
      renderer.clear(true, false, false)
      renderer.render(this.scene, this.camera)
    }

    display.uniforms.wakes.value = waves.wakes.value
    display.uniforms.wakeCount.value = this.wakes.length
    display.uniforms.leaper.value.copy(this.leaper)
    display.uniforms.leaperShadow.value.copy(this.leaperShadow)
    display.uniforms.twinAt.value.copy(this.twinAt)
    display.uniforms.twinMap.value.copy(this.twinMap)
    display.uniforms.surfaceNormals.value = this.normals.texture
    display.uniforms.graniteBed.value = this.granite
    display.uniforms.bedShape.value = this.shape
    display.uniforms.bedPlate.value = this.plate
    display.uniforms.bedDetail.value = THREE.MathUtils.clamp((now - this.bedLoadedAt) / 300, 0, 1)
    display.uniforms.bedLight.value = this.light.texture
    display.uniforms.waterExtent.value.copy(this.extent)
    display.uniforms.bedTexel.value.set(1 / this.light.width, 1 / this.light.height)
  }

  dispose() {
    this.pines.dispose()
    this.granite.dispose()
    this.shape.dispose()
    this.light.dispose()
    this.normals.dispose()
    this.nextNormals.dispose()
    this.quad.geometry.dispose()
    this.grid.geometry.dispose()
    this.lightMaterial.dispose()
    this.waveMaterial.dispose()
  }
}
