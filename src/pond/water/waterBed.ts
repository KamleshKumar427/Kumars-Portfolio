import { channelRelief, crest, shelfLevel } from './bedShape'

// Sunlight and the line of sight must meet the same ground, under the water
// and where the rock stands out of it.
export const waterBed = /* glsl */ `
  uniform sampler2D bedShape; // column of water, its slope along the plate, open sky
  uniform vec4 bedPlate; // where the plate's middle lies, and its size
  const float shelfLevel = ${shelfLevel.toFixed(3)};
  const float channelRelief = ${channelRelief.toFixed(3)};
  const float crest = ${crest.toFixed(3)};

  vec2 bedCoord(vec2 point, float aspect) {
    return bedPlate.xy + (point - 0.5 * vec2(aspect, 1.0)) / bedPlate.zw;
  }

  float depthAt(vec2 uv) { return textureLod(bedShape, uv, 0.0).r; }

  // Go down a ray until it meets the ground: through the air while the rock
  // stands above the water, then along the bent ray below. Each step is short
  // enough that a steep flank can't be jumped over.
  float bedIntersection(vec2 point, vec2 air, vec2 slope, float scale, float aspect) {
    float z = -crest * scale, care = 1.0 / (1.0 + 1.5*length(slope));
    for (int i=0; i<8; ++i) {
      float ground = scale * depthAt(bedCoord(point + (z < 0.0 ? air : slope) * z, aspect));
      z += (ground - z) * care;
      if (abs(ground - z) < 0.0015) break;
    }
    return z;
  }
`
