// Sunlight and the viewing ray must hit the same shelf as its depth changes.
export const waterBed = /* glsl */ `
  const float shelfLevel = 1.36;
  const float channelRelief = 2.32;

  vec2 bedCoord(vec2 point, float aspect) {
    // Frame the plate in world units, with room beyond the screen for rays
    // seen at a slant. On a phone keep the rock and the open water in view.
    vec2 span = vec2(1.5, 1.0) * max(1.0, aspect / 1.5) * 1.82;
    float framing = -0.036 * (1.0 - smoothstep(0.5, 1.3, aspect));
    return vec2(0.5 + framing, 0.5) + (point - 0.5 * vec2(aspect, 1.0)) / span;
  }

  float depthAt(vec2 uv) {
    // Trace the sloping edge of the granite in the material plate. The silt
    // channel to its left falls away from the shallow shelf.
    float ledge = 0.41 + 0.43 * uv.y + 0.023 * sin(13.0 * uv.y);
    float channel = smoothstep(-0.05, 0.40, ledge - uv.x);
    return shelfLevel + channel * mix(1.42, channelRelief, smoothstep(0.1, 0.95, uv.y));
  }

  float bedIntersection(vec2 point, vec2 slope, float shelfDepth, float aspect) {
    float z = shelfDepth * depthAt(bedCoord(point, aspect));
    float next = shelfDepth * depthAt(bedCoord(point + slope * z, aspect));
    return shelfDepth * depthAt(bedCoord(point + slope * mix(z, next, 0.75), aspect));
  }
`
