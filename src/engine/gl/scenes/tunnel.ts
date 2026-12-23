import * as THREE from "three";
import { mulberry } from "../../math";
import { material, type Uniforms } from "../glsl";

/**
 * One tunnel through four places. First a bare frame, then a dark hall hung
 * with the work itself, then the barrel of a lens whose blades open one after
 * another, and last a web that folds in on whatever is burning at the end.
 *
 * The first three belong to stretches of its length, not to moments in time, so
 * each can be seen coming from inside the one before it.
 *
 * Nothing here has a stored position. Every beam knows which ring and which
 * node of the ring it joins, and the vertex shader works out where those nodes
 * are for the current travel, twist and shape, so the square corridor can turn
 * into a woven web and back without swapping geometry.
 */
const NODES = 16;
const SPACING = 2.1;

/** Where each place starts and ends, in units along the tunnel. */
export const PLACES = { hall: [30, 41, 60, 69], lens: [62, 71] } as const;

const PATH = /* glsl */ `
uniform float uTravel, uTwist, uMorph, uAhead, uTime, uRings, uPulse; uniform vec3 uPA[4], uPB[4];
const float R = 3.1;
float hallAt(float Z){ return smoothstep(${PLACES.hall[0].toFixed(1)}, ${PLACES.hall[1].toFixed(1)}, Z) * (1. - smoothstep(${PLACES.hall[2].toFixed(1)}, ${PLACES.hall[3].toFixed(1)}, Z)); }
/* The web begins behind the last aperture, so it is first seen through it. */
float morphAt(float Z){ return max(uMorph, .92 * uAhead * smoothstep(98., 107., Z)); }
float lensAt(float Z){ return smoothstep(${PLACES.lens[0].toFixed(1)}, ${PLACES.lens[1].toFixed(1)}, Z); }
/* Each place has its own light, carried by the geometry rather than the clock. */
void lightAt(float Z, float web, out vec3 a, out vec3 b){
  float k = mix(smoothstep(29., 38., Z) + smoothstep(61., 69., Z), 3., web);
  int i = int(min(2., floor(k))); float t = k - float(i);
  a = mix(uPA[i], uPA[i + 1], t); b = mix(uPB[i], uPB[i + 1], t);
}
/* Node j (0..16, fractional allowed) on ring r. */
vec3 node(float r, float j, float lift){
  float z = -(r * ${SPACING.toFixed(2)}) + mod(uTravel, ${SPACING.toFixed(2)});
  float id = r + floor(uTravel / ${SPACING.toFixed(2)});
  float a = j / ${NODES}. * 2. * PI + PI * .25;
  vec2 c = vec2(cos(a), sin(a));
  vec2 sq = c / max(abs(c.x), abs(c.y));
  float web = smoothstep(.0, .55, morphAt(id * ${SPACING.toFixed(2)}));
  float sides = 3. + floor(hash11(id * 1.7) * 4.);
  float pa = mod(a, 2. * PI / sides) - PI / sides;
  float poly = cos(PI / sides) / cos(pa);
  vec2 rnd = hash22(vec2(id, mod(j, ${NODES}.))) - .5;
  float Z = id * ${SPACING.toFixed(2)}, hall = hallAt(Z), lens = lensAt(Z);
  // the frame swings open into a wide room, then closes to a circle
  vec2 room = sq * mix(vec2(1.), vec2(3.0, 1.72), hall);
  vec2 barrel = rot((mod(id, 2.) * 2. - 1.) * (uTravel * .035 + uTime * .06)) * c * (1.62 + .22 * sin(id * 2.1));
  vec2 p = mix(mix(room, barrel, lens), c * mix(1.16, poly * 1.45, .5 + .5 * sin(id * .9)), web);
  p += rnd * web * .34;
  float breathe = 1. + web * .16 * sin(id * .8 + uTime * .3) + uPulse * .1 * sin(id * .5 - uTime);
  p = rot(uTwist * (id * .085 + .4) + web * sin(id * .21) * .5) * p;
  return vec3(p * (R + lift) * breathe, z + rnd.x * web * 1.1);
}
`;

const BEAM_VS = /* glsl */ `
${PATH}
in vec3 position, normal; in vec4 iA; in vec4 iB;
out vec3 vN, vP, vA, vB; out float vT, vSeed, vCorner, vRoom, vMorph;
void main(){
  // iA: ring0, node0, ring1, node1   iB: thickness, lift, kind, seed
  float id = iA.x + floor(uTravel / ${SPACING.toFixed(2)});
  float alive = hash11(iB.w * 91.7 + id * 3.1);
  float Z = id * ${SPACING.toFixed(2)}, mm = morphAt(Z), web = smoothstep(0., .5, mm); vMorph = mm;
  vec3 a = node(iA.x, iA.y, iB.y), b = node(iA.z, iA.w, iB.y);
  // Opened out, it is a cage: whole rings and a few spokes, with dark between them.
  float loop = step(abs(iA.x - iA.z), .01) * step(.5, mod(id, 2.));
  float grow = iB.z > 1.5 ? step(alive, .52) * smoothstep(alive * 1.2, alive * 1.2 + .3, mm) : iB.z > .5 ? mix(step(.24, alive), step(.86, alive), web) : 1. - loop * web;
  // the hall keeps only its edges, the lens only its rings
  float hall = hallAt(Z) * (1. - web), lens = lensAt(Z) * (1. - web), whole = step(abs(iA.x - iA.z), .01) * step(iB.z, .5);
  grow *= 1. - hall * (iB.z > .5 ? step(.16, alive) : 0.);
  grow *= 1. - step(.2, smoothstep(55., 62., Z)) * (1. - web) * (1. - whole);
  lightAt(Z, web, vA, vB); vRoom = hall;
  // loose ends: most members stop short of the joint
  float s0 = iB.z < .5 ? 0. : hash11(alive * 7.) * .18 * (1. - web), s1 = 1. - (iB.z < .5 ? 0. : hash11(alive * 13.) * .3 * (1. - web));
  vec3 A = mix(a, b, s0), B = mix(a, b, mix(s0, s1, grow));
  vec3 d = B - A; float L = max(length(d), 1e-4); d /= L;
  vec3 u = normalize(cross(d, abs(d.z) > .9 ? vec3(0., 1., 0.) : vec3(0., 0., 1.))), v = cross(d, u);
  float w = iB.x * mix(1., .56, web) * (1. + lens * whole * 1.6) * step(.001, grow);
  vec3 p = mix(A, B, position.z + .5) + (u * position.x + v * position.y) * w;
  vN = u * normal.x + v * normal.y + d * normal.z; vP = p; vT = position.z + .5; vSeed = alive;
  vCorner = 1. - smoothstep(0., 1.6, abs(mod(iA.y + 2., 4.) - 2.));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const BEAM_FS = /* glsl */ `
in vec3 vN, vP, vA, vB; in float vT, vSeed, vCorner, vRoom, vMorph; out vec4 o;
uniform vec3 uTint; uniform float uLight, uCore, uFar, uTime;
void main(){
  vec3 n = normalize(vN); float dist = -vP.z;
  // light runs along the four rails, so members near a corner catch it
  float beat = .55 + .45 * noise(vec2(vP.z * .35 + uTime * .5, vSeed * 9.));
  vec2 c = abs(vP.xy) - 2.9; float near = mix(exp(-dot(c, c) * .32), vCorner * .34, vRoom);
  vec3 lit = mix(vA, vB, step(.5, fract(vSeed * 7.3))) * (near * 1.7 + .05) * beat;
  vec3 inward = normalize(vec3(-vP.xy, .001));
  lit *= .12 + .88 * pow(sat(dot(n, inward) * .5 + .5), 1.6);
  vec3 coreDir = normalize(vec3(0., 0., -34.) - vP);
  lit += mix(vec3(1.,.45,.62), vec3(.55,.75,1.), step(.7, vSeed)) * uCore * (.10 + 1.3 * sat(dot(n, coreDir))) * smoothstep(0., 34., dist) * 1.9;
  lit += uCore * vec3(1.,.55,.7) * .10 * sat(dot(n, inward));
  // in the web a few members run hot, rose or ice, and the rest stay nearly black
  float web = smoothstep(.3, .95, vMorph) * smoothstep(0., .5, uCore), pick = fract(vSeed * 23.7);
  float pulse = smoothstep(.35, .8, noise(vec2(vT * 2.6 + vSeed * 40., uTime * .45)));
  vec3 hot = pick < .58 ? vec3(1., .13, .34) : pick < .82 ? vec3(.30, .74, 1.) : vec3(1., .82, .95);
  lit = mix(lit, lit * .34 + hot * (.22 + 5.5 * pow(fract(vSeed * 51.3), 5.) + 2.2 * pulse * fract(vSeed * 9.1)), web);
  float grain = (.62 + .38 * noise(vec2(vT * 21., vSeed * 100.))) * (.55 + .45 * smoothstep(.25, .45, noise(vec2(vT * 9., vSeed * 41.))));
  // faces turned to the axis catch the light, their sides stay in shadow
  float face = .30 + .70 * pow(sat(dot(n, inward)), .7);
  vec3 col = (uTint * .035 + lit * .42) * grain * face * uLight;
  col *= exp(-dist * mix(.052, .018, sat(uCore)));
  // the far end burns brighter as the web closes in on it
  col += mix(vec3(1.,.30,.52), vec3(1.,.72,.86), sat(uCore * .6)) * uCore * pow(sat(dist / 46.), 2.6) * (.12 + .88 * grain * grain) * 2.4;
  col *= smoothstep(.15, 1.6, dist);
  o = vec4(col, 1.);
}`;

const BIT_VS = /* glsl */ `
${PATH}
in vec3 position; in vec2 uv; in vec4 iA; in vec4 iB; uniform float uStreak;
out vec2 vUv; out float vSeed, vKind, vDist, vBlink; out vec2 vSize; out vec3 vA, vB;
void main(){
  // iA: ring, node, along, seed    iB: w, h, spread x, spread y
  float id = iA.x + floor(uTravel / ${SPACING.toFixed(2)});
  float s = hash11(iA.w * 57.3 + id * 7.7);
  float along = fract(iA.z + uTime * .012 * (s - .3));
  vec3 a = node(iA.x, iA.y, 0.), b = node(iA.x + 1., iA.y, 0.);
  vec3 p = mix(a, b, along);
  vec3 inward = normalize(vec3(-p.xy, 0.)), side = vec3(-inward.y, inward.x, 0.);
  float Z = id * ${SPACING.toFixed(2)}, web = smoothstep(0., .6, morphAt(Z)), quiet = max(hallAt(Z) * .72, lensAt(Z) * .8) * (1. - web);
  lightAt(Z, web, vA, vB);
  p += side * iB.z * mix(1., .6, web) + inward * iB.w;
  // panels lie on the walls of the square tunnel
  vec3 u = normalize(mix(vec3(0., 0., 1.), side, step(.62, s))), v = abs(iB.z) > .1 ? side : inward;
  if (dot(u, side) > .5) v = vec3(0., 0., 1.);
  // whole joints light up together, a few at a time
  float joint = smoothstep(.30, .72, noise(vec2(iA.y * 3.7 + id * .9, uTime * .35)));
  float blink = smoothstep(.36, .62, noise(vec2(s * 60., uTime * .55 + id * .37))) * mix(.42, 1., joint) * step(quiet, fract(s * 17.3));
  vec2 size = iB.xy * (.6 + s) * vec2(1. + uStreak * (dot(u, vec3(0.,0.,1.)) > .5 ? 1. : .15), 1.);
  p += (u * position.x * size.x + v * position.y * size.y) * step(.12, blink);
  vUv = uv; vSeed = s; vKind = floor(hash11(s * 31.) * 5.); vDist = -p.z; vBlink = blink; vSize = size;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const BIT_FS = /* glsl */ `
in vec2 vUv, vSize; in float vSeed, vKind, vDist, vBlink; in vec3 vA, vB; out vec4 o;
uniform float uLight, uCore, uBits;
void main(){
  // up close the lights turn out to be pieces of interface
  vec2 p = vUv - .5; vec2 px = p * vSize / max(vSize.y, .001);
  float asp = vSize.x / max(vSize.y, .001);
  float m = 1.;
  if (vKind > 3.5) m = max(1. - step(.13, abs(abs(p.y) - .37)), step(.5 - .13 / asp, abs(p.x)));
  else if (vKind > 2.5) m = step(abs(fract(vUv.y * 3.) - .5), .26) * step(vUv.x, .55 + .45 * hash11(floor(vUv.y * 3.) + vSeed * 9.));
  else if (vKind > 1.5) { float d = roundedBox(px, vec2(asp, 1.) * .5, .5); float knob = length(px - vec2(asp * .5 - .5, 0.)) - .32; m = step(d, 0.) * (.35 + .65 * step(knob, 0.)); }
  vec3 c = vSeed < .58 ? vA : vB;
  c = mix(c, vec3(1.), step(.86, vSeed) * .75);
  float hot = pow(vBlink, 2.) * (vSeed > .72 ? 26. : 7.) * mix(1., .16, step(.12, vSize.y / 1.6));
  vec3 col = c * hot * m * uLight * uBits;
  col *= exp(-vDist * mix(.040, .022, sat(uCore))) * smoothstep(.4, 2.2, vDist);
  if (m < .02) discard;
  o = vec4(col, 1.);
}`;

// What burns at the far end. Members in front of it read as silhouettes.
const CORE_VS = /* glsl */ `
in vec3 position; in vec2 uv; out vec2 vUv; uniform float uCore;
void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * vec4(position.xy * (9. + 3. * uCore + 3.2 * uCore * uCore), -(uFarZ), 1.); }`;
const CORE_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform float uCore, uTime;
void main(){
  float r = length(vUv), a = atan(vUv.y, vUv.x);
  float cell = .45 + .85 * noise(vec2(a * 5.5 + r * 6., r * 16. - uTime * 1.4)) * (.6 + .6 * noise(vUv * 34. + uTime * .2));
  float body = smoothstep(.62, .12, r), halo = pow(sat(1. - r), 2.6);
  vec3 c = mix(vec3(1., .20, .46), vec3(1., .86, .95), sat(body * (uCore * .42 + .12)));
  o = vec4(c * uCore * (body * cell * 1.5 + halo * .45), 1.);
}`;

/** Pictures in the hall: cell in the sheet, place, width, turn. Heights follow the cell. */
const CELLS = [[0, 0, 1024, 640], [1024, 0, 1024, 640], [0, 640, 1024, 640], [1024, 640, 480, 640], [1504, 640, 480, 640], [0, 1280, 355, 768], [355, 1280, 355, 768], [710, 1280, 355, 768], [1065, 1280, 355, 768]];
const HANG: [cell: number, x: number, y: number, z: number, w: number, yaw: number][] = [
  [3, -4.3, 0.35, 41.5, 2.5, 0.62], [5, 3.7, 0.25, 43.6, 1.75, -0.60],
  [1, 6.1, 0.9, 48.4, 6.4, -0.72], [0, -6.3, 0.7, 51.2, 6.8, 0.72],
  [6, -2.9, -0.55, 54.2, 1.7, 0.42], [4, 4.0, -0.2, 55.6, 2.7, -0.52],
  [7, -5.2, 1.0, 58.6, 1.9, 0.60], [2, 5.9, 0.7, 60.8, 6.2, -0.66], [8, -3.4, 0.1, 63.4, 1.8, 0.40],
];
const FLOOR = -2.75;

const HANG_VS = /* glsl */ `
in vec3 position; in vec2 uv; in vec4 iAt, iCell; in vec3 iBox; uniform float uTravel, uTime, uMirror, uTall;
out vec2 vUv, vQ; out float vOn, vDist, vDeep; flat out vec2 vSize;
void main(){
  float z = -(iAt.z - uTravel), far = -z;
  // dark and edge-on until you come near, then each one wakes and turns to face you
  float on = smoothstep(25., 13., far), seed = fract(iAt.z * 7.31);
  float a = iAt.w + (1. - on) * (seed > .5 ? 1.5 : -1.5);
  // in a tall window they hang closer together and stagger upwards
  float k = mix(1., .66, uTall);
  vec3 p = vec3(position.x * iBox.x * k, position.y * iBox.y * k, 0.);
  p.xz = rot(a) * p.xz;
  p += vec3(iAt.x * mix(1., .40, uTall), iAt.y + uTall * (fract(iAt.z * 3.7) * 3.6 - .9) + sin(uTime * .5 + seed * 20.) * .05 + (1. - on) * (seed - .5) * 3., z);
  vDeep = 0.;
  if (uMirror > .5) { vDeep = p.y - (${FLOOR.toFixed(2)}); p.y = 2. * (${FLOOR.toFixed(2)}) - p.y; }
  vUv = iCell.xy + vec2(uv.x, 1. - uv.y) * iCell.zw; vUv.y = 1. - vUv.y; vQ = (uv - .5) * iBox.xy; vSize = iBox.xy; vOn = on; vDist = far;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const HANG_FS = /* glsl */ `
in vec2 vUv, vQ; in float vOn, vDist, vDeep; flat in vec2 vSize; out vec4 o; uniform sampler2D uSheet; uniform float uMirror, uLight, uShow;
void main(){
  float d = roundedBox(vQ, vSize * .5, .09), w = fwidth(d);
  float a = 1. - smoothstep(-w, w, d); if (a < .01) discard;
  vec3 c = toLinear(texture(uSheet, vUv).rgb) * (gl_FrontFacing ? 1. : .12);
  c = c * 1.05 * vOn + vec3(1., .74, .46) * (1. - smoothstep(.0, .035, abs(d + .012))) * (.25 + .75 * vOn) * .55;
  float near = smoothstep(.6, 3.2, vDist);
  if (uMirror > .5) { c *= .42 * exp(-vDeep * .50); }
  a *= near * uShow; o = vec4(c * uLight * exp(-vDist * .016) * a, uMirror > .5 ? 0. : a); // a reflection only ever adds light
}`;
const FLOOR_VS = /* glsl */ `in vec3 position; uniform float uTravel; out vec3 vP; out float vZ; void main(){ vP = vec3(position.x * 26., ${(FLOOR - 0.01).toFixed(2)}, -(position.y + .5) * 34. - (33. - uTravel)); vZ = (position.y + .5); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const FLOOR_FS = /* glsl */ `
in vec3 vP; in float vZ; out vec4 o; uniform float uTravel, uShow;
void main(){ // a black polished floor: it only shows as what it hides and a faint sheen
  float ends = smoothstep(0., .16, vZ) * smoothstep(1., .84, vZ), z = uTravel - vP.z;
  vec2 g = abs(fract(vec2(vP.x, z) / 2.1) - .5); vec2 w = fwidth(vec2(vP.x, z) / 2.1);
  float joint = max(1. - smoothstep(.0, w.x * 1.5, .5 - g.x), 1. - smoothstep(.0, w.y * 1.5, .5 - g.y)) * exp(-length(w) * 3.);
  vec3 c = vec3(.0012, .0008, .0010) + vec3(.045, .020, .016) * joint * .22;
  o = vec4(c * ends * uShow, ends * .93 * uShow);
}`;

/** The lens: a machined ring with nine blades that part as you reach them. */
const STOPS = [73.5, 78, 82.5, 87, 91.5, 96.5];
const LENS_VS = /* glsl */ `
in vec3 position; in vec2 iAt; uniform float uTravel; out vec2 vP; out float vDist, vSeed;
void main(){ float z = -(iAt.x - uTravel); vP = position.xy * 11.6; vDist = -z; vSeed = iAt.y; gl_Position = projectionMatrix * viewMatrix * vec4(vP, z, 1.); }`;
const LENS_FS = /* glsl */ `
in vec2 vP; in float vDist, vSeed; out vec4 o; uniform vec3 uPA[4], uPB[4]; uniform float uTime, uTravel, uLight, uShow;
const float N = 9., IN = 4.55, OUT = 5.75;
void main(){
  float open = smoothstep(26., 7., vDist), r = length(vP), spin = vSeed * 6.283 + open * 1.15 + uTime * .02;
  float a = mix(.34, 4.75, open * open * (3. - 2. * open));
  vec3 cool = uPA[2], warm = uPB[2], c = vec3(0.); float al = 1.;
  if (r > OUT) discard;
  if (r > IN) { // the barrel: knurled edge, a chamfer that catches light, engraved marks
    float t = atan(vP.y, vP.x) + vSeed * 3. + open * .5, k = (r - IN) / (OUT - IN);
    float w = fwidth(t);
    float knurl = .5 + .5 * sin(t * 220.); knurl = mix(knurl, .5, smoothstep(.004, .02, w));
    float sweep = pow(.5 + .5 * cos(t * 2. - 1.1 + uTravel * .06), 7.) + .5 * pow(.5 + .5 * cos(t * 3. + 2. - uTravel * .04), 12.);
    float bevel = exp(-pow((k - .06) / .035, 2.)) + .7 * exp(-pow((k - .62) / .02, 2.));
    c = vec3(.014,.016,.022) * (.6 + 1.6 * sweep) + mix(cool, vec3(1.), .4) * bevel * (.06 + 1.1 * sweep) * .7;
    if (k > .66) c *= .35 + 1.1 * knurl;
    float mk = abs(fract(t * 60. / 6.283) - .5), mw = fwidth(t * 60. / 6.283), tall = step(.5, fract(floor(t * 60. / 6.283) / 5. + .01) * 5. < 1. ? 1. : 0.);
    float tick = (1. - smoothstep(.05, .05 + mw, mk)) * step(.20, k) * step(k, mix(.34, .46, tall)) * (1. - smoothstep(.2, .6, mw));
    c += mix(vec3(.9,.95,1.), warm, tall) * tick * .55;
  } else {
    // nine blades, each lying over the next; the gap between them is a polygon
    float best = -9.; int who = 0; float dk[9];
    for (int i = 0; i < 9; i++) { float th = spin + float(i) / N * 6.283; dk[i] = dot(vP, vec2(cos(th), sin(th))) - a; if (dk[i] > best) { best = dk[i]; } }
    if (best < 0.) { al = 0.; }
    else {
      for (int i = 0; i < 9; i++) { int j = (i + 8) % 9; if (dk[i] > 0. && dk[j] <= 0.) who = i; }
      float th = spin + float(who) / N * 6.283; vec2 n = vec2(cos(th), sin(th)), tg = vec2(-n.y, n.x);
      float e = dk[who], along = dot(vP, tg), cut = max(-dk[(who + 8) % 9], 0.);
      float sheen = pow(.5 + .5 * cos(th * 1. - 1.0 + along * .22 + uTravel * .08), 5.);
      float brush = .85 + .15 * noise(vec2(e * 26., along * .7 + float(who) * 9.));
      c = (vec3(.010,.012,.018) + mix(cool, vec3(.8), .3) * sheen * .10 + warm * pow(.5 + .5 * cos(th - 3.6), 9.) * .05) * brush;
      c += mix(warm, vec3(1.), .35) * exp(-e * 16.) * .95 * (.25 + .75 * open) + cool * exp(-cut * 22.) * .20; // light creeping round the edges
      c *= 1. - .55 * exp(-cut * 5.) * step(.02, cut);
    }
  }
  al *= smoothstep(.3, 2.2, vDist) * uShow; if (al < .004) discard;
  o = vec4(c * uLight * exp(-vDist * .020) * al, al);
}`;

export class Tunnel {
  readonly group = new THREE.Group();
  readonly u: Uniforms;
  readonly core: THREE.Mesh;
  private places: THREE.Mesh[] = [];
  private iris!: THREE.Mesh;

  constructor(rings: number, bits: number, sheet: THREE.Texture) {
    const r = mulberry(21);
    const u: Uniforms = (this.u = {
      uTravel: { value: 0 }, uTwist: { value: 0 }, uMorph: { value: 0 }, uTime: { value: 0 }, uRings: { value: rings }, uPulse: { value: 0 }, uAhead: { value: 1 },
      uPA: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uPB: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uSheet: { value: sheet }, uShow: { value: 1 }, uTall: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
      uLight: { value: 1 }, uCore: { value: 0 }, uFar: { value: rings * SPACING }, uStreak: { value: 0 }, uBits: { value: 1 },
    });

    const A: number[] = [];
    const B: number[] = [];
    const beam = (r0: number, n0: number, r1: number, n1: number, w: number, lift: number, kind: number) => {
      A.push(r0, n0, r1, n1);
      B.push(w, lift, kind, r());
    };
    for (let i = -1; i < rings; i++) {
      for (let c = 0; c < 4; c++) {
        const j = c * 4;
        beam(i, j, i + 1, j, 0.085, 0, 0);
        beam(i, j + 0.16, i + 1, j + 0.16, 0.03, 0.16, 0);
        beam(i, j - 0.16, i + 1, j - 0.16, 0.03, 0.16, 0);
        if ((i + c) % 3 === 0) beam(i, j, i + 1, j + (r() < 0.5 ? 4 : -4), 0.04, 0, 1);
        for (let k = 0; k < 5; k++) beam(i, j + (r() - 0.5) * 1.7, i + 1, j + (r() - 0.5) * 1.7, 0.018 + r() * 0.028, r() * 0.5, 1);
      }
      for (let j = 0; j < NODES; j++) {
        if (i % 2 === 0 || r() < 0.28) beam(i, j, i, j + 1, 0.03 + r() * 0.035, 0, r() < 0.6 ? 0 : 1);
        if (r() < 0.34) beam(i, j, i + 1, j, 0.02 + r() * 0.05, r() * 0.35, 1);
        beam(i, j, i + 1, (j + 1) % NODES, 0.014 + r() * 0.024, 0, 2);
        if (r() < 0.7) beam(i, j, i + 2, j + (r() < 0.5 ? 2 : -2), 0.012 + r() * 0.02, 0, 2);
        if (r() < 0.4) beam(i, j, i + 1, j + 3 * (r() < 0.5 ? 1 : -1), 0.018 + r() * 0.02, -r() * 0.5, 2);
      }
    }
    const box = new THREE.BoxGeometry(1, 1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute("position", box.getAttribute("position"));
    g.setAttribute("normal", box.getAttribute("normal"));
    g.setAttribute("iA", new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
    g.setAttribute("iB", new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
    g.instanceCount = A.length / 4;
    const beams = new THREE.Mesh(g, material(BEAM_VS, BEAM_FS, u));
    beams.frustumCulled = false;

    const C: number[] = [];
    const D: number[] = [];
    for (let i = 0; i < bits; i++) {
      const ring = Math.floor(Math.pow(r(), 0.8) * (rings - 2));
      const corner = Math.floor(r() * 4) * 4;
      // clustered on the rails, with a few strays across the walls
      const spread = (r() + r() + r() - 1.5) * (r() < 0.1 ? 3.4 : 0.72);
      C.push(ring, corner, r(), r());
      const wide = r();
      const panel = r() < 0.05;
      D.push(panel ? 0.24 + r() * 0.3 : 0.022 + wide * wide * 0.13, panel ? 0.12 + r() * 0.1 : 0.014 + r() * 0.034, spread, r() * r() * 0.62 * (r() < 0.6 ? 1 : -0.5));
    }
    const q = new THREE.PlaneGeometry(1, 1);
    const h = new THREE.InstancedBufferGeometry();
    h.index = q.index;
    h.setAttribute("position", q.getAttribute("position"));
    h.setAttribute("uv", q.getAttribute("uv"));
    h.setAttribute("iA", new THREE.InstancedBufferAttribute(new Float32Array(C), 4));
    h.setAttribute("iB", new THREE.InstancedBufferAttribute(new Float32Array(D), 4));
    h.instanceCount = bits;
    const lights = new THREE.Mesh(h, material(BIT_VS, BIT_FS, u, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    lights.frustumCulled = false;
    lights.renderOrder = 3;
    const far = (rings * SPACING * 0.82).toFixed(1);
    const core = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(CORE_VS.replace("uFarZ", far), CORE_FS, u, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    core.frustumCulled = false;
    core.renderOrder = 2;
    this.core = core;
    this.group.add(beams, core, lights, ...this.hall(u), this.lens(u));
  }

  private hall(u: Uniforms) {
    const at = HANG.flatMap(([, x, y, z, , yaw]) => [x, y, z, yaw]);
    const cell = HANG.flatMap(([c]) => CELLS[c].map((v) => v / 2048));
    const box = HANG.flatMap(([c, , , , w]) => [w, (w * CELLS[c][3]) / CELLS[c][2], 0]);
    const plane = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute("position", plane.getAttribute("position"));
    g.setAttribute("uv", plane.getAttribute("uv"));
    g.setAttribute("iAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
    g.setAttribute("iCell", new THREE.InstancedBufferAttribute(new Float32Array(cell), 4));
    g.setAttribute("iBox", new THREE.InstancedBufferAttribute(new Float32Array(box), 3));
    g.instanceCount = HANG.length;
    const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
    const floor = new THREE.Mesh(plane, material(FLOOR_VS, FLOOR_FS, u, { ...over, side: THREE.DoubleSide }));
    const [mirror, real] = [1, 0].map((m) => new THREE.Mesh(g, material(HANG_VS, HANG_FS, { ...u, uMirror: { value: m } }, { ...over, side: THREE.DoubleSide })));
    [floor, mirror, real].forEach((m, i) => {
      m.frustumCulled = false;
      m.renderOrder = -6 + i;
    });
    this.places = [floor, mirror, real];
    return this.places;
  }

  private lens(u: Uniforms) {
    // farthest first, so nearer blades cover the ones behind
    const at = [...STOPS].reverse().flatMap((z, i) => [z, (i * 0.37) % 1]);
    const plane = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute("position", plane.getAttribute("position"));
    g.setAttribute("iAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 2));
    g.instanceCount = STOPS.length;
    this.iris = new THREE.Mesh(g, material(LENS_VS, LENS_FS, u, { transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.iris.frustumCulled = false;
    this.iris.renderOrder = 1;
    return this.iris;
  }

  /** Call once a frame: nothing is drawn for a place that is out of sight. */
  look(travel: number, web: number) {
    const v = 1 - Math.min(1, Math.max(0, web - 0.3) / 0.35);
    this.u.uShow.value = v;
    for (const m of this.places) m.visible = v > 0.01 && travel < 68;
    this.iris.visible = v > 0.01 && travel > 30 && travel < 97.5;
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
  }
}
