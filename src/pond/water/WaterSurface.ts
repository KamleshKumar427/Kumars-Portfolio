import * as THREE from 'three'
import graniteUrl from '../../assets/granite-bed.webp'
import nightPinesUrl from '../../assets/night-pines.webp'
import { waterBed } from './waterBed'
import { surfWaves } from './surfWaves'

// Both maps cover a margin outside the screen. A ray through the edge of
// the surface can see a patch of the bed beyond the viewport.
const MARGIN = 0.74
const MAX_WAKES = 12
const WAKE_SECONDS = 2.25
const RAYS_X = 320
const RAYS_Y = 240
const SPOT_WIDTH = 3.8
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
  uniform sampler2D velocity, previousSurface;
  uniform vec2 velocityTexel;
  uniform float dt, retention;
  uniform float aspect, time;
  uniform bool night;
  uniform int wakeCount;
  uniform vec3 wakes[${MAX_WAKES}];
  ${surfWaves}

  void main() {
    vec2 screen = vec2(aspect, 1.0);
    vec2 position = (coord - 0.5) * extent + 0.5 * screen;
    vec2 uv = position / screen;
    // Follow the same velocity field as the dye. Convert grid texels/second
    // to hero heights/second so a sideways stroke works in portrait too.
    vec2 flow = texture2D(velocity, uv).xy * velocityTexel * screen;
    float outside = length((uv - clamp(uv, 0.0, 1.0)) * screen);
    flow *= (1.0 - smoothstep(0.0, 0.045, outside)) / sqrt(1.0 + dot(flow,flow) / 0.25);
    vec2 travel = dt * flow;
    // The portrait brush pushes a narrower, slower current. Give its ripple
    // displacement more weight so the wake is visible beside a fingertip.
    float landscape = smoothstep(0.45, 1.15, aspect);
    vec2 drift = mix(2.1, 0.85, landscape) * travel;
    if (retention > 0.0) {
      // Backtrace last frame's displacement. The wake turns with the current
      // and gradually relaxes as the brush slows or reverses.
      drift += retention * texture2D(previousSurface, coord - travel / extent).zw;
    }
    Swell breaker = incomingSwell(position - drift, aspect, time);
    // The ripples ride forward under a crest and ease back in its trough,
    // with a small net drift. Their light moves over the fixed lake bed.
    vec2 ripplePosition = position - drift + mix(0.008,0.034,breaker.strength)*sin(breaker.phase)*breaker.gradient
                        - 0.015*time*normalize(vec2(aspect,-1.0));
    float scale = mix(1.55, 1.0, landscape);
    mat2 direction = mat2(0.866, 0.5, -0.5, 0.866);
    vec2 p = direction * ripplePosition * scale * 2.45;

    // Gradients of crossing travelling waves. Long swells bend the shorter
    // waves, giving the refracted light a continuously changing footprint.
    vec2 longWave = vec2(4.2, -3.6);
    float swell = dot(p, longWave) + time*0.19;
    float crossSwell = dot(p, vec2(7.1, 5.8)) - time*0.26;
    vec2 slope = vec2(0.078, 0.045) * cos(dot(p, vec2(8.1, 4.7)) - time*0.49)
               + vec2(-0.055, 0.092) * cos(dot(p, vec2(-7.4, 12.3)) + time*0.61);
    vec2 a = vec2(25.5, 9.5), b = vec2(-18.4, 29.6), c = vec2(37.0, -42.0);
    slope += 0.0051 * (a + 2.1*longWave*cos(swell) + 1.3*vec2(7.1,5.8)*cos(crossSwell))
           * cos(dot(p,a) + 2.1*sin(swell) + 1.3*sin(crossSwell) - time*0.85);
    float side = 8.7*p.x + 0.34*time;
    slope += 0.0039 * (b + vec2(14.8*cos(side),0.0))
           * cos(dot(p,b) + 1.7*sin(side) + time*0.94);
    slope += 0.0011 * (c + 1.9*longWave*cos(swell))
           * cos(dot(p,c) + 1.9*sin(swell) + time*1.03);
    slope = slope * direction * 0.36 + 0.85 * drift;
    if (night) {
      // Long, low wind ripples break up the reflected branches. They travel
      // with the brush through the same displacement field as the day waves.
      vec2 q = ripplePosition * scale;
      float wind = dot(q, vec2(11.0, 126.0)) + 2.4*sin(8.0*q.x - time*0.36) - time*1.1;
      float capillary = dot(q, vec2(-16.0, 198.0)) + 1.9*sin(10.0*q.x + 3.8*q.y) - time*1.45;
      float breeze = 0.029 + 0.017*sin(6.0*q.x + 2.0*sin(4.0*q.y) - time*0.24);
      slope = 0.44*slope + vec2(0.10, 1.0)*breeze*(cos(wind) + 0.29*cos(capillary));
    }

    // A rounded trough and a steeper crest tilt the daylight and the
    // reflected night sky as each wave crosses the stationary bed.
    slope -= breaker.gradient * (0.027 + 0.093*breaker.strength)
           * (sin(breaker.phase) + mix(0.27,0.56,breaker.strength)*sin(2.0*breaker.phase));

    // A tap sets off a short train of outward-travelling gravity waves.
    // Work in physical coordinates so rings stay round on a wide screen.
    for (int i=0; i<${MAX_WAKES}; ++i) {
      if (i >= wakeCount) break;
      vec3 wake = wakes[i];
      vec2 offset = (position - wake.xy * vec2(aspect, 1.0)) * scale;
      float r = length(offset);
      float front = r - 0.215 * wake.z;
      float width = 0.026 + 0.020 * wake.z;
      float envelope = exp(-front*front/(width*width) - 1.45*wake.z);
      float ripple = 0.16 * smoothstep(0.0, 0.08, wake.z) * envelope * sin(155.0*front);
      slope += offset / max(r, 0.001) * ripple;
    }
    gl_FragColor = vec4(slope, drift);
  }
`

const lightVertex = /* glsl */ `
  uniform sampler2D normals;
  uniform vec2 extent;
  uniform float depth, aspect;
  uniform vec3 light;
  uniform float spotSize;
  ${waterBed}

  void main() {
    vec3 normal = normalize(vec3(-texture2D(normals, uv).xy, 1.0));
    vec3 ray = refract(-light, normal, 1.0/1.333);
    vec2 point = (uv - 0.5) * extent + 0.5 * vec2(aspect, 1.0);
    vec2 slope = ray.xy / -ray.z;
    vec2 bed = uv + slope * bedIntersection(point, slope, depth, aspect) / extent;
    gl_Position = vec4(bed * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = spotSize;
  }
`
const lightFragment = /* glsl */ `
  void main() {
    // Give each ray a soft footprint representing the angular width of the
    // light. Where the ripples focus several rays their energy adds.
    vec2 r = 2.0*gl_PointCoord - 1.0;
    float weight = max(1.0-dot(r,r), 0.0);
    // Integral of (1-r²)² over a unit disc is pi/3. Eight units of
    // irradiance fit in the byte target, one unit for a flat water surface.
    float energy = weight*weight * ${(12 / (Math.PI * 8 * SPOT_WIDTH ** 2)).toFixed(7)};
    gl_FragColor = vec4(vec3(energy), 1.0);
  }
`

function target(type: THREE.TextureDataType) {
  return new THREE.WebGLRenderTarget(1, 1, {
    type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false,
  })
}

export function waterUniforms() {
  return {
    waveTime: { value: 0 },
    surfaceNormals: { value: null },
    bedLight: { value: null },
    graniteBed: { value: null },
    bedDetail: { value: 0 },
    nightSky: { value: null },
    skyDetail: { value: 0 },
    waterExtent: { value: new THREE.Vector2(1, 1) },
    bedTexel: { value: new THREE.Vector2() },
  }
}

export class WaterSurface {
  private nightSky: THREE.Texture | null = null
  private skyLoadedAt = Infinity
  private bedLoadedAt = Infinity
  private granite = new THREE.TextureLoader().load(graniteUrl, () => {
    this.bedLoadedAt = performance.now()
  })
  private normals = target(THREE.HalfFloatType)
  private nextNormals = target(THREE.HalfFloatType)
  private lastFrame = 0
  private light = target(THREE.UnsignedByteType)
  private camera = new THREE.Camera()
  private scene = new THREE.Scene()
  private wakes: { x: number; y: number; start: number }[] = []
  readonly start: number
  private extent = new THREE.Vector2()
  private waveMaterial = new THREE.ShaderMaterial({
    vertexShader: flatVertex, fragmentShader: normalsFragment,
    uniforms: {
      extent: { value: this.extent }, aspect: { value: 1 }, time: { value: 0 }, night: { value: false },
      velocity: { value: null }, previousSurface: { value: null },
      velocityTexel: { value: new THREE.Vector2() }, dt: { value: 0 }, retention: { value: 0 },
      wakeCount: { value: 0 },
      wakes: { value: Array.from({ length: MAX_WAKES }, () => new THREE.Vector3()) },
    },
    depthTest: false, depthWrite: false,
  })
  private lightMaterial = new THREE.ShaderMaterial({
    vertexShader: lightVertex, fragmentShader: lightFragment,
    uniforms: {
      extent: { value: this.extent }, normals: { value: this.normals.texture },
      aspect: { value: 1 }, depth: { value: 0 }, light: { value: new THREE.Vector3() }, spotSize: { value: 1 },
    },
    transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
  })
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.waveMaterial)
  private grid = new THREE.Points(new THREE.PlaneGeometry(2, 2, RAYS_X, RAYS_Y).setIndex(null), this.lightMaterial)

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
    const ratio = this.extent.x / this.extent.y
    const h = Math.min(600, Math.ceil(height * 0.72), Math.round(960 / ratio))
    this.light.setSize(Math.round(h * ratio), h)
    this.normals.setSize(Math.ceil(h * ratio / 2), Math.ceil(h / 2))
    this.nextNormals.setSize(this.normals.width, this.normals.height)
    this.lastFrame = 0
    this.lightMaterial.uniforms.spotSize.value = SPOT_WIDTH * Math.sqrt(this.light.width*h / (RAYS_X*RAYS_Y))
  }

  tap(x: number, y: number) {
    if (this.wakes.length === MAX_WAKES) this.wakes.shift()
    this.wakes.push({ x, y, start: performance.now() })
  }

  render(
    renderer: THREE.WebGLRenderer, display: THREE.ShaderMaterial, velocity: THREE.WebGLRenderTarget | null,
    dt: number, depth: number, keyLight: THREE.Vector3,
  ) {
    const now = performance.now()
    const night = display.uniforms.darkMode.value > 0.5
    while (this.wakes.length && now - this.wakes[0].start > WAKE_SECONDS * 1000) this.wakes.shift()
    const waves = this.waveMaterial.uniforms
    waves.night.value = night
    waves.velocity.value = velocity?.texture ?? null
    waves.velocityTexel.value.set(velocity ? 1 / velocity.width : 0, velocity ? 1 / velocity.height : 0)
    waves.previousSurface.value = this.normals.texture
    waves.dt.value = dt
    waves.retention.value = velocity && this.lastFrame ? Math.exp(-3.2 * (now - this.lastFrame) / 1000) : 0
    this.lastFrame = now
    waves.time.value = (now - this.start) / 1000
    display.uniforms.waveTime.value = waves.time.value
    waves.wakeCount.value = this.wakes.length
    this.wakes.forEach((wake, i) => {
      waves.wakes.value[i].set(wake.x, wake.y, (now-wake.start)/1000)
    })
    this.quad.visible = true
    this.grid.visible = false
    renderer.setRenderTarget(this.nextNormals)
    renderer.render(this.scene, this.camera)
    const previous = this.normals
    this.normals = this.nextNormals
    this.nextNormals = previous

    if (night) {
      if (!this.nightSky) {
        this.nightSky = new THREE.TextureLoader().load(nightPinesUrl, () => {
          this.skyLoadedAt = performance.now()
        })
      }
      display.uniforms.nightSky.value = this.nightSky
      display.uniforms.skyDetail.value = THREE.MathUtils.clamp((now - this.skyLoadedAt) / 350, 0, 1)
    } else {
      this.lightMaterial.uniforms.normals.value = this.normals.texture
      this.lightMaterial.uniforms.depth.value = depth
      this.lightMaterial.uniforms.light.value.copy(keyLight)
      this.quad.visible = false
      this.grid.visible = true
      renderer.setRenderTarget(this.light)
      renderer.setClearColor(0, 0)
      renderer.clear(true, false, false)
      renderer.render(this.scene, this.camera)
    }

    display.uniforms.surfaceNormals.value = this.normals.texture
    display.uniforms.graniteBed.value = this.granite
    display.uniforms.bedDetail.value = THREE.MathUtils.clamp((now - this.bedLoadedAt) / 300, 0, 1)
    display.uniforms.bedLight.value = this.light.texture
    display.uniforms.waterExtent.value.copy(this.extent)
    display.uniforms.bedTexel.value.set(1 / this.light.width, 1 / this.light.height)
  }

  dispose() {
    this.nightSky?.dispose()
    this.granite.dispose()
    this.light.dispose()
    this.normals.dispose()
    this.nextNormals.dispose()
    this.quad.geometry.dispose()
    this.grid.geometry.dispose()
    this.lightMaterial.dispose()
    this.waveMaterial.dispose()
  }
}
