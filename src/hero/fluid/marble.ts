// One-time marbling pass. Trace a few tapered pools of ink backwards through
// eddies, then give the water a little of the same circulation to carry on.
export const marbleFragment = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 center;
  uniform vec2 scale;
  uniform float tilt;
  uniform float flow;
  uniform vec3 lapis;
  uniform vec3 jade;
  uniform vec3 gold;
  uniform vec3 red;

  vec2 turn(vec2 p) { return vec2(-p.y, p.x); }
  float bell(float v) { return exp(-v * v); }

  // Filter the narrowest threads as a curl squeezes them below a texel.
  float thread(float v) {
    vec2 dv = vec2(dFdx(v), dFdy(v));
    float width = 1.0 + dot(dv,dv) / 6.0;
    return exp(-v*v/width) * inversesqrt(width);
  }

  vec2 curl(vec2 p, vec2 origin, float radius, float angle) {
    vec2 d = p - origin;
    float a = angle * exp(-dot(d,d) / (radius * radius));
    return origin + d * cos(a) + turn(d) * sin(a);
  }

  void main() {
    vec2 p = (vUv - center) * scale;
    // Work along the diagonal of the brush.
    vec2 axis = normalize(vec2(1.0, tilt));
    vec2 q = vec2(dot(p,axis), dot(p,turn(axis)));
    vec2 brush = q;
    vec2 upper = vec2(0.19, 0.115);
    vec2 lower = vec2(-0.44, 0.22);
    if (flow > 0.0) {
      vec2 a = q - upper, b = q - lower;
      vec2 v = turn(b) * exp(-9.0 * dot(b,b)) - turn(a) * exp(-5.0 * dot(a,a));
      gl_FragColor = vec4((axis * v.x + turn(axis) * v.y) * flow * 1.15, 0.0, 0.0);
      return;
    }

    q = curl(q, vec2(-0.15, 0.36), 0.22, -0.85);
    q = curl(q, vec2(0.65, -0.22), 0.185, 0.76);
    q = curl(q, upper, 0.355, 10.1);
    q = curl(q, lower, 0.33, -3.2);
    q = curl(q, vec2(-0.1,-0.23), 0.21, -2.35);
    q = curl(q, vec2(0.64,-0.08), 0.205, -2.6);
    q.y += 0.034 * sin(7.0*q.x + sin(9.0*q.y)) + 0.014 * sin(28.0*q.x + 7.0*q.y);

    float x = q.x;
    float y = q.y / (0.28 + 0.72 * bell(x * 1.6));
    float edge = 1.0 - smoothstep(0.63, 1.16, abs(x));
    float fibre = 0.5 + 0.5 * sin(138.0*y + 2.7*sin(37.0*y + 3.2*x));
    float blue = (1.15 + 3.2*fibre) * thread((y-0.058)/0.052) * bell((x-0.18)*1.6)
               + 2.6 * thread((y-0.22)/0.017) + 1.9 * thread((y-0.367)/0.009);
    float green = (1.15 + 1.8*fibre) * thread((y+0.119)/0.059) * bell((x+0.22)*1.5)
                + 1.75 * thread((y+0.27)/0.016);
    float ochre = 2.9 * thread((y+0.36+0.043*sin(6.0*x))/0.025)
                + 2.3 * thread((y-0.15+0.095*x)/0.01);
    vec3 dye = lapis * blue + jade * green + gold * ochre;
    vec4 ink = edge * vec4(dye, blue + green + ochre);

    // A few satellite drops follow the arc, outside the combed lines.
    float flecks = 3.3 * bell(length(brush - vec2(0.62,0.59)) / 0.032)
                 + 2.4 * bell(length(brush - vec2(0.49,0.68)) / 0.015)
                 + 2.6 * bell(length(brush - vec2(-0.49,-0.39)) / 0.025);
    float dust = 2.5 * bell(length(brush - vec2(0.72,0.44)) / 0.022)
               + 1.8 * bell(length(brush - vec2(-0.60,-0.37)) / 0.013);
    gl_FragColor = ink + flecks * vec4(red,1.0) + dust * vec4(gold,1.0);
  }
`
