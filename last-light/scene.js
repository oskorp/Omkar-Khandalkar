import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.getElementById('scene');
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = h => new THREE.Color(h);
const rnd = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const small = () => innerWidth < 821 || innerWidth < innerHeight;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, .1, 400);

/* two worlds: [war, fallen] */
const PAL = {
  fog: [C('#0a2f1e'), C('#e9ecea')], top: [C('#010604'), C('#eef1ef')], glow: [C('#35c47a'), C('#ffffff')],
  ground: [C('#07120d'), C('#c9cfcb')], city: [C('#0b1a13'), C('#d5dad6')], body: [C('#14301f'), C('#7f8a84')],
  key: [C('#8dffc0'), C('#ffffff')], fill: [C('#0d3a26'), C('#aeb8b2')], suit: [C('#1b2420'), C('#20262a')],
};
let world = root.dataset.world === 'fallen' ? 1 : 0;
const mix = (k, out) => out.copy(PAL[k][0]).lerp(PAL[k][1], world);

/* sky: moving storm cloud with a glow burning behind the villain */
const skyU = { t: { value: 0 }, top: { value: C(0) }, low: { value: C(0) }, glow: { value: C(0) }, w: { value: 0 }, flash: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 p; uniform float t, w, flash; uniform vec3 top, low, glow;
    float h(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 q){ float a = .5, s = 0.; for(int i = 0; i < 4; i++){ s += a*n(q); q = q*2.1 + 7.; a *= .5; } return s; }
    void main(){
      float y = max(p.y, 0.); vec2 q = p.xz / (y + .22) * 1.5;
      float c = fbm(q + vec2(t*.03, t*.015) + fbm(q*1.4 - t*.02));
      vec3 col = mix(low, top, smoothstep(0., .55, y));
      float halo = exp(-dot(p.xy - vec2(0., .2), p.xy - vec2(0., .2)) * 9.) * step(p.z, 0.);
      col += glow * halo * mix(.9, .25, w) * (.35 + c);
      col = mix(col, mix(col*.35 + glow*.05, col*1.06, w), smoothstep(.4, .75, c) * smoothstep(.02, .25, y));
      col += (glow*.5 + .3) * flash * smoothstep(.35, .7, c);
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
scene.add(sky);
scene.fog = new THREE.FogExp2(0, .014);

const key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(-6, 12, -14); scene.add(key, key.target);
const front = new THREE.DirectionalLight(0xffffff, .8); front.position.set(5, 6, 9); scene.add(front, front.target);
const hemi = new THREE.HemisphereLight(0xffffff, 0, .6); scene.add(hemi);
const power = new THREE.PointLight(0xffffff, 0, 14, 1.6); scene.add(power);

/* ground, rubble and a broken city */
const groundM = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 300), groundM); ground.rotation.x = -Math.PI / 2; ground.position.z = -60; scene.add(ground);

const wc = document.createElement('canvas'); wc.width = 64; wc.height = 128; const wx = wc.getContext('2d');
wx.fillStyle = '#000'; wx.fillRect(0, 0, 64, 128);
for (let i = 0; i < 16 * 8; i++) if (rnd(i + 40) > .8) { wx.fillStyle = `rgba(190,255,215,${.25 + rnd(i) * .7})`; wx.fillRect(i % 8 * 8 + 2, (i / 8 | 0) * 8 + 2, 4, 4); }
const windows = new THREE.CanvasTexture(wc); windows.colorSpace = THREE.SRGBColorSpace; windows.magFilter = THREE.NearestFilter;
const cityM = new THREE.MeshStandardMaterial({ roughness: .85, metalness: .1, emissive: 0xffffff, emissiveMap: windows });
const o = new THREE.Object3D();
const CITY = 230, city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cityM, CITY);
for (let i = 0; i < CITY; i++) {
  const x = (rnd(i) - .5) * 210, z = -14 - rnd(i + 500) * 62, tall = (2.2 + Math.pow(rnd(i + 900), 2) * 15) * clamp(-z / 48, .4, 1.15);
  o.position.set(x, tall / 2 - 1.2, z); o.rotation.set((rnd(i + 7) - .5) * .16, rnd(i + 9) * .5, (rnd(i + 11) - .5) * (rnd(i + 12) > .8 ? .8 : .16));
  o.scale.set(2.5 + rnd(i + 3) * 5, tall, 2.5 + rnd(i + 4) * 4); o.updateMatrix(); city.setMatrixAt(i, o.matrix);
}
scene.add(city);
const rubbleM = new THREE.MeshStandardMaterial({ roughness: .95 });
const rubble = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rubbleM, 420);
for (let i = 0; i < 420; i++) {
  const z = 3 - rnd(i + 21) * 16, s = .05 + Math.pow(rnd(i + 23), 4) * (z < -2.5 ? .7 : .16);
  o.position.set((rnd(i + 20) - .5) * 120, s * .3, z); o.rotation.set(rnd(i) * 6, rnd(i + 1) * 6, 0); o.scale.set(s * 1.5, s, s); o.updateMatrix(); rubble.setMatrixAt(i, o.matrix);
}
scene.add(rubble);

/* Overload: a colossus stacked out of cluttered windows, with a grid for a face */
const inside = (u, v) => {
  const a = Math.abs(u);
  if (v < .1) return (u > -.13 && u < -.08 && v > .02) || (u > .01 && u < .05) || (u > .09 && u < .14 && v > .05);
  if (v < .3) return a < .15;
  if (v < .34) return a < .1;
  if (a > .44 && a < .78 && v > .29 && v < .52) return true;
  if (v < .47) return a < .58;
  if (a > .54 && a < .76) return v < .95;
  return a < .4 - (v - .47) * .18;
};
const bits = [], eyes = []; const cell = .037; let id = 0;
for (let r = 0; r < 28; r++) for (let q = -22; q <= 22; q++) {
  const u = q * cell, v = r * cell + .012; id++;
  if (!inside(u, v)) continue;
  const face = Math.abs(u) < .115 && v > .14 && v < .26;
  const deep = v < .34 ? .1 : .16;
  bits.push({ u, v: 1 - v, z: face ? .03 : (rnd(id) - .35) * deep, s: cell * (.85 + rnd(id + 3) * .8), t: cell * (.75 + rnd(id + 4) * .7), a: (rnd(id + 5) - .5) * .5, d: rnd(id + 6), n: id });
  if (face && (r + q) % 2 === 0) eyes.push({ u, v: 1 - v, z: .13, s: cell * .72, t: cell * .5, a: 0, d: rnd(id + 6), n: id });
}
const HIGH = 66, bodyM = new THREE.MeshStandardMaterial({ roughness: .42, metalness: .5, fog: true });
const eyeM = new THREE.MeshBasicMaterial({ fog: false });
const giant = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1);
const flesh = new THREE.InstancedMesh(box, bodyM, bits.length), sight = new THREE.InstancedMesh(box, eyeM, eyes.length);
flesh.frustumCulled = sight.frustumCulled = false; giant.add(flesh, sight); giant.position.z = -84; scene.add(giant);
const lit = [];
bits.forEach((b, i) => { flesh.setColorAt(i, C('#ffffff').multiplyScalar(.45 + rnd(b.n + 8) * .9)); });
function pose(mesh, list, t, fall) {
  list.forEach((b, i) => {
    const k = ease(clamp(fall * 1.8 - b.d * .8)), sway = still.matches ? 0 : Math.sin(t * .5 + b.v * 4) * .006 * b.v;
    o.position.set((b.u + sway) * HIGH + (b.d - .5) * k * 90, b.v * HIGH - k * (b.v * HIGH + 10 - b.d * 6), b.z * HIGH + k * (rnd(b.n) - .5) * 40);
    o.rotation.set(k * b.d * 9, b.a + k * 5, k * 4 * (b.d - .5)); o.scale.set(b.s * HIGH, b.t * HIGH, b.s * HIGH * .7); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}
pose(flesh, bits, 0, 0); pose(sight, eyes, 0, 0);

/* in the fallen world, his statues line the horizon */
const statues = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: '#8f9993', roughness: .8 }), bits.length * 6); statues.frustumCulled = false;
[-62, -44, -28, 28, 44, 62].forEach((x, s) => bits.forEach((b, i) => {
  const h = 26 - Math.abs(x) * .08; o.position.set(x + b.u * h, b.v * h - 1, -50 + Math.abs(x) * .22 + b.z * h); o.rotation.set(0, b.a, 0); o.scale.set(b.s * h, b.t * h, b.s * h); o.updateMatrix(); statues.setMatrixAt(s * bits.length + i, o.matrix);
}));
scene.add(statues);

/* rain in the war, ash after it */
const drops = new Float32Array(1100 * 6), ash = new Float32Array(500 * 3);
for (let i = 0; i < 1100; i++) { const x = (rnd(i) - .5) * 26, y = rnd(i + 2000) * 16, z = (rnd(i + 4000) - .5) * 22 - 3; drops.set([x, y, z, x + .05, y + .38, z], i * 6); }
for (let i = 0; i < 500; i++) ash.set([(rnd(i) - .5) * 24, rnd(i + 700) * 14, (rnd(i + 900) - .5) * 18 - 2], i * 3);
const rainM = new THREE.LineBasicMaterial({ transparent: true, opacity: .2, depthWrite: false }), ashM = new THREE.PointsMaterial({ color: '#8c9690', size: .045, transparent: true, depthWrite: false });
const weather = new THREE.Group(), rain = new THREE.Group(), snow = new THREE.Group();
for (const y of [0, 16]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(drops, 3)); const l = new THREE.LineSegments(g, rainM); l.position.y = y; l.frustumCulled = false; rain.add(l); }
for (const y of [0, 14]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(ash, 3)); const l = new THREE.Points(g, ashM); l.position.y = y; l.frustumCulled = false; snow.add(l); }
weather.add(rain, snow); scene.add(weather);

/* lightning: a slow double pulse at most every few seconds */
const boltG = new THREE.BufferGeometry(); boltG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 6 * 15), 3));
const bolt = new THREE.Mesh(boltG, new THREE.MeshBasicMaterial({ color: '#dcffe9', transparent: true, opacity: 0, side: THREE.DoubleSide, fog: false })); bolt.frustumCulled = false; scene.add(bolt);
let flash = 0, nextBolt = 1.6;
function strike(cx) {
  const p = boltG.attributes.position, side = Math.random() > .5 ? 1 : -1; let x = cx + side * (18 + Math.random() * 34), y = 74, k = 0;
  for (let i = 0; i < 15; i++) { const nx = x + (Math.random() - .5) * 7, ny = y - 5, w = .42 * (1 - i / 17), w2 = .42 * (1 - (i + 1) / 17), z = -72; [[x - w, y], [x + w, y], [nx + w2, ny], [x - w, y], [nx + w2, ny], [nx - w2, ny]].forEach(q => p.setXYZ(k++, q[0], q[1], z)); x = nx; y = ny; }
  p.needsUpdate = true; flash = 1;
}

/* ---------- heroes ---------- */
const suits = [];
// Standard material plus a hard edge light, the look of a figure lit from behind.
function suit(color, rim, rough = .42, metal = .7) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }), u = { rimC: { value: C(rim) }, rimS: { value: 1.5 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rimC; uniform float rimS;').replace('#include <opaque_fragment>', 'outgoingLight += rimC * rimS * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6) * (.45 + .55 * saturate(normal.y * .5 + .5 + abs(normal.x) * .4));\n#include <opaque_fragment>'); };
  suits.push(u); return m;
}
const glow = (c, s = 2.4) => new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(s) });
const UP = V(0, 1, 0);
function limb(g, a, b, r1, r2, m) {
  const d = b.clone().sub(a), l = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), 14), m);
  l.position.copy(a).addScaledVector(d, .5); l.quaternion.setFromUnitVectors(UP, d.normalize()); g.add(l); return l;
}
const add = (g, geo, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.scale.set(sx, sy, sz); k.rotation.set(rx, ry, rz); g.add(k); return k; };
const facet = g => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
const shard = pts => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelThickness: .022, bevelSize: .016, bevelSegments: 1 }); return facet(g); };
const chest = shard([[.012, -.09], [.012, .085], [.15, .11], [.2, .03], [.13, -.085]]), chestL = shard([[-.012, -.09], [-.13, -.085], [-.2, .03], [-.15, .11], [-.012, .085]]);
const helm = facet(new THREE.IcosahedronGeometry(1, 1)), dome = facet(new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI * .5));
const ball = new THREE.SphereGeometry(1, 24, 18), cube = new THREE.BoxGeometry(1, 1, 1);

function human({ accent, bulk = 1, base = '#1b2420', plate = '#38443e', arms, stance = .2 }) {
  const g = new THREE.Group(), cloth = suit(base, accent, .7, .25), armour = suit(plate, accent, .3, .9), light = glow(accent), w = bulk;
  const prof = [[.02, .9], [.155, .93], [.15, 1.03], [.165, 1.12], [.215, 1.26], [.245, 1.38], [.225, 1.47], [.12, 1.54], [.06, 1.58], [.055, 1.65]].map(p => new THREE.Vector2(p[0] * w, p[1]));
  add(g, new THREE.LatheGeometry(prof, 28), cloth, 0, 0, 0, 1.08, 1, .66);
  for (const s of [-1, 1]) {                                     // layered chest, abdomen and leg armour
    add(g, s > 0 ? chest : chestL, armour, 0, 1.375, .115 * w, w * 1.02, 1.05, 1, -.16, s * .3, 0);
    for (let i = 0; i < 3; i++) add(g, cube, armour, s * .052 * w, 1.22 - i * .07, .108 * w - i * .006, .085 * w, .055, .04, .1, s * .22, 0);
    const hip = V(s * .095 * w, .93, 0), knee = V(s * (.12 + stance * .3), .52, .05), foot = V(s * (.12 + stance * .55), .09, -.02);
    limb(g, hip, knee, .098 * w, .072 * w, cloth); limb(g, knee, foot, .074 * w, .05 * w, armour); add(g, helm, armour, knee.x, knee.y, knee.z + .035, .07 * w, .09, .06 * w);
    add(g, cube, armour, foot.x, .045, .05, .11 * w, .09, .27, 0, s * .2, 0); add(g, cube, light, knee.x, knee.y - .13, knee.z + .068 * w, .012, .13, .012);
    for (let i = 0; i < 3; i++) add(g, dome, armour, s * (.27 + i * .035) * w, 1.5 - i * .055, 0, (.145 - i * .012) * w, (.1 - i * .01) * w, (.15 - i * .012) * w, 0, i * .3, s * (-.38 - i * .2));
    const th = hip.clone().lerp(knee, .5); add(g, cube, armour, th.x + s * .03 * w, th.y, th.z + .06 * w, .1 * w, .27, .06, -.1, s * .3, s * .1);
  }
  add(g, cube, armour, 0, .95, .1 * w, .11, .07, .04); add(g, cube, light, 0, 1.3, .15 * w, .008, .2, .01);
  const hands = arms.map(([e, h], i) => { const s = i ? 1 : -1, sh = V(s * .265 * w, 1.45, 0), el = V(...e), ha = V(...h); limb(g, sh, el, .066 * w, .052 * w, cloth); add(g, ball, cloth, el.x, el.y, el.z, .054 * w, .054 * w, .054 * w); limb(g, el, ha, .05 * w, .062 * w, armour); add(g, cube, armour, ha.x, ha.y, ha.z, .095 * w, .105 * w, .1 * w, .2, .4, s * .2); const fa = el.clone().lerp(ha, .45); add(g, dome, armour, fa.x, fa.y, fa.z, .085 * w, .13, .085 * w); return ha; });
  const head = new THREE.Group(); head.position.set(0, 1.745, .012); g.add(head);
  add(head, helm, armour, 0, .005, 0, .1, .128, .115); add(head, cube, armour, 0, -.075, .055, .085, .06, .07, .25);
  g.userData = { head, hands, armour, cloth, light, accent, tick: [] };
  return g;
}
function cape(g, color, accent, wide = .62, long = 1.35) {
  const geo = new THREE.PlaneGeometry(wide, long, 12, 16), m = suit(color, accent, .85, .05); m.side = THREE.DoubleSide;
  const k = new THREE.Mesh(geo, m), p = geo.attributes.position, from = p.array.slice(); k.position.set(0, 1.5 - long / 2, -.13); g.add(k);
  const wave = t => { for (let i = 0; i < p.count; i++) { const x = from[i * 3], y = from[i * 3 + 1], d = .5 - y / long; p.setXYZ(i, x * (1 + d * .75) + d * d * .34 + Math.sin(t * 1.7 + d * 4) * .06 * d, y + d * d * .1, -d * .34 + Math.cos(x / wide * 5) * -.05 - Math.sin(t * 2.3 + d * 6 + x * 5) * .07 * d); } p.needsUpdate = true; geo.computeVertexNormals(); };
  wave(0); g.userData.tick.push(wave);
}

const cast = {};
{ // Mason: a wall of a man, holding torn-up blocks in the air
  const a = '#ffb347', g = human({ accent: a, bulk: 1.5, base: '#2b241c', plate: '#5c4c38', stance: .34, arms: [[[-.66, 1.26, .06], [-.78, 1.6, .3]], [[.66, 1.26, .06], [.78, 1.6, .3]]] }), u = g.userData;
  add(u.head, cube, u.armour, 0, .03, .0, .23, .24, .23); add(u.head, cube, u.light, 0, .025, .118, .15, .022, .01); add(u.head, cube, u.armour, 0, -.085, .03, .2, .07, .2);
  const stone = suit('#574b3e', a, .9, .1), ring = [];
  for (let i = 0; i < 9; i++) { const s = .13 + rnd(i + 60) * .2, b = add(g, cube, stone, 0, 0, 0, s * 1.5, s, s); add(b, cube, u.light, 0, 0, .505, .7, .06, .02); ring.push(b); }
  u.tick.push(t => ring.forEach((b, i) => { const q = i / 9 * 6.283 + t * .28, r = 1.05 + rnd(i) * .3; b.position.set(Math.cos(q) * r, 1.75 + Math.sin(q * 2 + t * .6) * .2 + rnd(i + 5) * .5, Math.sin(q) * .75 - .3); b.rotation.set(t * .3 + i, t * .22 + i * 2, 0); }));
  cast.mason = g;
}
{ // Mapmaker: long coat, broad hat, a living terrain unrolled between the hands
  const a = '#45d9ff', g = human({ accent: a, base: '#14242c', plate: '#2d4854', arms: [[[-.42, 1.2, .16], [-.36, 1.16, .46]], [[.42, 1.2, .16], [.36, 1.16, .46]]] }), u = g.userData;
  cape(g, '#17303b', a, .7, 1.42);
  add(u.head, new THREE.CylinderGeometry(.27, .29, .018, 32), u.cloth, 0, .075, 0, 1, 1, 1, .1); add(u.head, new THREE.CylinderGeometry(.085, .115, .13, 24), u.cloth, 0, .14, -.01); add(u.head, cube, u.light, 0, .0, .1, .12, .014, .02);
  add(g, new THREE.CylinderGeometry(.17, .34, .72, 24, 1, true, .55, 5.2), u.cloth, 0, .68, 0, 1, 1, .8);
  const tg = new THREE.PlaneGeometry(1.25, .72, 30, 18), land = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: C(a).multiplyScalar(1.5), wireframe: true, transparent: true, opacity: .5, depthWrite: false })); land.rotation.x = -1.05; land.position.set(0, 1.18, .72); g.add(land);
  u.tick.push(t => { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (Math.sin(x * 7 + t * .5) * Math.cos(y * 8 - t * .4) + Math.sin(x * 13 - t * .3) * .4) * .075); } p.needsUpdate = true; });
  cast.mapmaker = g;
}
{ // Listener: two great shoulder horns that turn sound into force
  const a = '#b48cff', g = human({ accent: a, bulk: .94, base: '#201a2e', plate: '#463b63', arms: [[[-.44, 1.16, .0], [-.6, .98, .24]], [[.42, 1.5, .16], [.36, 1.72, .42]]] }), u = g.userData;
  cape(g, '#261c3d', a, .5, 1.2);
  const hp = [[.03, 0], [.05, .14], [.09, .28], [.17, .4], [.27, .47]].map(p => new THREE.Vector2(...p)), hg = new THREE.LatheGeometry(hp, 32); u.armour.side = THREE.DoubleSide;
  for (const s of [-1, 1]) { const h = add(g, hg, u.armour, s * .27, 1.52, -.06, 1, 1, 1, .5, 0, s * -.72); add(h, new THREE.TorusGeometry(.27, .009, 8, 48), u.light, 0, .47, 0, 1, 1, 1, Math.PI / 2); add(h, ball, u.light, 0, .2, 0, .035, .035, .035); }
  add(u.head, cube, u.light, 0, .02, .1, .015, .13, .015); add(u.head, cube, u.armour, 0, -.05, .075, .1, .1, .08);
  const waves = [0, 1, 2, 3].map(() => { const k = new THREE.Mesh(new THREE.TorusGeometry(1, .007, 6, 72), new THREE.MeshBasicMaterial({ color: C(a).multiplyScalar(2), transparent: true, depthWrite: false })); k.position.set(.36, 1.72, .46); g.add(k); return k; });
  u.tick.push(t => waves.forEach((k, i) => { const q = (t * .3 + i / 4) % 1; k.scale.setScalar(.08 + q * 1.15); k.material.opacity = (1 - q) * .75; k.position.z = .46 + q * .3; }));
  cast.listener = g;
}
{ // Interpreter: half person, half living network
  const a = '#ff6fae', g = human({ accent: a, base: '#2a1722', plate: '#5a3447', arms: [[[-.44, 1.17, .04], [-.5, .9, .18]], [[.5, 1.36, .14], [.74, 1.5, .4]]] }), u = g.userData;
  add(u.head, cube, u.light, -.035, .015, .1, .045, .018, .02);
  const pts = [], n = 130; for (let i = 0; i < n; i++) { const q = rnd(i) * 6.283, y = .2 + rnd(i + 200) * 1.75, r = .14 + rnd(i + 300) * .3; pts.push(V(.2 + Math.abs(Math.cos(q)) * r * 1.5, y, Math.sin(q) * r)); }
  const seg = []; pts.forEach((p, i) => pts.forEach((q, j) => { if (j > i && p.distanceTo(q) < .24) seg.push(p, q); }));
  const net = new THREE.Group(); net.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: C(a).multiplyScalar(1.6), transparent: true, opacity: .5 })), new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), new THREE.PointsMaterial({ color: C(a).multiplyScalar(2.4), size: .035 }))); g.add(net);
  const core = add(g, new THREE.IcosahedronGeometry(.13, 1), new THREE.MeshBasicMaterial({ color: C(a).multiplyScalar(2), wireframe: true }), .76, 1.66, .44);
  u.tick.push(t => { net.position.y = Math.sin(t * .9) * .025; net.rotation.y = Math.sin(t * .4) * .09; core.rotation.set(t * .7, t, 0); core.scale.setScalar(1 + Math.sin(t * 2.2) * .1); });
  cast.interpreter = g;
}
{ // Lamplighter: a lantern for a head, a keeper's long pale coat
  const a = '#ffe08a', g = human({ accent: a, base: '#5d5546', plate: '#8a7d62', arms: [[[-.4, 1.17, .1], [-.3, 1.0, .3]], [[.44, 1.34, .2], [.56, 1.42, .46]]] }), u = g.userData;
  add(g, new THREE.CylinderGeometry(.17, .4, .84, 9, 1, true, .5, 5.3), suit('#6f6650', a, .9, .05), 0, .62, 0, 1, 1, .85).material.side = THREE.DoubleSide;
  add(g, new THREE.CylinderGeometry(.13, .24, .13, 9, 1, true), u.cloth, 0, 1.56, 0, 1, 1, .85).material.side = THREE.DoubleSide;
  u.head.clear(); const frame6 = new THREE.CylinderGeometry(.125, .1, .03, 6);
  add(u.head, frame6, u.armour, 0, -.09, 0); add(u.head, frame6, u.armour, 0, .15, 0); add(u.head, new THREE.ConeGeometry(.17, .13, 6), u.armour, 0, .23, 0); add(u.head, new THREE.TorusGeometry(.035, .009, 8, 20), u.armour, 0, .325, 0);
  for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283; add(u.head, cube, u.armour, Math.cos(q) * .108, .03, Math.sin(q) * .108, .014, .23, .014); }
  const flame = add(u.head, ball, glow(a, 3.2), 0, .02, 0, .04, .075, .04); u.tick.push(t => flame.scale.set(.04 + Math.sin(t * 7) * .004, .075 + Math.sin(t * 5.3) * .009, .04));
  limb(g, V(.56, .05, .46), V(.56, 2.15, .46), .018, .018, u.armour); add(g, new THREE.TorusGeometry(.17, .016, 10, 40, 4.4), u.armour, .56, 2.3, .46, 1, 1, 1, 0, 0, -1.2);
  const lamp = add(g, new THREE.OctahedronGeometry(.1, 0), glow(a, 5), .56, 2.3, .46, .8, 1.25, .8);
  const fc = document.createElement('canvas'); fc.width = 1; fc.height = 64; const fx = fc.getContext('2d'), fg = fx.createLinearGradient(0, 0, 0, 64); fg.addColorStop(0, '#fff'); fg.addColorStop(.35, '#666'); fg.addColorStop(1, '#000'); fx.fillStyle = fg; fx.fillRect(0, 0, 1, 64);
  const ray = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 40, 1, true), new THREE.MeshBasicMaterial({ color: a, transparent: true, alphaMap: new THREE.CanvasTexture(fc), side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); ray.position.set(.56, 1.0, .46); g.add(ray); u.ray = ray;
  u.tick.push(t => { lamp.rotation.y = t * .8; lamp.position.y = 2.3 + Math.sin(t * 1.4) * .015; });
  cast.lamplighter = g;
}
{ // Smith: a furnace on the back, molten fists
  const a = '#ff6a2b', g = human({ accent: a, bulk: 1.2, base: '#281a15', plate: '#57392c', stance: .28, arms: [[[-.52, 1.18, .1], [-.42, 1.12, .44]], [[.56, 1.3, .06], [.62, 1.62, .24]]] }), u = g.userData;
  add(u.head, cube, u.armour, 0, -.03, .07, .15, .14, .1); for (const y of [-.06, -.03, 0]) add(u.head, cube, u.light, 0, y + .03, .122, .1, .009, .01);
  add(g, new THREE.CylinderGeometry(.2, .24, .5, 20), u.armour, 0, 1.38, -.28); for (const s of [-1, 1]) { add(g, new THREE.CylinderGeometry(.045, .055, .5, 14), u.armour, s * .13, 1.78, -.3); add(g, ball, u.light, s * .13, 2.03, -.3, .035, .02, .035); }
  u.hands.forEach(h => { add(g, cube, u.armour, h.x, h.y, h.z, .2, .2, .21, .2, .3, .1); for (const k of [-1, 0, 1]) add(g, cube, u.light, h.x + k * .055, h.y, h.z + .108, .02, .13, .02); });
  const n = 90, sp = new Float32Array(n * 3), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: C(a).multiplyScalar(4), size: .028 })); sparks.frustumCulled = false; g.add(sparks);
  u.tick.push(t => { for (let i = 0; i < n; i++) { const q = (t * (.35 + rnd(i) * .4) + rnd(i + 30)) % 1, h = u.hands[i % 2]; sp[i * 3] = h.x + (rnd(i + 60) - .5) * q * 1.3; sp[i * 3 + 1] = h.y + q * 1.15 - q * q * .5; sp[i * 3 + 2] = h.z + (rnd(i + 90) - .5) * q; } sg.attributes.position.needsUpdate = true; });
  cast.smith = g;
}
const ORDER = ['mason', 'mapmaker', 'listener', 'interpreter', 'smith', 'lamplighter'], TEAM = { listener: -2.55, mapmaker: -1.55, mason: -.42, smith: .72, interpreter: 1.62, lamplighter: 2.45 };
const solo = {}; ORDER.forEach((n, i) => { solo[n] = (i - 2.5) * 17; scene.add(cast[n]); });

/* one shot per section */
const at = n => ({ who: n, x: solo[n], cam: [.75, .62, 4.5], look: [.0, 1.2, 0] });
const SHOT = {
  open: { x: 0, cam: [0, 2, 15], look: [0, 19, -50], off: -.2, fov: 50 }, team: { x: 0, cam: [0, .55, 7.1], look: [0, 1.75, 0], team: 1, off: 0, fov: 44 },
  mason: { ...at('mason'), cam: [.8, .5, 5], off: .25 }, mapmaker: { ...at('mapmaker'), cam: [-.7, .75, 4.3], off: .25 }, listener: { ...at('listener'), cam: [.9, .6, 4.5], off: .25 }, interpreter: { ...at('interpreter'), cam: [-.4, .7, 4.4], look: [.22, 1.2, 0], off: .25 },
  smith: { ...at('smith'), cam: [.8, .55, 4.6], off: .25 }, lamplighter: { ...at('lamplighter'), cam: [-.7, .6, 5], look: [.1, 1.4, 0], off: -.24, end: 1 },
};
const stops = [...document.querySelectorAll('[data-shot]')].map(el => ({ el, s: SHOT[el.dataset.shot] }));
const cur = { cam: V(0, 2, 15), look: V(0, 14, -50), off: -.2, up: 0, team: 0, end: 0, fov: 46, first: true };
function wanted() {
  const mid = innerHeight / 2, c = stops.map(k => { const r = k.el.getBoundingClientRect(); return { a: Math.min(r.top + innerHeight / 2, r.bottom), b: Math.max(r.bottom - innerHeight / 2, r.top) }; });
  let i = 0; while (i < stops.length - 1 && c[i + 1].a <= mid) i++;
  const A = stops[i].s, n = stops[i + 1], B = n ? n.s : A, t = n ? ease(clamp(((mid - c[i].b) / Math.max(1, c[i + 1].a - c[i].b) - .15) / .7)) : 0, L = (p, q) => p + (q - p) * t, sm = small();
  const far = s => sm ? (s.team ? 2.35 : s === SHOT.open ? 1 : 1.32) : innerWidth / innerHeight < 1.5 && s.team ? 1.2 : 1;
  const pc = s => V(s.x + s.cam[0], s.cam[1], s.cam[2] * far(s)), pl = s => V(s.x + s.look[0], s.look[1], s.look[2]);
  return { cam: pc(A).lerp(pc(B), t), look: pl(A).lerp(pl(B), t), off: sm ? 0 : L(A.off, B.off), up: sm ? L(A === SHOT.open ? -.02 : .2, B === SHOT.open ? -.02 : .2) : L(A.team ? .1 : 0, B.team ? .1 : 0), team: L(A.team || 0, B.team || 0), end: L(A.end || 0, B.end || 0), fov: L(A.fov || 38, B.fov || 38), who: (t < .5 ? A : B).who };
}

let composer, bloom, W = 0, H = 0;
function size() {
  W = innerWidth; H = innerHeight; const dpr = Math.min(devicePixelRatio || 1, small() ? 1.4 : 1.6);
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); camera.aspect = W / H;
  if (!composer) { composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .6, .55, .8); composer.addPass(bloom); composer.addPass(new OutputPass()); }
  composer.setPixelRatio(dpr); composer.setSize(W, H);
}

const tmp = C(0), hot = C('#c8ffdc'), pit = C('#08703c');
function paint() {
  mix('fog', scene.fog.color); scene.fog.density = .014 - world * .0065; mix('top', skyU.top.value); skyU.low.value.copy(scene.fog.color); mix('glow', skyU.glow.value); skyU.w.value = world;
  mix('ground', groundM.color); mix('city', cityM.color); cityM.emissiveIntensity = (1 - world) * .55; mix('city', rubbleM.color); mix('body', bodyM.color);
  eyeM.color.copy(hot).multiplyScalar(2.2).lerp(pit, world); mix('key', key.color); mix('fill', hemi.groundColor); mix('key', hemi.color); hemi.intensity = .5 + world * 1.7; key.intensity = 3 + world * .4; front.intensity = .75 + world * 1.2;
  rain.visible = world < .5; snow.visible = !rain.visible; statues.visible = world > .5; rainM.color.copy(hot); bloom.strength = .62 * (1 - world); bloom.enabled = world < .9;
  suits.forEach(u => { u.rimS.value = 1.5 - world * 1.15; }); const r = cast.lamplighter.userData.ray; r.material.opacity = .2 * (1 - world);
}

const clock = new THREE.Clock(); let t = 0, raf = 0, rise = still.matches ? 1 : 0, lastFall = -1;
function frame() {
  raf = 0; const dt = Math.min(clock.getDelta(), .05); if (!still.matches) t += dt;
  const w = wanted(), k = cur.first || still.matches ? 1 : 1 - Math.exp(-dt * 4.2); cur.first = false;
  cur.cam.lerp(w.cam, k); cur.look.lerp(w.look, k); for (const f of ['off', 'up', 'team', 'end', 'fov']) cur[f] += (w[f] - cur[f]) * k;
  rise = Math.min(1, rise + dt * .42); const up = 1 - Math.pow(1 - rise, 3), shake = still.matches ? 0 : (1 - up) * .16;
  camera.position.copy(cur.cam); camera.position.x += Math.sin(t * .35) * .05 + Math.sin(t * 41) * shake; camera.position.y += Math.sin(t * .5) * .03 + Math.cos(t * 37) * shake;
  camera.fov = cur.fov; camera.lookAt(cur.look); camera.setViewOffset(W, H, cur.off * W, cur.up * H, W, H);
  // He is so far away, and so large, that he follows you across the city.
  giant.position.x = cur.cam.x * .96; giant.position.y = -5 - (1 - up) * 62; statues.position.x = cur.cam.x * .8; sky.position.x = cur.cam.x; weather.position.x = cur.cam.x; key.position.x = cur.cam.x - 6; key.target.position.set(cur.cam.x, 1, 0); front.position.x = cur.cam.x + 5; front.target.position.set(cur.cam.x, 1, 0);
  const fall = clamp((cur.end - .35) / .65); if (!still.matches || fall !== lastFall) { pose(flesh, bits, t, fall); pose(sight, eyes, t, fall); lastFall = fall; }
  ORDER.forEach(n => { const g = cast[n], x = solo[n] + (TEAM[n] - solo[n]) * ease(clamp(cur.team)); g.position.set(x, 0, cur.team > .5 ? -Math.abs(TEAM[n]) * .22 : 0); g.rotation.y = cur.team > .5 ? -TEAM[n] * .09 : 0; g.visible = Math.abs(x - cur.cam.x) < 9 && (cur.cam.z < 13.5 || cur.team > .3); if (g.visible) g.userData.tick.forEach(f => f(t)); });
  if (w.who) { const g = cast[w.who]; power.color.set(g.userData.accent); power.position.set(g.position.x + .4, 1.9, 1.5); } power.intensity += ((w.who ? 9 : 0) - power.intensity) * k;
  if (!still.matches) {
    rain.children.forEach((l, i) => { l.position.y = i * 16 - (t * 15) % 16; }); snow.children.forEach((l, i) => { l.position.y = i * 14 - (t * .45) % 14; });
    if (world < .5 && t > nextBolt) { strike(cur.cam.x); nextBolt = t + 5 + Math.random() * 6; }
    flash *= Math.exp(-dt * 3.2);
  }
  bolt.material.opacity = flash * (1 - world); skyU.flash.value = flash * (1 - world) * .7; skyU.t.value = t; key.intensity = 3 + world * .4 + flash * 5;
  composer.render();
  if (!still.matches && !document.hidden) raf = requestAnimationFrame(frame);
}
const go = () => { if (!raf) raf = requestAnimationFrame(frame); };
size(); paint(); go(); root.classList.add('has-3d');
addEventListener('resize', () => { size(); go(); }); addEventListener('scroll', go, { passive: true }); document.addEventListener('visibilitychange', () => { clock.getDelta(); go(); });
still.addEventListener('change', go);
new MutationObserver(() => { const to = root.dataset.world === 'fallen' ? 1 : 0, from = world, t0 = performance.now(); if (still.matches) { world = to; paint(); go(); return; } (function step(n) { const q = clamp((n - t0) / 900); world = from + (to - from) * ease(q); paint(); if (q < 1) requestAnimationFrame(step); })(t0); }).observe(root, { attributes: true, attributeFilter: ['data-world'] });
