// 綠蠵龜：程序化模型、動作與行為（覓食→巡游→上浮換氣→下潛）
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, sea, rng, waveAt, clamp, lerp, part } from './shared.js';
import { heightAt } from './terrain.js';

function shellTex() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = rng(12);
  g.fillStyle = '#cbb271'; g.fillRect(0, 0, S, S);
  const plate = (pts) => {
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    g.save(); g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](cx + (p[0] - cx) * .955, cy + (p[1] - cy) * .955)); g.closePath(); g.clip();
    const gr = g.createRadialGradient(cx, cy + 14, 4, cx, cy, 86); gr.addColorStop(0, '#8d6a35'); gr.addColorStop(.6, '#5b4a27'); gr.addColorStop(1, '#3a3a22'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) { const a = r() * 6.28; g.strokeStyle = i % 2 ? 'rgba(205,168,92,.45)' : 'rgba(36,30,16,.4)'; g.lineWidth = 1.5 + r() * 4; g.beginPath(); g.moveTo(cx, cy + 14); g.lineTo(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110); g.stroke(); }
    g.restore();
  };
  const v = [44, 130, 218, 306, 392, 470];
  for (let i = 0; i < 5; i++) { const a = v[i], b = v[i + 1], m = (a + b) / 2, w = 44 - Math.abs(i - 2) * 3; plate([[256 - w * .7, a], [256 + w * .7, a], [256 + w * 1.35, m], [256 + w * .7, b], [256 - w * .7, b], [256 - w * 1.35, m]]); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = v[i] + 42, b = v[i + 1] + 42, X = (x) => 256 + s * x; plate([[X(58), a], [X(33), (a + b) / 2 - 6], [X(33), (a + b) / 2 + 8], [X(58), b], [X(176 - i * 9), b + 16 - i * 8], [X(184 - i * 7), a + 8 - i * 6]]); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + .13, b = a + .24; plate([[256 + Math.cos(a) * 196, 256 + Math.sin(a) * 214], [256 + Math.cos(b) * 196, 256 + Math.sin(b) * 214], [256 + Math.cos(b) * 250, 256 + Math.sin(b) * 252], [256 + Math.cos(a) * 250, 256 + Math.sin(a) * 252]]); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function skinTex() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = rng(5);
  g.fillStyle = '#e0d29c'; g.fillRect(0, 0, S, S);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const x = (i + (j % 2) * .5) * 21.5 + r() * 4, y = j * 21.5 + r() * 4; g.fillStyle = ['#5f5a34', '#6d5c33', '#4b4a2c', '#77673b'][r() * 4 | 0]; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + .3, R = 9 + r() * 2.5; g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flipper(len, w0, sweep, n = 9) { // 沿 +x 伸出、向後（-z）掃掠的鰭肢
  const P = [], V = [], I = [], ring = 8;
  for (let i = 0; i <= n; i++) { const u = i / n, w = w0 * Math.pow(Math.sin(Math.PI * (.2 + .8 * Math.pow(1 - u, .8)) * .62 + .1), .9) * (1 - .55 * u * u) * (i === n ? .25 : 1), th = .055 * (1 - u * .8) + .006, cz = -sweep * u * u;
    for (let k = 0; k < ring; k++) { const a = k / ring * 6.283; P.push(u * len, Math.sin(a) * th, cz + Math.cos(a) * w); V.push(u * 1.6, k / ring); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < ring; k++) { const a = i * ring + k, b = i * ring + (k + 1) % ring; I.push(a, b, a + ring, b, b + ring, a + ring); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
let G;
function assets() {
  if (G) return G;
  const shape = (g, sy) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 - .3 * Math.max(0, -z) ** 1.6 - .06 * Math.max(0, z); uv.setXY(i, .5 + x * .49, .5 - z * .49); p.setXYZ(i, x * .43 * k, y * sy + (1 - Math.abs(y)) * .02, z * .54); } g.computeVertexNormals(); return g; };
  const skin = sea(new THREE.MeshStandardMaterial({ map: skinTex(), roughness: .7 }));
  G = {
    top: shape(new THREE.SphereGeometry(1, 28, 12, 0, 6.2832, 0, 1.62), .23), bot: shape(new THREE.SphereGeometry(1, 20, 6, 0, 6.2832, 1.56, 1.59), .1),
    head: new THREE.SphereGeometry(.125, 16, 12).scale(.88, .84, 1.28), neck: new THREE.CylinderGeometry(.085, .13, .26, 10).rotateX(Math.PI / 2),
    beak: new THREE.SphereGeometry(.07, 10, 8).scale(.85, .75, 1), eye: new THREE.SphereGeometry(.024, 8, 8),
    ff: flipper(.72, .15, .34), hf: flipper(.34, .13, .16, 6), tail: new THREE.ConeGeometry(.04, .16, 7).rotateX(-Math.PI / 2),
    mShell: sea(new THREE.MeshStandardMaterial({ map: shellTex(), roughness: .42 })), mBot: sea(new THREE.MeshStandardMaterial({ color: 0xeadfb4, roughness: .7 })),
    skin, mBeak: sea(new THREE.MeshStandardMaterial({ color: 0xb9a56a, roughness: .6 })), mEye: new THREE.MeshStandardMaterial({ color: 0x0b0a08, roughness: .15 }),
  };
  return G;
}
export function turtleModel(s = 1) {
  const a = assets(), g = new THREE.Group(), body = new THREE.Group(), M = (geo, m, p) => { const x = new THREE.Mesh(geo, m); if (p) x.position.set(...p); x.castShadow = true; return x; };
  body.add(M(a.top, a.mShell), M(a.bot, a.mBot), M(a.tail, a.skin, [0, -.02, -.56]));
  const hp = new THREE.Group(); hp.position.set(0, .02, .48); hp.add(M(a.neck, a.skin, [0, 0, .06]), M(a.head, a.skin, [0, .025, .24]), M(a.beak, a.mBeak, [0, -.008, .355]), M(a.eye, a.mEye, [.098, .05, .29]), M(a.eye, a.mEye, [-.098, .05, .29])); body.add(hp);
  const L = {}; for (const [k, geo, x, z, sx] of [['fl', a.ff, .3, .3, 1], ['fr', a.ff, -.3, .3, -1], ['hl', a.hf, .24, -.4, 1], ['hr', a.hf, -.24, -.4, -1]]) {
    const pv = new THREE.Group(); pv.position.set(x, -.01, z); const m = M(geo, a.skin); if (sx < 0) { m.rotation.z = Math.PI; } pv.add(m); body.add(pv); L[k] = pv; }
  g.add(body); g.scale.setScalar(s); g.userData = { body, head: hp, L }; return g;
}
export function animTurtle(g, ph, amp = 1, headDip = 0) {
  const { L, head, body } = g.userData, f = Math.sin(ph), q = Math.cos(ph);
  L.fl.rotation.set(-.25 * q * amp, -.15 + .25 * q * amp, .62 * f * amp); L.fr.rotation.set(-.25 * q * amp, .15 - .25 * q * amp, -.62 * f * amp);
  L.hl.rotation.set(0, -.75 + .12 * q * amp, .14 * f * amp); L.hr.rotation.set(0, .75 - .12 * q * amp, -.14 * f * amp);
  body.position.y = -.05 * f * amp; head.rotation.x = headDip + .04 * q;
}

const v = new THREE.Vector3(), q0 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), O = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class Turtle {
  constructor(home, i, onBreath) {
    this.g = turtleModel(.82 + (i * 37 % 10) * .035); this.home = home; this.r = rng(i * 91 + 7); this.onBreath = onBreath; this.id = i;
    this.p = this.g.position; this.pick(); this.p.copy(this.t); this.state = i % 2 ? 'cruise' : 'graze'; this.timer = 4 + this.r() * 8; this.air = 14 + this.r() * 40; this.ph = this.r() * 6; this.speed = 0; this.dir = new THREE.Vector3(0, 0, 1); this.pick();
    this.name = ['海苔', '豆花', '阿浪', '小礁', '芒果', '月光', '貝貝', '阿琉', '砂糖', '海風', '珊珊', '綠豆', '小潮', '花生'][i % 14];
  }
  pick() { for (let k = 0; k < 24; k++) { const a = this.r() * 6.283, d = Math.sqrt(this.r()) * this.home.r, x = this.home.x + Math.cos(a) * d, z = this.home.z + Math.sin(a) * d, h = heightAt(x, z); if (h < -1.7) { this.t = new THREE.Vector3(x, h + .35 + (this.r() < .6 ? 0 : this.r() * 1.8), z); return; } } this.t = new THREE.Vector3(this.home.x, heightAt(this.home.x, this.home.z) + .7, this.home.z); }
  update(dt) {
    if (this.ctrl) { this.ctrl(this, dt); return; }
    const surf = waveAt(this.p.x, this.p.z); this.air -= dt; let sp = .55, dip = 0;
    if (this.air < 0 && this.state !== 'up' && this.state !== 'breathe') { this.state = 'up'; v.copy(this.dir).setY(0).normalize(); this.t = new THREE.Vector3(this.p.x + v.x * 3, 0, this.p.z + v.z * 3); }
    if (this.state === 'up') { this.t.y = surf - .05; sp = .75; if (this.p.y > surf - .3) { this.state = 'breathe'; this.timer = 3.4; this.onBreath?.(this); } }
    else if (this.state === 'breathe') { sp = .12; dip = -.55; this.t.y = surf - .06; this.t.x += this.dir.x * dt * .3; this.t.z += this.dir.z * dt * .3; this.timer -= dt; if (this.timer < 0) { this.air = 38 + this.r() * 40; this.state = 'cruise'; this.pick(); } }
    else if (this.state === 'graze') { sp = .05; dip = .45 + .18 * Math.sin(this.ph * 3); this.timer -= dt; if (this.timer < 0) { this.state = 'cruise'; this.pick(); } }
    else if (this.p.distanceTo(this.t) < .7) { this.state = 'graze'; this.timer = 7 + this.r() * 12; }
    this.steer(dt, sp, dip);
  }
  steer(dt, sp, dip = 0) {
    v.copy(this.t).sub(this.p); const l = v.length(); if (l > .02) v.divideScalar(l);
    this.dir.lerp(v, clamp(dt * 1.3, 0, 1)); if (this.dir.lengthSq() < 1e-4) this.dir.set(0, 0, 1); this.dir.normalize(); this.speed = lerp(this.speed, sp, clamp(dt * 1.5, 0, 1));
    this.p.addScaledVector(this.dir, this.speed * dt); if (l < 3 && this.state === 'breathe') this.p.y = lerp(this.p.y, this.t.y, clamp(dt * 2, 0, 1));
    const lo = heightAt(this.p.x, this.p.z) + .28, hi = waveAt(this.p.x, this.p.z) - .06; this.p.y = clamp(this.p.y, Math.min(lo, hi), hi);
    v.copy(this.dir); v.y = clamp(v.y, -.6, .6) * (this.state === 'graze' ? .3 : 1); m4.lookAt(v, O, UP); q0.setFromRotationMatrix(m4); this.g.quaternion.slerp(q0, clamp(dt * 2.5, 0, 1));
    const rate = this.state === 'graze' ? .7 : 1.4 + this.speed * 1.6; this.ph += dt * rate; animTurtle(this.g, this.ph, this.state === 'graze' ? .22 : this.state === 'breathe' ? .4 : clamp(.45 + this.speed * .6, 0, 1.2), dip);
  }
}
export function hatchlingGeo() {
  return mergeGeometries([part(new THREE.SphereGeometry(.5, 10, 6), 0x2b3336, [0, .16, 0], [0, 0, 0], [.72, .42, 1]), part(new THREE.SphereGeometry(.2, 8, 6), 0x3a4346, [0, .18, .55]),
    part(new THREE.SphereGeometry(.4, 8, 4), 0xbfc4bd, [.5, .08, .22], [0, .5, 0], [1.1, .12, .32]), part(new THREE.SphereGeometry(.4, 8, 4), 0xbfc4bd, [-.5, .08, .22], [0, -.5, 0], [1.1, .12, .32])]);
}
