import { waterBed } from './waterBed'
import { lakeStones } from './lakeStones'
import { surfWaves, breakingFoam } from './surfWaves'

export const FIREFLIES = 9

// Composite the school beneath the same refracted surface that lights the bed.
// Every colour of light comes from daylight.ts; this only decides where it goes.
export const pondFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform mat4 clipToWorld;
  uniform sampler2D koi, koiDepth, surfaceNormals, bedLight, graniteBed, pines;
  uniform float waveTime, bedDetail, pineDetail;
  uniform float aspectRatio, floorDepth;
  uniform vec2 waterExtent, bedTexel;
  uniform vec3 eye, sunDirection;
  uniform vec3 sun, sky, zenith, glow, shallow, deep, foam;
  uniform float mirror, mist, night, reach;
  uniform vec4 fireflies[${FIREFLIES}]; // position, height above the water, brightness

  vec3 toLinear (vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
  vec3 toSRGB (vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
  ${waterBed}
  ${lakeStones}
  ${surfWaves}
  ${breakingFoam}

  /** Where the nearest fish or grain at this pixel is in the scene. */
  vec3 koiAt(vec2 uv) {
    vec4 world = clipToWorld * vec4(vec3(uv, texture2D(koiDepth, uv).r) * 2.0 - 1.0, 1.0);
    return world.xyz / world.w;
  }

  // Soften with a coarser copy of the light first. Spreading taps over the
  // sharp one would stamp four ghosts of every bright line.
  float focusedSun(vec2 surfacePoint, float level) {
    vec2 blur = bedTexel * 0.8*exp2(level);
    vec2 at = 0.5 + (surfacePoint - 0.5*vec2(aspectRatio,1.0)) / waterExtent;
    float light = 0.25 * (
        textureLod(bedLight, at + blur, level).r + textureLod(bedLight, at - blur, level).r
      + textureLod(bedLight, at + vec2(blur.x,-blur.y), level).r + textureLod(bedLight, at + vec2(-blur.x,blur.y), level).r);
    vec2 edge = min(at, 1.0 - at);
    return mix(1.0, light, smoothstep(0.0, 0.10, min(edge.x, edge.y)));
  }

  // Skylight fills in between the bright lines, so the net stays quiet and
  // never outshines the koi. One for flat water, at most half as much again.
  float dapple(float light, float strength) {
    return mix(1.0, 1.5*(1.0-exp(-1.1*light)), strength);
  }

  // How much of the sun gets past the trees at this point. As it sinks their
  // shadows draw out away from it, first the crowns and then the trunks, until
  // only slivers of light are left. High sun: one everywhere.
  float throughTrees(vec2 point) {
    if (reach >= 1.0) return 1.0;
    vec2 toSun = normalize(sunDirection.xy), p = point - vec2(0.5*aspectRatio, 0.5);
    float along = dot(p, toSun), across = dot(p, vec2(-toSun.y, toSun.x)), low = 1.0 - reach;
    across += 0.004*sin(waveTime*0.6 + 5.0*along); // a little wind
    float draw = mix(2.6, 0.8, low);
    vec2 g = vec2(along*draw, across*3.4) + 11.0;
    float trees = 0.52*foamNoise(g) + 0.30*foamNoise(g*2.3 + 4.0) + 0.18*foamNoise(g*vec2(3.9,5.6));
    trees = mix(trees, foamNoise(vec2(along*0.5, across*8.5) + 23.0), 0.38*low);
    float cover = trees + 0.16*along;
    return smoothstep(-0.075, 0.075, mix(0.17, 0.92, reach) - cover);
  }

  // Water drinks the red out of the light first and gives back its own colour.
  vec3 throughWater(vec3 colour, float path, float veil) {
    return mix(colour * exp(-vec3(0.78,0.15,0.13)*path), mix(shallow, deep, smoothstep(0.0,1.5,path)), veil);
  }

  vec3 submergedBed(vec2 point, vec2 asp, float z, float viewCosine, float shade, float lee, float gap, StoneHit hit) {
    vec2 uv = bedCoord(point, aspectRatio);
    float column = z / floorDepth;
    float channel = clamp((column - shelfLevel) / channelRelief, 0.0, 1.0);

    vec3 ground = toLinear(texture2D(graniteBed, uv, 0.8 + 0.9*channel).rgb);
    ground = mix(vec3(0.34,0.32,0.28), ground, bedDetail);
    ground *= vec3(1.10,1.0,0.86) * mix(0.44, 0.78, smoothstep(0.10, 0.56, dot(ground, vec3(0.30,0.58,0.12))));
    float facing = 1.0, open = 1.0;
    if (dot(hit.normal, hit.normal) > 0.5) {
      // Take the grain from the same granite, in coordinates fixed to each stone.
      float grain = mix(0.58, textureLod(graniteBed, hit.grainUV, 1.2).g, bedDetail);
      ground = mix(vec3(0.075,0.080,0.076), vec3(0.30,0.29,0.26), smoothstep(0.28,0.83,grain));
      facing = 1.35 * max(0.0, dot(hit.normal, normalize(vec3(sunDirection.xy*0.9, sunDirection.z))));
      open = 0.42 + 0.58*hit.normal.z;
    }

    // The net shows over the shelf. Further down, the finite width of the sun
    // and the water itself blur it away. Passing cloud breaks up the rest.
    float clear = smoothstep(-0.9, 0.9, sin(9.0*uv.y - 3.0*uv.x) + 0.55*sin(14.0*uv.x + 3.0*uv.y));
    float light = dapple(focusedSun(point, mix(0.4, 2.2, channel)),
      0.62 * mix(0.40,1.0,clear) * (1.0-0.88*channel) * (1.0-lee));
    // A low sun comes in at a slant and has more water to cross.
    gap *= exp(-1.1*(1.0-reach)*max(0.0, column-1.18));
    vec3 lit = ground * (sun * gap * facing * light * (1.0-shade) * hit.shadeOnBed
                       + sky * open * mix(0.6,1.0,hit.shadeOnBed) * (1.0-0.45*shade));
    float path = max(0.0, column - 1.18) * (0.5 + 0.5/viewCosine);
    return throughWater(lit, path, 1.0 - exp(-0.62*path));
  }

  // The sky overhead and the pines leaning over the bank, as a mirror sees them.
  vec3 skyAbove(vec3 incident, vec3 normal) {
    vec3 ray = reflect(incident, normalize(vec3(normal.xy*vec2(0.070,0.083), 1.0)));
    vec2 span = 1.16 * max(1.0, aspectRatio/1.5) * vec2(1.5,1.0);
    float portrait = 1.0 - smoothstep(0.48,1.25,aspectRatio);
    span.y *= 1.0 + 0.18*portrait;
    vec2 center = mix(vec2(0.474,0.5), vec2(0.36,0.405), portrait);
    vec2 uv = center + 2.0*ray.xy / (span*max(ray.z,0.35));
    vec3 photo = mix(vec3(0.16,0.24,0.38), texture2D(pines, uv, 0.65).rgb, pineDetail);
    vec3 tones = toLinear(photo);
    // The photograph was taken after dark. Keep its clouds and silhouettes,
    // and let the hour colour the sky behind them.
    float cloud = smoothstep(0.10, 0.50, photo.b);
    float needles = 1.0 - smoothstep(0.11, 0.24, photo.b);
    float towardSun = 0.5 + 0.5*dot(ray.xy, sunDirection.xy) / max(0.001, length(sunDirection.xy)*0.42);
    vec3 heavens = mix(zenith, glow, clamp(1.25*towardSun + 0.22*cloud - 0.42, 0.0, 1.0));
    heavens *= (0.50 + 0.72*cloud) * (1.0 - 0.94*needles);
    return mix(heavens, tones, night*night);
  }

  void main () {
    vec2 asp = vec2(aspectRatio, 1.0);
    vec4 surfaceSample = texture2D(surfaceNormals, (vUv - 0.5) * asp / waterExtent + 0.5);
    vec3 n = normalize(vec3(-surfaceSample.xy, 1.0));

    vec3 P = vec3(vUv * asp, 0.0);
    vec3 E = vec3(eye.xy * asp, eye.z);
    vec3 I = normalize(P - E);
    vec3 T = refract(I, normalize(vec3(n.xy * 0.30, 1.0)), 0.75);
    vec2 viewSlope = T.xy / max(-T.z, 1e-4);
    float bedDepth = bedIntersection(P.xy, viewSlope, floorDepth, aspectRatio);
    StoneHit hit = lakeStonesAt(P.xy, viewSlope, bedDepth);
    bedDepth = hit.depth;
    vec2 Q = P.xy + viewSlope * bedDepth;

    // The opening text sits over the deep end, in calmer water.
    vec2 fromText = (P.xy - vec2(min(0.36,0.42*aspectRatio),0.80)) * vec2(0.80,1.65);
    float lee = 1.0 - smoothstep(0.22,0.78,length(fromText));

    // The school blocks the sun, not the sky. Its shadow lies further from
    // each fish, and softer, as the shelf falls away below.
    float shade = 0.0;
    float sunny = max(sun.r, max(sun.g, sun.b));
    vec2 raySlope = -refract(-sunDirection, vec3(0.0,0.0,1.0), 0.75).xy;
    if (sunny > 0.01) {
      vec2 shadowUV = vUv + raySlope * (0.86*bedDepth - 0.05) / asp;
      vec2 spread = (0.0025 + 0.0085*bedDepth) / asp;
      shade = 0.28*texture2D(koi,shadowUV).a
        + 0.18*(texture2D(koi,shadowUV+spread).a + texture2D(koi,shadowUV-spread).a
        + texture2D(koi,shadowUV+vec2(spread.x,-spread.y)).a + texture2D(koi,shadowUV-vec2(spread.x,-spread.y)).a);
      shade *= 0.62;
    }
    // Light on the bed came in where its ray crossed the surface, and the
    // ripples there shake the edge of every shadow.
    float sunOnBed = sunny > 0.0 ? throughTrees(Q + raySlope*bedDepth + 0.05*n.xy) : 1.0;
    float sunHere = sunny > 0.0 ? throughTrees(P.xy) : 1.0;
    vec3 direct = sun * sunHere;
    float shaded = (1.0-sunHere) * min(1.0, 1.4*sunny);
    vec3 col = submergedBed(Q, asp, bedDepth, -T.z, shade, lee, sunOnBed, hit) * (1.0 - 0.30*lee*(1.0-night));

    // Recover the actual height of the nearest scale or grain. Only the
    // submerged part is refracted. A narrow, rippling edge wets the snout.
    float height = koiAt(vUv).y - 0.02 - 0.024 * n.y;
    float exposed = smoothstep(-0.034,0.018,height);
    vec2 bent = vUv + (1.0-exposed) * (0.007 + 0.020*clamp(-height,0.0,1.6)) * n.xy/asp;
    // The bent ray may meet a different fish, so ask again how deep it is.
    float sunk = clamp(0.02 - koiAt(bent).y, 0.0, 1.8);
    vec4 fish = texture2D(koi, bent);
    #ifdef TONE_MAPPING
      fish.rgb = toneMapping(fish.rgb / max(fish.a, 0.001)) * fish.a;
    #endif
    vec3 skin = fish.rgb / max(fish.a, 0.001);
    if (fish.a > 0.0) {
      // The same moving net of light slides over the scales and the shelf.
      // Sample along the ray: the fish are much closer to the surface.
      vec3 swum = skin;
      float light = dapple(focusedSun(P.xy - raySlope*0.55*bedDepth, 1.0), 0.34);
      swum *= mix(1.0, 1.08*light, min(1.0, sunny));
      // They take on the hour's colour too, warmest at sunset.
      vec3 hue = 0.62*direct + 1.3*sky;
      swum *= mix(vec3(1.0), hue/max(hue.r,max(hue.g,hue.b)), 0.62*(1.0-night)) * (1.0-0.42*shaded);
      swum = throughWater(swum, 0.22*sunk, 1.0-exp(-0.10*sunk)) * (1.0-0.45*lee);
      col = mix(col, swum, 0.98*fish.a);
    }

    float fresnel = 0.021 + 0.979*pow(1.0-max(0.0, dot(-I,n)), 5.0);
    float reflectivity = min(0.86, fresnel * mirror * (1.0-0.34*lee));
    col = mix(col, skyAbove(I,n) * (1.0 + 0.55*night), reflectivity * (1.0 - 0.66*fish.a));

    // Single facets catch the sun and lose it again. Around the sun's own
    // reflection they gather into a path of sparks, widest when it is low.
    float low = smoothstep(0.57, 0.70, length(sunDirection.xy));
    if (low > 0.0) {
      vec2 fromGlitter = P.xy - (0.5*asp + sunDirection.xy*vec2(0.86,0.30)*asp);
      vec2 grid = P.xy*vec2(74.0,96.0) + n.xy*7.0;
      vec2 cell = floor(grid);
      vec2 seat = vec2(foamHash(cell), foamHash(cell+37.0));
      vec2 off = (fract(grid) - 0.25 - 0.5*seat) * vec2(1.0,1.5);
      float turn = pow(max(0.0, sin(waveTime*(1.1+2.4*seat.x) + 40.0*seat.y)), 22.0);
      float tilt = smoothstep(-0.02,0.10,dot(n.xy, normalize(sunDirection.xy)));
      float spark = exp(-36.0*dot(off,off)) * turn * tilt * step(0.45,seat.y);
      col += direct * spark * low*(1.0-lee) * 3.4*exp(-3.2*dot(fromGlitter,fromGlitter)) * (1.0-0.7*fish.a);
    }

    // A lip of reflected sky follows each lifted patch of water. Its
    // brightness depends on the local slope, so the wake breaks into glints.
    float lip = smoothstep(0.014, 0.11, surfaceSample.z) * smoothstep(0.005,0.10,length(n.xy));
    col += lip * (0.34*sky + 0.10*direct + 0.05*glow*night);

    // Foam thins out over a back that parts it, so no koi is lost in a wave.
    Swell wave = incomingSwell(P.xy, aspectRatio, waveTime);
    float froth = crestFoam(wave, waveTime, depthAt(bedCoord(P.xy,aspectRatio)));
    froth = smoothstep(0.06,0.80,froth);
    froth *= (1.0-0.95*lee) * (1.0 - 0.80*fish.a*smoothstep(1.1,0.1,sunk));
    col = mix(col, foam * mix(vec3(1.0), vec3(0.42,0.52,0.62), shaded), froth*0.80);

    if (night > 0.6) {
      // Fireflies: a spark in the air, a second one broken up by the ripples
      // below, and a little light on any koi that passes under.
      vec3 ember = vec3(0.78,0.92,0.24) * smoothstep(0.6,1.0,night);
      for (int i=0; i<${FIREFLIES}; ++i) {
        vec4 fly = fireflies[i];
        if (fly.w < 0.01) continue;
        vec2 out2 = fly.xy - E.xy;
        vec2 above = P.xy - (E.xy + out2 * E.z/(E.z-fly.z));
        vec2 below = P.xy + 2.2*fly.z*n.xy - (E.xy + out2 * E.z/(E.z+fly.z));
        float a = dot(above,above), b = dot(below,below);
        float core = 0.0000075/(a+0.0000045) + 0.00010/(a+0.0011);
        float twin = 0.0000050/(b+0.0000100) + 0.00005/(b+0.0010);
        col += ember * fly.w * (core + twin*(1.0-fish.a));
        col += skin*fish.a * ember * fly.w * 0.010/(b+0.012);
      }
    }

    // A head above the film stays sharp even under a passing whitecap.
    // A wet highlight curves around the crown as it rises. Derive the
    // normal from the visible surface, independent of the wave beneath it.
    // Neighbours a few texels apart keep it round instead of faceted.
    if (exposed * fish.a > 0.0) {
      vec2 apart = 3.0 / vec2(textureSize(koiDepth, 0));
      vec3 crown = normalize(cross(
        koiAt(vUv+vec2(apart.x,0.0)) - koiAt(vUv-vec2(apart.x,0.0)),
        koiAt(vUv+vec2(0.0,apart.y)) - koiAt(vUv-vec2(0.0,apart.y))));
      float shine = pow(max(0.0, dot(crown, normalize(vec3(sunDirection.x*0.5,0.94,0.28)))), 60.0);
      vec3 wet = 0.42*sky + 0.22*direct;
      col = mix(col, skin*(1.0-0.42*shaded) + 0.8*shine*wet, exposed * fish.a);
      // The film catches the light only where a ripple leans into it.
      float edge = 1.0 - smoothstep(0.0,0.014,abs(height));
      col += edge * fish.a * wet * (0.06 + 1.5*max(0.0, dot(n.xy, vec2(0.8,0.6))));
    }

    if (mist > 0.0) {
      // Cold air over warm water. It pools away from the rocks and burns off.
      // Turn every octave so the grid of the noise never lines up.
      const mat2 turned = mat2(0.80,0.60,-0.60,0.80);
      vec2 air = turned*(P.xy*vec2(1.3,1.9)) + vec2(-0.045,0.016)*waveTime;
      float bank = 0.0, weight = 0.5;
      for (int i=0; i<4; ++i) {
        bank += weight*foamNoise(air + 0.55*bank);
        air = turned*air*2.05 + vec2(0.031*waveTime, 7.3);
        weight *= 0.52;
      }
      // Sunbeams between the trees show up in it.
      col = mix(col, 0.86*glow + 0.22*zenith + 0.55*(1.0-reach)*direct, mist * 0.66*smoothstep(0.34,0.80,bank) * (1.0-0.88*lee));
    }

    // Roll off the brightest light, and break up banding in the dark water.
    vec3 over = max(col-0.76, 0.0);
    col = min(col, 0.76) + 0.24*(1.0-exp(-over/0.24));
    vec3 seen = toSRGB(col);
    // Clear air by day: a little more contrast than the soft light after dark.
    seen = mix(seen, seen*seen*(3.0-2.0*seen), 0.42*(1.0-night)*(1.0-mist));
    gl_FragColor = vec4(seen + (foamHash(gl_FragCoord.xy)-0.5)/255.0, 1.0);
  }
`
