import { shoreSet } from '../shoreSet'

const [bow, curl, set] = shoreSet.bends

// Positions and distances are in hero heights, with positive y pointing up.
// Both the surface normal and its whitecap follow this same travelling crest.
export const surfWaves = /* glsl */ `
  struct Swell {
    vec2 gradient;
    vec2 coords;
    float phase;
    float strength;
    float foamStrength;
    float behindCrest;
    float trailLimit;
    bool largeBreaker;
  };
  const float tau = 6.2831853;
  const float meanSpacing = ${shoreSet.spacing};
  // Stretch the distance between crests along with their speed. Each set
  // then takes the same time to pass, while individual crests cross faster.
  const float travelScale = ${shoreSet.stretch};
  const float waveSpeed = ${shoreSet.speed}*travelScale;

  // Each crest keeps its position in the set and its energy for the whole
  // journey. Use the low and high halves of a PCG hash for spacing and energy.
  vec2 crestProfile(float slot) {
    uint bits = uint(int(slot))*747796405u + 2891336453u;
    bits = ((bits >> ((bits >> 28u) + 4u)) ^ bits)*277803737u;
    bits ^= bits >> 22u;
    vec2 variation = vec2(bits & 65535u, bits >> 16u)/65535.0;
    float center = (slot + mix(0.13,0.87,variation.x))*meanSpacing;
    float group = 0.5 + 0.5*cos(1.31*slot + 0.62*sin(0.73*slot) + 0.65);
    return vec2(center, 0.07 + 0.48*variation.y + 0.46*group);
  }

  Swell incomingSwell(vec2 position, float aspect, float time) {
    vec2 forward = normalize(vec2(aspect, -1.0));
    vec2 side = vec2(-forward.y, forward.x);
    // Frame the incoming set around the middle of the water on a phone too.
    vec2 center = 0.5*vec2(aspect,1.0);
    float travel = dot(position-center, forward) - waveSpeed*time;
    float along = travel/travelScale - ${shoreSet.origin};
    float across = dot(position, side);
    // Neighbouring parts of a crest arrive at slightly different times.
    // A crosswind slowly changes the shorter bends along its front.
    vec2 coords = vec2(along,across);
    const vec2 bowDir = vec2(${bow[0]},${bow[1]}), curlDir = vec2(${curl[0]},${curl[1]}), setDir = vec2(${set[0]},${set[1]});
    vec3 bends = vec3(dot(coords,bowDir), dot(coords,curlDir) + ${shoreSet.crosswind}*time, dot(coords,setDir));
    const vec3 widths = vec3(${bow[2]},${curl[2]},${set[2]});
    vec3 bendSlopes = widths*cos(bends);
    vec2 gradient = vec2(1.0,0.0) + bendSlopes.x*bowDir + bendSlopes.y*curlDir + bendSlopes.z*setDir;
    float distanceAlong = along + dot(widths,sin(bends));
    float slot = floor(distanceAlong/meanSpacing);
    vec2 crest = crestProfile(slot);
    bool beforeCrest = distanceAlong < crest.x;
    vec2 neighbour = crestProfile(slot + (beforeCrest ? -1.0 : 1.0));
    vec2 left = beforeCrest ? neighbour : crest;
    vec2 right = beforeCrest ? crest : neighbour;
    Swell wave;
    float spacing = right.x - left.x;
    float progress = (distanceAlong-left.x)/spacing;
    wave.phase = tau*progress;
    wave.gradient = gradient.x*forward + travelScale*gradient.y*side;
    wave.coords = vec2(along*travelScale,across);
    // Change energy through the trough. A single crest keeps its character,
    // with some stretches lifted a little more by the wind than others.
    float wind = 0.13*sin(8.5*across + 3.2*along + 0.18*time) + 0.08*cos(5.8*along - 5.3*across);
    wave.strength = clamp(mix(left.y,right.y,smoothstep(0.20,0.80,progress)) + wind, 0.0, 1.0);

    // A broad sheet still belongs to the crest that shed it after it reaches
    // the trough. Leave room for the rough leading edge of the following crest.
    const float largeBreakerEnergy = ${shoreSet.breaker};
    float span = spacing*travelScale;
    float toRightCrest = (right.x-distanceAlong)*travelScale;
    wave.trailLimit = right.y >= largeBreakerEnergy ? span-0.075 : 0.5*span;
    bool trailing = toRightCrest < wave.trailLimit;
    float crestEnergy = trailing ? right.y : left.y;
    wave.largeBreaker = crestEnergy >= largeBreakerEnergy;
    wave.behindCrest = trailing ? toRightCrest : toRightCrest-span;
    wave.foamStrength = wave.largeBreaker ? clamp(crestEnergy + wind,0.0,1.0) : wave.strength;
    return wave;
  }
`

export const breakingFoam = /* glsl */ `
  float foamHash(vec2 p) {
    vec3 h = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y)*h.z);
  }

  float foamNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(foamHash(cell), foamHash(cell+vec2(1,0)), f.x),
               mix(foamHash(cell+vec2(0,1)), foamHash(cell+1.0), f.x), f.y);
  }

  float crestFoam(Swell wave, float time, float depth) {
    const float maxEdgeWarp = 0.033, maxLip = 0.012, maxTrail = 0.169;
    float widthScale = wave.largeBreaker ? 3.0 : 1.0;
    float behind = wave.behindCrest;
    if (behind < -maxEdgeWarp-maxLip*widthScale || behind > maxEdgeWarp+maxTrail*widthScale) return 0.0;
    float inWake = 1.0-smoothstep(0.60*wave.trailLimit,wave.trailLimit,behind);

    // Bubbles travel with the water, more slowly than the crest that made
    // them. Fresh foam packs together, then pulls apart as the crest passes.
    vec2 water = wave.coords + vec2(0.043*travelScale*time, 0.0);
    float pockets = foamNoise(water*13.0);
    // A small roll can cross the deep channel clear, then begin to break
    // over the granite shelf. A strong wave makes white water in both.
    float shallows = 1.0-smoothstep(shelfLevel,shelfLevel+channelRelief,depth);
    float breaking = smoothstep(0.36,0.84,wave.foamStrength + 0.19*(shallows-0.5) + 0.32*(pockets-0.5));
    if (breaking <= 0.0) return 0.0;
    vec2 eddies = vec2(foamNoise(water*36.0), foamNoise(water.yx*45.0+13.0));
    float flecks = foamNoise(water*157.0 + eddies);
    behind += 0.040*(pockets-0.5) + 0.017*(eddies.x-0.5) + 0.007*(flecks-0.5);
    behind /= widthScale;
    float wakeWidth = mix(0.012,maxTrail,breaking*breaking);
    float wake = smoothstep(-0.008,0.003,behind) * (1.0-smoothstep(0.0,wakeWidth,behind));
    float lip = 1.0-smoothstep(0.001,mix(0.004,maxLip,breaking),abs(behind));
    // The thin filaments curl around open patches of water. Warping two
    // scales of noise lets the strands split and rejoin behind the lip.
    float film = foamNoise(water*vec2(50.0,86.0) + 2.2*eddies);
    float lace = 1.0-smoothstep(0.032,0.17,abs(film + 0.22*(flecks-0.5) - 0.5));
    float islands = smoothstep(0.36,0.73,0.42*pockets + 0.58*eddies.y + 0.23*(breaking-0.55));
    float froth = smoothstep(0.41,0.82,0.66*film + 0.34*flecks + (0.14 + 0.16*breaking*breaking)*wake);
    float bubbles = foamNoise(water*258.0 + 1.2*eddies);
    float porous = smoothstep(0.12,0.78,bubbles);
    float spray = smoothstep(0.68,0.90,bubbles) * islands;
    return inWake * breaking * clamp(lip*(0.22+0.47*flecks+0.30*porous)
           + wake*(islands*(0.60*lace + 0.62*froth)*(0.41+0.67*porous) + 0.52*spray), 0.0, 1.0);
  }
`
