import * as THREE from 'three'
import { coats, koiVarieties } from './varieties'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Point = [number, number, number]

/** A fan of gently cupped rays between a short fin root and a curved outer edge.
 * UVs run along the edge and from the root to the tip of each ray. */
function fin(rootA: Point, rootB: Point, outline: Point[]) {
  const edge = new THREE.CatmullRomCurve3(outline.map(p => new THREE.Vector3(...p)))
  const a = new THREE.Vector3(...rootA), b = new THREE.Vector3(...rootB)
  const positions: number[] = [], uvs: number[] = [], indices: number[] = []
  const rays = 24, steps = 4
  for (let i = 0; i <= rays; i++) {
    const u = i / rays
    const root = a.clone().lerp(b, u), tip = edge.getPoint(u)
    for (let j = 0; j <= steps; j++) {
      const v = j / steps, p = root.clone().lerp(tip, v)
      p.y += 0.014 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI)
      positions.push(p.x, p.y, p.z)
      uvs.push(u, v)
      if (i && j) {
        const k = i * (steps + 1) + j
        indices.push(k - steps - 2, k - 1, k, k - steps - 2, k, k - steps - 1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// Shared by the geometry and the feeding simulation, in fish-local space.
export const closedLips = new THREE.Vector3(0, 0.016, 0.617)
export const openLips = new THREE.Vector3(0, 0.006, 0.619)

// The upper lip stays close to the snout. The lower jaw drops for a sip,
// with the corners tucked back along the curve of the cheeks.
function mouth(open: boolean) {
  const centre = open ? openLips : closedLips
  // Half-width, vertical radius, centre height, length, tilt, corner inset.
  const rings: number[][] = [
    [0.080, 0.0664, 0, 0.57, 0, 0],
    [0.066, 0.052, 0.002, 0.591, 0.004, 0.004],
    [0.054, open ? 0.034 : 0.026, 0.008, 0.608, 0.004, 0.010],
    [0.045, open ? 0.024 : 0.010, centre.y, centre.z, open ? 0.010 : 0.003, 0.014],
    [0.038, open ? 0.018 : 0.001, centre.y, centre.z, open ? 0.010 : 0.001, 0.013],
    [0.031, open ? 0.014 : 0.001, 0.007, 0.605, 0.003, 0.010],
    [0.016, open ? 0.009 : 0.001, 0, 0.590, 0, 0.004],
    [0, 0, 0, 0.57, 0, 0],
  ]
  const mesh = new THREE.LatheGeometry(rings.map(([r, , , z]) => new THREE.Vector2(r, z)), 40)
  const { position, uv } = mesh.attributes
  for (let i = 0; i < position.count; i++) {
    const [rx, ry, y, z, tilt, inset] = rings[i % rings.length]
    const angle = uv.getX(i) * 2 * Math.PI
    const side = Math.sin(angle)
    const corner = inset * side * side
    position.setXYZ(i, rx * side, y - ry * Math.cos(angle) - 0.32 * corner, z + tilt * Math.cos(angle) - corner)
  }
  mesh.computeVertexNormals()
  return mesh
}

export function createSchool(count: number) {
  const parts: THREE.BufferGeometry[] = []
  function add(geometry: THREE.BufferGeometry, part: number) {
    geometry.setAttribute('bodyPart', new THREE.Float32BufferAttribute(
      new Float32Array(geometry.attributes.position.count).fill(part), 1,
    ))
    parts.push(geometry)
  }

  // Radius from tail stock to nose. Revolving this profile gives rounded
  // shoulders, a blunt carp head and a narrow hinge for the caudal fin.
  const profile = [[0,-0.54],[0.038,-0.49],[0.055,-0.36],[0.105,-0.19],
    [0.157,0.03],[0.174,0.21],[0.158,0.37],[0.130,0.47],[0.080,0.57]]
  const curve = new THREE.SplineCurve(profile.map(([r,z]) => new THREE.Vector2(r,z)))
  const body = new THREE.LatheGeometry(curve.getPoints(48), 40)
  body.rotateX(Math.PI / 2).scale(1, 0.83, 1)
  add(body, 0)

  // Two rounded caudal lobes meet at a shallow notch. The slight twist
  // exposes a different face of the fan on each half of a tail beat.
  add(fin([0,-0.035,-0.43], [0,0.035,-0.43], [
    [0,-0.04,-0.47],[-0.030,-0.11,-0.61],[-0.077,-0.176,-0.80],[-0.078,-0.161,-0.86],
    [-0.041,-0.077,-0.81],[0,0,-0.735],[0.042,0.085,-0.82],[0.084,0.177,-0.875],
    [0.078,0.187,-0.80],[0.030,0.118,-0.60],[0,0.044,-0.47],
  ]), 1)
  add(fin([0,0.137,0.23], [0,0.063,-0.30], [
    [0,0.15,0.22],[0.008,0.222,0.12],[0.014,0.177,-0.10],[0,0.083,-0.32],
  ]), 1)
  for (const side of [-1, 1]) {
    add(fin([side*0.14,-0.014,0.29], [side*0.15,-0.033,0.17], [
      [side*0.16,-0.020,0.28],[side*0.25,-0.032,0.21],[side*0.31,-0.045,0.095],
      [side*0.285,-0.050,0.052],[side*0.225,-0.056,0.070],[side*0.157,-0.041,0.14],
    ]), 1)
    add(fin([side*0.11,-0.048,-0.065], [side*0.095,-0.045,-0.17], [
      [side*0.13,-0.051,-0.09],[side*0.19,-0.065,-0.21],[side*0.155,-0.069,-0.255],[side*0.10,-0.050,-0.20],
    ]), 1)
    // Eyes sit high on the sides, catching a small highlight as the fish turns.
    const eye = new THREE.SphereGeometry(1, 12, 8)
    eye.scale(0.0185,0.0195,0.0225).translate(side*0.1175,0.042,0.466)
    add(eye, 2)
    const pupil = new THREE.SphereGeometry(1, 10, 8)
    pupil.scale(0.0125,0.0142,0.0160).translate(side*0.1255,0.0475,0.4685)
    add(pupil, 3)
    const whisker = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side*0.050,-0.028,0.58), new THREE.Vector3(side*0.075,-0.047,0.589),
      new THREE.Vector3(side*0.104,-0.055,0.56),
    ])
    add(new THREE.TubeGeometry(whisker, 6, 0.004, 5, false), 2)
  }
  const closed = mouth(false), open = mouth(true)
  add(closed, 4)
  const geometry = mergeGeometries(parts)
  // Two extra attributes on the same instanced school. Only the mouth
  // vertices move, and each fish controls its own bite with swim.w.
  for (const key of ['position', 'normal']) {
    const delta = new Float32Array(geometry.attributes.position.count * 3)
    const rest = closed.attributes[key].array
    const raised = open.attributes[key].array
    for (let i = 0; i < rest.length; i++) delta[delta.length - rest.length + i] = raised[i] - rest[i]
    geometry.setAttribute(key === 'position' ? 'jaw' : 'jawNormal', new THREE.BufferAttribute(delta, 3))
  }
  open.dispose()
  parts.forEach(p => p.dispose())

  const varieties = Array.from({ length: count }, (_, i) => koiVarieties[i % koiVarieties.length])
  for (const [attribute, key] of [['groundColor','base'], ['patchColor','mark'], ['accentColor','accent']] as const) {
    const colors = varieties.flatMap(v => new THREE.Color(v[key]).toArray())
    geometry.setAttribute(attribute, new THREE.InstancedBufferAttribute(new Float32Array(colors), 3))
  }
  const features = varieties.flatMap(v => [coats[v.coat], v.fins])
  geometry.setAttribute('features', new THREE.InstancedBufferAttribute(new Float32Array(features), 2))
  const swim = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('swim', swim)
  const arch = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('arch', arch)

  const material = new THREE.MeshStandardMaterial({
    roughness: 0.43, metalness: 0, envMapIntensity: 0.40,
    transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
  })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      attribute float bodyPart;
      attribute vec4 swim; // phase, amplitude, bend into a turn, gape
      attribute float arch; // back rounded over a leap
      attribute vec3 jaw, jawNormal;
      attribute vec2 features;
      attribute vec3 groundColor, patchColor, accentColor;
      varying vec3 skin;
      flat varying vec3 ground, markings, accent;
      varying vec2 finUv;
      flat varying float part, variety, coat;
    `).replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      objectNormal += jawNormal * swim.w;
      float tail = clamp((0.35-position.z)/1.25, 0.0, 1.0);
      float phase = swim.x + 4.4*position.z;
      float swing = swim.y*sin(phase) + swim.z;
      float bend = tail*tail*swing;
      float slope = tail*(4.4*tail*swim.y*cos(phase) - 1.6*swing);
      objectNormal.z -= objectNormal.x*slope;
      objectNormal.z += objectNormal.y*2.0*arch*position.z;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      skin = position; part = bodyPart; finUv = uv;
      ground = groundColor; markings = patchColor; accent = accentColor;
      coat = features.x;
      float finSpan = features.y;
      variety = float(gl_InstanceID % ${koiVarieties.length});
      if (bodyPart == 1.0) {
        transformed.x *= 1.0 + (finSpan-1.0)*uv.y;
        transformed.z += min(0.0,position.z+0.49)*(finSpan-1.0);
        if (position.z < -0.43) transformed.x += position.y*(0.40+0.25*sin(phase))*uv.y;
        else {
          // Only the paired fins paddle. Their roots stay on the body.
          float tip = uv.y*smoothstep(0.085,0.14,abs(position.x));
          float stroke = swim.x + 1.3*uv.x + 0.65*sign(position.x);
          transformed.y += 0.034*sin(stroke)*tip;
          transformed.z += (0.045*cos(stroke) - 0.14*sign(position.x)*swim.z)*tip;
        }
      }
      transformed += jaw * swim.w;
      transformed.x += bend;
      transformed.y -= arch*position.z*position.z;
    `)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 skin;
      flat varying vec3 ground, markings, accent;
      varying vec2 finUv;
      flat varying float part, variety, coat;
      float relief = 0.0;
      float marking(vec2 p, vec2 center, vec2 radius) {
        return 1.0-smoothstep(0.87,1.03,length((p-center)/radius));
      }
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      // Unroll the skin along the spine. Markings wrap onto both flanks and
      // stay attached to the fish while the tail flexes in the vertex stage.
      vec2 p = vec2(skin.z,0.17*atan(skin.x,skin.y));
      vec2 q = p + 0.023*sin(p.yx*31.0 + variety*2.1 + sin(p*19.0));
      float shift = 0.08*sin(2.4*variety);
      float hi = max(marking(q,vec2(0.34,shift-0.06),vec2(0.18,0.23)),
                 max(marking(q,vec2(0.035,-shift+0.08),vec2(0.15,0.235)),
                     marking(q,vec2(-0.25,shift-0.04),vec2(0.155,0.20))));
      float sumi = max(marking(q,vec2(0.15,-0.105),vec2(0.077,0.11)),
                   max(marking(q,vec2(-0.055,0.16),vec2(0.067,0.10)),
                       marking(q,vec2(-0.32,-0.14),vec2(0.06,0.09))));
      vec3 pigment = mix(mix(ground, markings, hi), accent, sumi);
      if (coat == ${coats.metallic}.0) pigment = mix(ground,markings,smoothstep(-0.05,0.13,skin.y));
      if (coat == ${coats.netted}.0) pigment = mix(markings,accent,smoothstep(0.18,0.30,abs(p.y)));
      if (coat == ${coats.cap}.0) pigment = mix(ground,markings,marking(p,vec2(0.405,0.007),vec2(0.094,0.091)));

      // Stagger the rows of scales, leaving the head smooth. Filter the
      // scale rims away at distance so a moving fish doesn't sparkle.
      vec2 rows = vec2(p.x*35.0,p.y*37.0);
      rows.y += 0.5*mod(floor(rows.x),2.0);
      float rim = smoothstep(0.34,0.53,length(fract(rows)-0.5));
      float detail = (1.0-smoothstep(0.30,0.42,skin.z))*(1.0-smoothstep(0.22,0.75,fwidth(p.x)*35.0));
      pigment *= 1.0-detail*rim*(coat == ${coats.netted}.0 ? 0.52 : 0.17);
      // Each scale is a shallow dome, lifted at its trailing edge.
      if (part == 0.0) relief = detail*(0.0042*(1.0-rim) + 0.0030*fract(rows.x));
      // Colour deepens along the spine and pales toward the belly.
      pigment *= 0.86 + 0.20*smoothstep(0.02,0.22,abs(p.y));
      float gill = (1.0-smoothstep(0.0,0.014,abs(skin.z-(0.31+1.8*skin.y*skin.y))))*smoothstep(0.10,0.15,abs(skin.x));
      pigment *= 1.0-0.23*gill;
      if (part == 1.0) {
        float ray = pow(0.5+0.5*cos(6.283*finUv.x*12.0),4.0);
        // Fins are a clear film over fine rays, tinted where they leave the body.
        vec3 film = mix(ground, vec3(0.62,0.60,0.50), 0.55);
        pigment = mix(mix(pigment,film,0.45), film, smoothstep(0.0,0.45,finUv.y))*(0.72+0.42*ray);
        diffuseColor.a *= mix(0.94, 0.42+0.34*ray, smoothstep(0.05,0.85,finUv.y));
      } else if (part == 2.0) pigment = mix(ground, vec3(0.20,0.14,0.055), 0.72);
      else if (part == 3.0) pigment = vec3(0.006,0.009,0.010);
      else if (part == 4.0) {
        // Carry the individual coat up to the lip. Only the inner fold
        // picks up a little warmth, fading into the corners of the mouth.
        float fold = smoothstep(0.39,0.65,finUv.y) * (1.0-smoothstep(0.025,0.042,abs(skin.x)));
        vec3 lining = mix(ground * vec3(0.61,0.40,0.34), vec3(0.068,0.026,0.018), 0.69);
        pigment = mix(pigment,lining,fold);
      }
      diffuseColor.rgb = pigment;
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
      vec3 r1 = cross(dy,normal), r2 = cross(normal,dx);
      float area = dot(dx,r1);
      normal = normalize(abs(area)*normal + sign(area)*(dFdx(relief)*r1 + dFdy(relief)*r2));
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      if (coat == ${coats.metallic}.0 && part != 1.0) { metalnessFactor = 0.42; roughnessFactor = 0.34; }
    `)
  }
  return { geometry, material, swim, arch }
}
