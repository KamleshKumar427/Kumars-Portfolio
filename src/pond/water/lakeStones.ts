// Intersect the refracted view ray with three submerged, water-worn stones.
// Distances use the same hero-height units as the water and ink.
export const lakeStones = /* glsl */ `
  struct StoneHit {
    float depth;
    vec3 normal;
    vec2 grainUV;
    float shadeOnBed;
  };

  // Intersect a rounded stone with a fracture plane. The two ends of the
  // interval are the near and far sides measured along the viewing ray.
  void clipFace(vec3 origin, vec3 ray, vec3 face, float limit, inout vec2 interval) {
    float direction = dot(ray, face);
    float gap = limit - dot(origin, face);
    if (abs(direction) < 0.0001) {
      if (gap < 0.0) interval = vec2(1.0, -1.0);
    } else if (direction < 0.0) {
      interval.x = max(interval.x, gap / direction);
    } else {
      interval.y = min(interval.y, gap / direction);
    }
  }

  void stoneAt(vec2 surfacePoint, vec2 slope, vec2 bedPoint, float bedZ,
               vec2 center, vec3 radius, float angle, vec2 grainOrigin, inout StoneHit hit) {
    float groundZ = floorDepth * depthAt(bedCoord(center, aspectRatio));
    float centerZ = groundZ - radius.z * 0.26;
    mat2 local = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
    vec2 offset = surfacePoint + slope * centerZ - center;

    // The lower edge touches the silt. Soft occlusion extends a little
    // beyond that edge on the side away from the light.
    vec2 shadow = bedPoint - center + vec2(-0.48, 0.52) * clamp(bedZ-centerZ+radius.z, 0.0, radius.z*2.0);
    float footprint = length((local * shadow) / radius.xy);
    hit.shadeOnBed *= mix(0.34, 1.0, smoothstep(0.72, 1.23, footprint));
    if (dot(offset, offset) > 3.2 * radius.x * radius.x) return;

    // Seat each stone on the local incline. Both its visible profile and
    // the grain on its faces then turn with the sloping ground.
    float stepSize = radius.x * 0.24;
    vec2 nearby = vec2(depthAt(bedCoord(center + vec2(stepSize,0.0), aspectRatio)),
                       depthAt(bedCoord(center + vec2(0.0,stepSize), aspectRatio)));
    vec2 gradient = (floorDepth*nearby - groundZ) / stepSize;
    vec3 up = normalize(vec3(gradient, 1.0));
    vec2 heading = vec2(cos(angle),sin(angle));
    vec3 along = normalize(vec3(heading, -dot(heading,gradient)));
    mat3 axes = mat3(along, cross(up,along), up);
    vec3 o = (vec3(offset,0.0) * axes) / radius;
    vec3 d = (vec3(slope,-1.0) * axes) / radius;
    float a = dot(d,d), b = dot(o,d);
    float discriminant = b*b - a*(dot(o,o) - 1.0);
    if (discriminant <= 0.0) return;
    vec2 interval = (-b + vec2(-1.0,1.0)*sqrt(discriminant)) / a;
    vec3 faceA = normalize(vec3(-0.48, 0.31, 0.82));
    vec3 faceB = normalize(vec3(0.79, -0.56, 0.32));
    clipFace(o, d, faceA, 0.77, interval);
    clipFace(o, d, faceB, 0.85, interval);
    float depth = centerZ + interval.x;
    if (interval.x > interval.y || depth >= hit.depth) return;

    // Soften the transitions between fractured faces, as on worn granite.
    vec3 p = o + interval.x * d;
    float rounded = length(p) - 1.0;
    float cutA = dot(p, faceA) - 0.77, cutB = dot(p, faceB) - 0.85;
    vec3 normal = mix(normalize(p), faceA, smoothstep(-0.13, 0.13, cutA-rounded));
    normal = mix(normal, faceB, smoothstep(-0.10, 0.10, cutB-max(rounded,cutA))) / radius;
    hit.normal = normalize(axes * normal);
    hit.grainUV = grainOrigin + p.xy * vec2(0.082,0.059) + 0.013*p.z;
    hit.depth = depth;
  }

  StoneHit lakeStonesAt(vec2 point, vec2 slope, float bedZ) {
    StoneHit hit = StoneHit(bedZ, vec3(0.0), vec2(0.0), 1.0);
    vec2 bed = point + slope * bedZ;
    float landscape = smoothstep(0.48, 1.25, aspectRatio);
    // On the sand, at the foot of the rock.
    vec2 pair = vec2(mix(0.50,0.385,landscape) * aspectRatio, mix(0.27,0.17,landscape));
    float size = mix(0.68, 1.0, landscape);
    stoneAt(point, slope, bed, bedZ, pair,
            size*vec3(0.066,0.047,0.043), -0.36, vec2(0.83,0.38), hit);
    stoneAt(point, slope, bed, bedZ, pair + size*vec2(-0.112,0.043),
            size*vec3(0.034,0.026,0.026), 0.76, vec2(0.79,0.64), hit);
    stoneAt(point, slope, bed, bedZ, vec2(0.39*aspectRatio,0.85),
            size*vec3(0.039,0.027,0.031), 0.22, vec2(0.88,0.20), hit);
    return hit;
  }
`
