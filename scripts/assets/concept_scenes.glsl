// Distance-field scenes for the four concept projects. Included by render_concepts.mjs,
// which path-traces them. SCENE: 0 FIZZO, 1 CLARIS, 2 VISIONX, 3 MoodTune. VIEW: 0 cover, 1 tall.
struct Mat { vec3 alb; float rough; float metal; float coat; vec3 emit; float glass; vec3 absorb; };
Mat mat0(vec3 a, float r){ return Mat(a, r, 0., 1., vec3(0.), 0., vec3(0.)); }

float box3(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float cyl(vec3 p, float r, float h, float b){ vec2 q = abs(vec2(length(p.xz), p.y)) - vec2(r, h) + b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - b; }
float smn(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
mat3 rx(float a){ float c = cos(a), s = sin(a); return mat3(1,0,0, 0,c,s, 0,-s,c); }
mat3 ry(float a){ float c = cos(a), s = sin(a); return mat3(c,0,-s, 0,1,0, s,0,c); }
mat3 rz(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0, -s,c,0, 0,0,1); }

#if SCENE == 0 // ------------------------------------------------------------ FIZZO
const int CANS = VIEW == 0 ? 3 : 1;
mat3 rotC(int i){
  if (VIEW == 1) return ry(-.35) * rz(-.10) * rx(.16);
  return i == 0 ? ry(-.5) * rz(.42) * rx(.30) : i == 1 ? ry(1.9) * rz(-.62) * rx(-.42) : ry(.55) * rz(1.12) * rx(.55);
}
vec3 posC(int i){
  if (VIEW == 1) return vec3(0., 0., 0.);
  return i == 0 ? vec3(-.02, .02, .30) : i == 1 ? vec3(-1.02, .10, -.35) : vec3(1.04, -.06, -.25);
}
float can(vec3 p){
  float b = length(p) - .78; if (b > .25) return b;
  float r = length(p.xz), y = p.y;
  float R = .33 - .072 * smoothstep(.47, .60, y) - .075 * smoothstep(-.52, -.62, y);
  float d = max(r - R, abs(y) - .615);
  d = max(d, -(max(r - .232, .588 - y)));                                   // lid recess
  d = max(d, -(length(vec3(p.x, (y + .74) * 1., p.z)) - .20));              // domed base
  d = min(d, max(abs(r - .252) - .014, abs(y - .618) - .012));              // rolled rim
  float tab = box3(p - vec3(0., .600, .055), vec3(.055, .006, .098), .006);
  tab = max(tab, -cyl(p - vec3(0., .600, .105), .032, .05, .0));
  return min(d * .82, tab);
}
vec4 bub(int i){
  float f = float(i); vec3 h = fract(sin(vec3(f * 12.98 + 1., f * 78.23 + 2., f * 37.72 + 3.)) * 43758.5453);
  vec3 c = vec3((h.x - .5) * 4.4, (h.y - .5) * 2.6, (h.z - .5) * 1.8 - .1);
  if (VIEW == 1) c = vec3((h.x - .5) * 1.9, (h.y - .5) * 2.2, (h.z - .5) * 1.4);
  if (VIEW == 1 && length(c.xy * vec2(1., .5)) < .42) c.z = -.9 - h.z * .4;
  return vec4(c, .022 + pow(h.z, 3.) * .11);
}
// Placed once per pixel; hashing them inside the march costs minutes.
vec4 B[26]; mat3 M[CANS];
#define PREPARE for (int i = 0; i < 26; i++) B[i] = bub(i); for (int i = 0; i < CANS; i++) M[i] = rotC(i);
vec2 map(vec3 p){
  vec2 r = vec2(1e5, 0.);
  for (int i = 0; i < CANS; i++) { vec3 q = p - posC(i); float d = length(q) - .78; if (d > r.x) continue; d = can(M[i] * q); if (d < r.x) r = vec2(d, 1. + float(i)); }
  for (int i = 0; i < 26; i++) { vec4 b = B[i]; float d = length(p - b.xyz) - b.w; if (d < r.x) r = vec2(d, 20.); }
  return r;
}
Mat shade(vec3 p, vec3 n, float id){
  if (id > 19.) { Mat m = mat0(vec3(1.), .0); m.glass = 1.33; return m; }
  int i = int(id - .5); vec3 q = rotC(i) * (p - posC(i));
  if (abs(q.y) < .475 && length(q.xz) > .31) {
    vec2 uv = vec2(fract(atan(q.x, q.z) / 6.2832 + .82), q.y / .95 + .5);
    vec3 t = textureLod(uTex, vec2(uv.x, (uv.y + float(VIEW == 1 ? 0 : i)) / 3.), 0.).rgb;
    Mat m = mat0(pow(t, vec3(2.2)), .16); return m;
  }
  Mat m = mat0(vec3(.90, .91, .93), .20); m.metal = 1.; return m;
}
vec3 env(vec3 d, bool cam){
  vec3 bg = VIEW == 0 ? mix(vec3(.95, .085, .022), vec3(1., .22, .055), smoothstep(-.35, .45, d.y)) : mix(vec3(1., .52, .03), vec3(1., .74, .10), smoothstep(-.4, .4, d.y));
  if (cam) return bg;
  vec3 c = bg * .55;
  c += vec3(1.,.97,.92) * 9. * smoothstep(.80, .86, dot(d, normalize(vec3(-.55, .75, .45))));
  c += vec3(1.,.98,.96) * 5. * smoothstep(.90, .93, dot(d, normalize(vec3(.95, .10, .45))));
  c += vec3(1.) * 1.1 * smoothstep(.3, 1., d.y);
  return c;
}
void camera(out vec3 ro, out vec3 ta, out float fov, out float ap){
  if (VIEW == 0) { ro = vec3(0., .02, 5.2); ta = vec3(0., 0., 0.); fov = 23.; ap = .035; }
  else { ro = vec3(0., -.12, 4.6); ta = vec3(0., 0., 0.); fov = 24.; ap = .025; }
}
#endif

#if SCENE == 1 // ----------------------------------------------------------- CLARIS
float bottle(vec3 p){
  float r = length(p.xz), y = p.y;
  float R = .285 - .185 * smoothstep(1.02, 1.36, y);
  float d = max(r - R, max(y - 1.52, .012 - y));
  d = smax_(d, abs(y - .77) - .765, .03);
  return d * .80;
}
float ripple(vec2 q){ float r = length(q); return .0052 * sin(r * 21.) * exp(-r * .85) + .0014 * sin(q.x * 9. + q.y * 5.) ; }
vec2 map(vec3 p){
  vec2 r = vec2(p.y - ripple(p.xz), 1.);
  float b = length(p.xz) - .36; float d = max(b, p.y - 1.85);
  if (d < .3) {
    float g = bottle(p); if (g < r.x) r = vec2(g, 2.);
    float c = cyl(p - vec3(0., 1.605, 0.), .118, .098, .012); if (c < r.x) r = vec2(c, 3.);
  } else r.x = min(r.x, d);
  // three stepping stones hold the scene in scale
  float s = length((p - vec3(1.15, -.02, -.55)) / vec3(1., .30, .72)) - .42; s *= .30; if (s < r.x) r = vec2(s, 4.);
  s = length((p - vec3(-1.45, -.03, -1.2)) / vec3(1., .26, .8)) - .60; s *= .26; if (s < r.x) r = vec2(s, 4.);
  return r;
}
Mat shade(vec3 p, vec3 n, float id){
  if (id < 1.5) { Mat m = mat0(vec3(.030, .072, .070), .0); m.coat = 2.; return m; }
  if (id < 2.5) {
    float a = atan(p.x, p.z);
    vec2 uv = vec2(a / 1.7 + .5, (p.y - .30) / .62);
    if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1. && textureLod(uTex, uv, 0.).a > .5) return mat0(vec3(.012, .055, .050), .5);
    Mat m = mat0(vec3(1.), 0.); m.glass = 1.42; m.absorb = vec3(.95, .16, .22) * .75; return m;
  }
  if (id < 3.5) { Mat m = mat0(vec3(.10, .22, .20), .28); m.metal = 1.; m.alb = vec3(.62, .70, .67); return m; }
  float g = fract(sin(dot(floor(p * 90.), vec3(12.9, 78.2, 37.7))) * 43758.5); return mat0(vec3(.42, .45, .44) * (.85 + .2 * g), .8);
}
vec3 env(vec3 d, bool cam){
  vec3 low = vec3(.62, .74, .72), high = vec3(.86, .92, .91);
  vec3 c = mix(low, high, smoothstep(-.05, .55, d.y));
  float sun = dot(d, normalize(vec3(.235, .10, -1.)));
  c += vec3(1., .96, .88) * (.55 * smoothstep(.9885, .9893, sun) + .22 * pow(max(sun, 0.), 24.));
  if (!cam) { c += vec3(1.) * 4.5 * smoothstep(.88, .93, dot(d, normalize(vec3(-.8, .55, .35)))); c += vec3(1.) * 2.5 * smoothstep(.93, .96, dot(d, normalize(vec3(.9, .3, .2)))); }
  return c;
}
void camera(out vec3 ro, out vec3 ta, out float fov, out float ap){
  if (VIEW == 0) { ro = vec3(-.15, .74, 5.8); ta = vec3(-.02, .84, 0.); fov = 25.; ap = .03; }
  else { ro = vec3(.9, 1.05, 3.8); ta = vec3(0., .80, 0.); fov = 30.; ap = .035; }
}
#endif

#if SCENE == 2 // ---------------------------------------------------------- VISIONX
float outline(vec2 q){ // unrolled lens: x along the wrap, y up
  vec2 a = vec2(abs(q.x), q.y);
  float h = mix(.30, .205, smoothstep(.15, 1.05, a.x));
  float d = max(a.y - h * .62 - .03 * (1. - a.x), -a.y - h * .95 + .14 * smoothstep(.55, 1.1, a.x));
  d = max(d, a.x - 1.02 + .22 * abs(a.y + .02));
  float nose = length((q - vec2(0., -.33)) * vec2(1., .72)) - .165;
  return smax_(d, -nose, .06);
}
vec2 map(vec3 p){
  vec2 r = vec2(p.y + .62, 1.);
  float bb = box3(p - vec3(0., 0., -.3), vec3(1.15, .5, 1.1), .1); if (bb > .3) return vec2(min(r.x, bb), 1.);
  vec3 q = p; q.z += .92; float tilt = .10; q.yz = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * q.yz;
  float R = .98 + .06 * q.y - .22 * q.y * q.y;
  float rad = length(q.xz * vec2(1., 1.04)), th = atan(q.x, q.z) * .98;
  vec2 uv = vec2(th, q.y);
  float o = outline(uv);
  float lens = smax_(abs(rad - R) - .012, o, .012);
  if (q.z > -.1 && lens * .7 < r.x) r = vec2(lens * .7, 2.);
  float brow = smax_(abs(rad - R - .012) - .034, smax_(abs(uv.y - (.186 + .03 * (1. - abs(uv.x))) + .055 * smoothstep(.5, 1.1, abs(uv.x))) - .030, abs(uv.x) - 1.05, .02), .022);
  if (q.z > -.1 && brow * .7 < r.x) r = vec2(brow * .7, 3.);
  vec3 t = vec3(abs(p.x), p.y, p.z);
  float arm = box3(t - vec3(.93 - .10 * smoothstep(-.5, -1.5, t.z), .10 - .13 * smoothstep(-1.0, -1.65, t.z), -.92), vec3(.016, .052 - .018 * smoothstep(-.3, -1.4, t.z), .66), .014) * .75;
  if (arm < r.x) r = vec2(arm, 3.);
  float pad = box3(t - vec3(.956, .10, -.98), vec3(.006, .026, .24), .006); if (pad < r.x) r = vec2(pad, 4.);
  return r;
}
Mat shade(vec3 p, vec3 n, float id){
  if (id < 1.5) { float g = length(p.xz - vec3(0., 0., -.3).xz); return mat0(mix(vec3(.60, .125, .018), vec3(.030, .010, .012), smoothstep(.2, 3.4, g)), .22); }
  if (id < 2.5) {
    float k = clamp(p.y * 1.5 + .52 + p.x * .22, 0., 1.);
    vec3 c = mix(vec3(.95, .10, .22), vec3(1., .42, .04), smoothstep(.0, .55, k)); c = mix(c, vec3(1., .78, .18), smoothstep(.62, 1., k));
    c = mix(c, vec3(.42, .08, .75), smoothstep(.35, .0, k));
    Mat m = mat0(c, .035); m.metal = 1.; return m;
  }
  if (id < 3.5) return mat0(vec3(.018, .018, .021), .34);
  return mat0(vec3(1., .20, .015), .4);
}
vec3 env(vec3 d, bool cam){
  if (cam) return mix(vec3(.030, .010, .012), vec3(.16, .030, .012), smoothstep(.12, -.05, d.y));
  vec3 c = vec3(.012, .012, .016);
  float az = atan(d.x, d.z);
  c += vec3(1., .93, .85) * 11. * smoothstep(.10, .07, abs(d.y - .52)) * smoothstep(1.7, 1.4, abs(az));
  c += vec3(1., .42, .10) * 9. * smoothstep(.055, .035, abs(az + 1.05)) * smoothstep(.8, .6, abs(d.y));
  c += vec3(.75, .85, 1.) * 5. * smoothstep(.09, .06, abs(az - 1.35)) * smoothstep(.8, .6, abs(d.y));
  c += vec3(.9, .94, 1.) * 4. * smoothstep(.93, .96, d.y);
  c += vec3(1., .5, .2) * 2.2 * smoothstep(.16, .08, abs(d.y - .62)) * step(d.z, -.2);
  return c;
}
void camera(out vec3 ro, out vec3 ta, out float fov, out float ap){
  if (VIEW == 0) { ro = vec3(-1.7, .80, 3.7); ta = vec3(.02, -.10, -.30); fov = 25.; ap = .018; }
  else { ro = vec3(-3.0, .55, 2.3); ta = vec3(-.10, -.02, -.30); fov = 34.; ap = .03; }
}
#endif

#if SCENE == 3 // --------------------------------------------------------- MoodTune
const vec3 PC = VIEW == 0 ? vec3(-.62, .06, .32) : vec3(0., 0., .1);
#if VIEW == 0
#define PR (rz(-.13) * ry(.34) * rx(.10))
#define DR (rx(-1.18) * rz(.36))
#else
#define PR (rz(.09) * ry(-.32) * rx(.10))
#define DR (rx(-1.32) * rz(-.2))
#endif
vec3 DC = VIEW == 0 ? vec3(.62, .02, -.34) : vec3(.35, .30, -.95);
float dial(vec3 p){
  float b = length(p) - .95; if (b > .2) return b;
  float a = atan(p.x, p.z), r = length(p.xz);
  float d = cyl(p, .80 + .010 * smoothstep(-.2, .5, cos(a * 72.)) * smoothstep(.17, .10, abs(p.y)), .16, .045);
  float dish = length(p - vec3(0., 1.72, 0.)) - 1.60; d = smax_(d, -dish, .03);
  d = min(d * .85, box3(p - vec3(0., .150, .69), vec3(.012, .014, .075), .010));
  return d;
}
vec2 map(vec3 p){
  vec2 r = vec2(p.z + 1.35, 1.);
  vec3 q = PR * (p - PC); float b = box3(q, vec3(.47, .98, .052), .13);
  float ph = length(max(abs(q.xy) - vec2(.455, .965) + .135, 0.)) - .135; vec2 w = vec2(ph, abs(q.z) - .047);
  float d = length(max(w + .016, 0.)) + min(max(w.x + .016, w.y + .016), 0.) - .016; if (d < r.x) r = vec2(d, 2.);
  d = dial(DR * (p - DC)); if (d < r.x) r = vec2(d, 3.);
  d = length(p - (VIEW == 0 ? vec3(1.52, -.62, .42) : vec3(-.72, -.98, .22))) - .17; if (d < r.x) r = vec2(d, 5.);
  return r;
}
Mat shade(vec3 p, vec3 n, float id){
  if (id < 1.5) return mat0(vec3(.90, .42, .28), .7);
  if (id < 2.5) {
    vec3 q = PR * (p - PC);
    if (q.z > .044 && abs(q.x) < .432 && abs(q.y) < .942) {
      vec2 uv = q.xy / vec2(.864, 1.884) + .5; vec3 t = textureLod(uTex, uv, 0.).rgb;
      Mat m = mat0(vec3(.01), .05); m.emit = pow(t, vec3(2.2)) * .96; m.metal = 2.; return m;
    }
    return mat0(vec3(.02, .016, .03), .22);
  }
  if (id < 3.5) {
    vec3 q = DR * (p - DC); float a = atan(q.x, q.z) / 6.2832 + .5, r = length(q.xz);
    if (abs(q.x) < .013 && q.z > .6 && q.y > .1) return mat0(vec3(.95), .4);
    if (q.y < .06 || r > .765) return mat0(vec3(.93, .90, .88), .32);
    vec3 A = vec3(.10, .22, .95), B = vec3(.52, .16, .92), C = vec3(1., .20, .30), D = vec3(1., .52, .16);
    float k = fract(a + .18); vec3 c = mix(A, B, smoothstep(0., .33, k)); c = mix(c, C, smoothstep(.30, .62, k)); c = mix(c, D, smoothstep(.6, .86, k)); c = mix(c, A, smoothstep(.9, 1., k));
    return mat0(mix(vec3(.98, .86, .80), c, smoothstep(.0, .42, r)), .30);
  }
  return mat0(vec3(.10, .15, .92), .18);
}
vec3 env(vec3 d, bool cam){
  vec3 c = vec3(1., .72, .60) * .62;
  if (cam) return c;
  c += vec3(1., .96, .9) * 7. * smoothstep(.80, .88, dot(d, normalize(vec3(-.62, .70, .62))));
  c += vec3(1., .85, .85) * 2.2 * smoothstep(.88, .94, dot(d, normalize(vec3(.9, .1, .5))));
  return c;
}
void camera(out vec3 ro, out vec3 ta, out float fov, out float ap){
  if (VIEW == 0) { ro = vec3(0., -.10, 6.); ta = vec3(.02, 0., 0.); fov = 22.; ap = .03; }
  else { ro = vec3(0., -.05, 6.); ta = vec3(0.); fov = 23.5; ap = .03; }
}
#endif
