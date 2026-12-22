import { waterBed } from './waterBed'
import { lakeStones } from './lakeStones'
import { surfWaves, breakingFoam } from './surfWaves'

// Composite the school beneath the same refracted surface that lights the bed.
export const pondFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform mat4 clipToWorld;
  uniform sampler2D koi, koiDepth, surfaceNormals, bedLight, graniteBed, nightSky;
  uniform float waveTime, bedDetail, skyDetail;
  uniform float aspectRatio, darkMode, glint, floorDepth;
  uniform vec2 waterExtent, bedTexel;
  uniform vec3 glintColor, eye, keyLight;

  vec3 toLinear (vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
  vec3 toSRGB (vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
  ${waterBed}
  ${lakeStones}
  ${surfWaves}
  ${breakingFoam}

  // Only diffuse skylight reaches the bed at night. Keep the volume of the
  // stones in the shallows while distant sediment recedes into blue-black.
  vec3 nightBed(vec2 point, float column, float channel, StoneHit hit) {
    vec2 uv = bedCoord(point, aspectRatio);
    vec3 bed;
    if (dot(hit.normal,hit.normal) > 0.5) {
      float facingSky = max(0.0, dot(hit.normal, normalize(vec3(-0.48,0.49,0.80))));
      float grain = mix(0.55, textureLod(graniteBed,hit.grainUV,2.0).g, bedDetail);
      bed = mix(vec3(0.073,0.094,0.108), vec3(0.36,0.41,0.44), facingSky*(0.61+0.39*grain));
    } else {
      float silt = mix(0.5, textureLod(graniteBed, uv, 3.5).g, bedDetail);
      bed = mix(vec3(0.060,0.082,0.104), vec3(0.14,0.16,0.18), silt);
      bed *= mix(0.65,1.0,hit.shadeOnBed);
    }
    vec3 deep = mix(vec3(0.040,0.059,0.083), vec3(0.018,0.034,0.061), channel);
    return mix(toLinear(deep), toLinear(bed), exp(-0.48*column));
  }

  vec3 nightReflection(vec3 incident, vec3 normal) {
    // Project the reflected ray into an overhead sky photograph. The slight
    // slope of each ripple moves its reflection independently of the bottom.
    vec3 skyRay = reflect(incident, normalize(vec3(normal.xy*vec2(0.070,0.083), 1.0)));
    vec2 span = 1.16 * max(1.0, aspectRatio/1.5) * vec2(1.5,1.0);
    float portrait = 1.0 - smoothstep(0.48,1.25,aspectRatio);
    span.y *= 1.0 + 0.18*portrait;
    vec2 center = mix(vec2(0.474,0.5), vec2(0.36,0.405), portrait);
    vec2 uv = center + 2.0*skyRay.xy / (span*max(skyRay.z,0.35));
    vec3 openSky = mix(vec3(0.10,0.16,0.25), vec3(0.33,0.42,0.54), smoothstep(0.1,0.9,uv.x));
    vec3 sky = mix(openSky, texture2D(nightSky, uv, 0.65).rgb, skyDetail);
    return toLinear(sky);
  }

  vec3 submergedBed(vec2 point, vec2 asp, float z, float viewCosine, StoneHit hit) {
    vec2 uv = bedCoord(point, aspectRatio);
    float column = z / floorDepth;
    float channel = clamp((column - shelfLevel) / channelRelief, 0.0, 1.0);
    if (darkMode >= 1.0) return nightBed(point, column, channel, hit);

    // The bed loses fine detail and warm light through the deeper column.
    float mineral = dot(texture2D(graniteBed, uv, 0.2 + 0.7*channel).rgb, vec3(0.30, 0.58, 0.12));
    mineral = mix(0.64, mineral, bedDetail);
    vec3 stone = mix(vec3(0.44,0.45,0.42), vec3(0.99,0.975,0.90), smoothstep(0.26,0.79,mineral));
    vec3 scattered = mix(vec3(0.63,0.80,0.74), vec3(0.15,0.47,0.50), channel);

    float diffuse = hit.shadeOnBed;
    float sheen = 0.0;
    if (dot(hit.normal, hit.normal) > 0.5) {
      // Take the grain from the same granite, in coordinates fixed to each stone.
      float grain = textureLod(graniteBed, hit.grainUV, 1.5).g;
      grain = mix(0.58, grain, bedDetail);
      vec3 darkGrain = vec3(0.44,0.47,0.44);
      vec3 paleGrain = vec3(0.74,0.75,0.69);
      stone = mix(darkGrain, paleGrain, smoothstep(0.28,0.83,grain));
      vec3 sunDirection = normalize(vec3(-0.64,0.64,0.58));
      diffuse = 0.12 + 0.20*max(hit.normal.z, 0.0) + 1.15*max(0.0, dot(hit.normal, sunDirection));
      vec3 halfway = normalize(sunDirection + normalize(vec3(eye.xy*asp-point, eye.z+z)));
      sheen = 0.047 * pow(max(0.0, dot(hit.normal, halfway)), 10.0);
    }

    // Light focuses sharply over the shelf. Further down, the finite width
    // of the light source softens the bright lines and water scatters them.
    vec2 lightUV = 0.5 + (point - asp*0.5) / waterExtent;
    vec2 blur = bedTexel * mix(0.65, 2.3, channel);
    float irradiance = 2.0 * (
        texture2D(bedLight, lightUV + blur).r + texture2D(bedLight, lightUV - blur).r
      + texture2D(bedLight, lightUV + vec2(blur.x, -blur.y)).r
      + texture2D(bedLight, lightUV + vec2(-blur.x, blur.y)).r);
    float focused = 1.0 - exp(-0.92 * max(irradiance - 0.85, 0.0));
    vec2 edge = min(lightUV, 1.0 - lightUV);
    focused *= smoothstep(0.0, 0.065, min(edge.x, edge.y));
    // Broad areas of open sky break up the highlights along the ledge.
    float sun = smoothstep(-0.8, 0.8, sin(9.0*uv.y - 3.0*uv.x) + 0.55*sin(14.0*uv.x + 3.0*uv.y));
    focused *= mix(0.32, 1.0, sun) * mix(1.0, 0.48, channel);
    vec3 litBed = toLinear(stone) * diffuse * (0.78 + focused * 0.91) + sheen;
    vec3 transmission = exp(-vec3(0.56, 0.31, 0.26) * column / viewCosine);
    vec3 day = mix(toLinear(scattered), litBed, transmission);
    if (darkMode <= 0.0) return day;

    // Low sun catches the raised edges after the deeper water has cooled.
    // Shade the same stone at the same intersection throughout twilight.
    float dusk = 4.0 * darkMode * (1.0 - darkMode);
    float rim = max(0.0, dot(hit.normal, normalize(vec3(-0.74,0.64,0.22))));
    float lastLight = (0.28 * sun + 0.32 * focused) * diffuse * (1.0-channel);
    vec3 shade = day * vec3(0.28,0.80,1.08);
    vec3 amber = vec3(1.0,0.47,0.14) * (1.1 * rim * rim + lastLight);
    day = mix(day, shade + amber, dusk);
    float sunLeft = pow(1.0-darkMode, 1.95 + 0.5*channel - 0.45*rim);
    return mix(nightBed(point, column, channel, hit), day, sunLeft);
  }

  void main () {
    vec2 asp = vec2(aspectRatio, 1.0);
    float daylight = 1.0 - darkMode;
    vec2 surfaceUV = (vUv - 0.5) * asp / waterExtent + 0.5;
    vec4 surfaceSample = texture2D(surfaceNormals, surfaceUV);
    vec3 n = normalize(vec3(-surfaceSample.xy, 1.0));

    vec3 P = vec3(vUv * asp, 0.0);
    vec3 E = vec3(eye.xy * asp, eye.z);
    vec3 I = normalize(P - E);
    vec3 T = refract(I, normalize(vec3(n.xy * 0.35, 1.0)), 0.75);
    vec2 viewSlope = T.xy / max(-T.z, 1e-4);
    float bedDepth = bedIntersection(P.xy, viewSlope, floorDepth, aspectRatio);
    StoneHit hit = lakeStonesAt(P.xy, viewSlope, bedDepth);
    bedDepth = hit.depth;
    vec2 Q = P.xy + viewSlope * bedDepth;
    vec3 water = submergedBed(Q, asp, bedDepth, -T.z, hit);

    // Recover the actual height of the nearest scale or grain. Only the
    // submerged part is refracted. A narrow, rippling edge wets the snout.
    float depth = texture2D(koiDepth, vUv).r;
    vec4 world = clipToWorld * vec4(vec3(vUv, depth) * 2.0 - 1.0, 1.0);
    float height = world.y / world.w - 0.02 - 0.024 * n.y;
    float exposed = smoothstep(-0.02,0.014,height);
    if (daylight > 0.0) {
      // The shadow on the granite separates the fish from the bottom. It
      // spreads and loses contrast as the shelf falls away beneath the school.
      vec2 shadowUV = vUv + keyLight.xy*(0.065+0.15*bedDepth)/asp;
      vec2 spread = (0.003+0.014*bedDepth)/asp;
      float shade = 0.28*texture2D(koi,shadowUV).a
        + 0.18*(texture2D(koi,shadowUV+spread).a + texture2D(koi,shadowUV-spread).a
        + texture2D(koi,shadowUV+vec2(spread.x,-spread.y)).a + texture2D(koi,shadowUV-vec2(spread.x,-spread.y)).a);
      water *= 1.0-0.64*exp(-1.05*bedDepth)*shade*daylight;
    }
    vec4 fish = texture2D(koi, vUv + (1.0-exposed)*0.010*n.xy/asp);
    #ifdef TONE_MAPPING
      fish.rgb = toneMapping(fish.rgb / max(fish.a, 0.001)) * fish.a;
    #endif
    // Let the same moving light play across the scales and the shelf.
    // Sample along the light ray: the fish are much closer to the surface.
    vec3 transmission = mix(vec3(0.97,0.99,0.96), vec3(0.96,0.95,1.0), darkMode);
    if (daylight > 0.0) {
      vec2 ray = keyLight.xy * (0.7 * bedDepth) / waterExtent;
      float light = texture2D(bedLight, surfaceUV - ray).r * 8.0;
      transmission *= mix(1.0, 0.86 + 0.39 * smoothstep(0.75,2.7,light), daylight);
    }
    vec3 col = water * (1.0 - 0.97*fish.a) + 0.97*fish.rgb*transmission;

    vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
    float spec = pow(max(reflect(-L, n).z, 0.0), 90.0);
    col += daylight * glint * spec * toLinear(glintColor) * 0.28;

    float fresnel = 0.021 + 0.979*pow(1.0-max(0.0, dot(-I,n)), 5.0);
    Swell wave = incomingSwell(P.xy, aspectRatio, waveTime);
    vec3 bubbles = vec3(0.96,0.97,0.92);
    if (daylight > 0.0) {
      vec3 reflected = reflect(I, n);
      float strip = dot(reflected.xy, vec2(0.83,0.56));
      float window = exp(-8.0 * abs(strip+0.32));
      float crest = exp(-50.0 * abs(strip-0.10)) * smoothstep(0.015,0.11,length(n.xy));
      vec3 sky = mix(toLinear(vec3(0.84,0.89,0.86)), vec3(1.0,0.51,0.29), 4.0*daylight*darkMode);
      col = mix(col, sky + vec3(0.95*window + 2.0*crest), fresnel * daylight);
    }
    if (darkMode > 0.0) {
      // Expose for the sky above a dark lake. The koi stay below its reflection.
      // The portrait crop fills more of the frame with open sky. Hold its
      // exposure, and the sky behind the navigation, below the lettering.
      float landscape = smoothstep(0.5,1.3,aspectRatio);
      float exposure = mix(9.4, 16.0, landscape);
      exposure *= 1.0 - 0.65*smoothstep(0.69,0.98,vUv.y);
      float palette = landscape*(1.0-smoothstep(0.09,0.28,abs(vUv.y-0.64)));
      exposure *= 1.0 - mix(0.25,0.88,palette)*smoothstep(0.75,0.90,vUv.x);
      // At night a whitecap picks up diffuse skylight. Its brightest
      // tips share the exposure of the water behind the lettering.
      float openWater = 1.0-smoothstep(0.26,0.48,vUv.y);
      openWater *= mix(smoothstep(0.09,0.20,vUv.y),1.0,landscape);
      vec3 nightFoam = mix(vec3(0.22,0.26,0.32),vec3(0.35,0.42,0.49),openWater)*sqrt(exposure/16.0);
      nightFoam *= 1.0 - 0.18*(1.0-openWater)*smoothstep(0.58,0.75,wave.foamStrength);
      bubbles = mix(bubbles, nightFoam, darkMode);
      // Keep the full reflection on open water and let the markings show through it.
      col = mix(col, exposure * nightReflection(I,n), fresnel * darkMode * (1.0 - 0.66*fish.a));
    }
    // A lip of reflected sky follows each lifted patch of water. Its
    // brightness depends on the local slope, so the wake breaks into glints.
    float lip = smoothstep(0.014, 0.11, surfaceSample.z) * smoothstep(0.005,0.10,length(n.xy));
    col += lip * mix(vec3(0.27,0.31,0.30), vec3(0.028,0.047,0.071), darkMode);
    float foam = crestFoam(wave, waveTime, depthAt(bedCoord(P.xy,aspectRatio)));
    col = mix(col, toLinear(bubbles), foam*0.82);
    // Soft sky reflection over the upper bank keeps passing whitecaps
    // from breaking up the lettering. The open channel keeps its contrast.
    vec2 bank = (P.xy - vec2(min(0.30,0.4*aspectRatio),0.84)) * vec2(0.84,1.85);
    float skyFill = 1.0 - smoothstep(0.08,0.61,length(bank));
    float bankLight = daylight * (1.0 - smoothstep(0.4,0.62,darkMode));
    col = mix(col, vec3(0.79,0.91,0.85), 0.56*bankLight*skyFill*(1.0-0.64*fish.a));
    // A head above the film stays sharp even under a passing whitecap.
    vec3 clear = fish.rgb / max(fish.a,0.001);
    // A wet highlight curves around the crown as it rises. Derive the
    // normal from the visible surface, independent of the wave beneath it.
    vec3 point = world.xyz / world.w;
    vec3 crown = normalize(cross(dFdx(point), dFdy(point)));
    float shine = pow(max(0.0, dot(crown, normalize(vec3(-0.2,0.94,0.28)))), 74.0);
    float edge = 1.0 - smoothstep(0.0,0.016,abs(height));
    vec3 skyTint = mix(vec3(0.26,0.28,0.28), vec3(0.085,0.10,0.12), darkMode);
    col = mix(col, clear + shine * skyTint, exposed * fish.a);
    col += edge * fish.a * skyTint * (0.50 + 0.42 * n.x);
    gl_FragColor = vec4(toSRGB(col), 1.0);
  }
`
