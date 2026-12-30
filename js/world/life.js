// 珊瑚、海藻、魚群、水中懸浮物、水母與換氣漣漪
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, sea, rng, part, paint, noise, waveAt } from './shared.js';
import { heightAt, sdAt } from './terrain.js';

const X = new THREE.Object3D(), C = new THREE.Color();
function branch(seed) {
  const r = rng(seed), P = []; const grow = (p, d, l, w, k) => {
    const e = p.clone().addScaledVector(d, l), g = new THREE.CylinderGeometry(w * .72, w, l, 5, 1); g.translate(0, l / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); P.push(part(g, k ? 0xffffff : 0xf3f3f3, p.toArray()));
    if (k <= 0) { P.push(part(new THREE.IcosahedronGeometry(w * .8, 0), 0xffffff, e.toArray())); return; }
    for (let i = 0; i < 3; i++) grow(e, d.clone().add(new THREE.Vector3(r() - .5, .15, r() - .5).multiplyScalar(1.5)).normalize(), l * .72, w * .72, k - 1); };
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(); grow(new THREE.Vector3(0, -.05, 0), new THREE.Vector3(Math.cos(a) * .6, 1, Math.sin(a) * .6).normalize(), .3, .07, 1); }
  return mergeGeometries(P);
}
function brain() { const g = new THREE.SphereGeometry(.5, 30, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .09 * Math.sin(noise(x * 7 + 5, z * 7 + y * 6) * 16); p.setXYZ(i, x * k, Math.max(-.1, y * k * .72), z * k); } g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, 0xffffff); }
function table() { const P = [part(new THREE.CylinderGeometry(.07, .13, .34, 7), 0xcccccc, [0, .14, 0])]; for (const [y, r, x] of [[.33, .62, 0], [.47, .4, .12]]) { const g = new THREE.CylinderGeometry(r, r * .82, .05, 18, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .13 * Math.sin(a * 5 + y * 9); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } P.push(part(g, 0xffffff, [x, y, 0])); } return mergeGeometries(P); }
function fan() { const P = []; for (let i = 0; i < 11; i++) { const a = (i / 10 - .5) * 2.2; P.push(part(new THREE.CylinderGeometry(.012, .03, .8, 4).translate(0, .4, 0), 0xffffff, [0, 0, 0], [0, 0, a])); } for (let k = 1; k < 4; k++) P.push(part(new THREE.TorusGeometry(k * .22, .014, 4, 16, 2.1).rotateZ(Math.PI / 2 - 1.05), 0xffffff)); return mergeGeometries(P); }
function weed() { const P = []; for (let b = 0; b < 4; b++) { const g = new THREE.PlaneGeometry(.13, 1, 1, 7).translate(0, .5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * .7) + Math.sin(y * 6 + b * 2) * .07 + (b - 1.5) * .09); p.setZ(i, Math.cos(y * 5 + b) * .06); } g.applyMatrix4(new THREE.Matrix4().makeRotationY(b * 1.3)); g.computeVertexNormals(); g.deleteAttribute('uv'); P.push(paint(g.toNonIndexed(), b % 2 ? 0xffffff : 0xd6e0b4)); } return mergeGeometries(P); }
function fishGeo(bands) { const g = new THREE.SphereGeometry(.5, 14, 10).scale(.22, .5, 1).toNonIndexed(), p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const z = p.getZ(i); C.set(bands[0]); for (const [z0, z1, c] of bands.slice(1)) if (z > z0 && z < z1) C.set(c); C.multiplyScalar(p.getY(i) < -.05 ? 1.15 : .92).toArray(a, i * 3); } g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  const t = new THREE.CircleGeometry(.27, 3).rotateY(Math.PI / 2).scale(1, 1.25, .9), f = new THREE.CircleGeometry(.2, 3).rotateY(Math.PI / 2);
  return mergeGeometries([g, part(t, bands[0], [0, 0, -.56]), part(f, bands[0], [0, .4, -.05]), part(new THREE.SphereGeometry(.035, 6, 5), 0x111111, [.085, .08, .33]), part(new THREE.SphereGeometry(.035, 6, 5), 0x111111, [-.085, .08, .33])]); }

export class Reef {
  constructor(sites, lite) {
    this.group = new THREE.Group(); this.sites = [];
    const cm = sea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), { coral: 1 }), wm = sea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide }), { sway: .3 }), rm = sea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })), fm = sea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, side: THREE.DoubleSide }), { fish: 1 });
    const corals = [[branch(3), [0xd98a5b, 0xb46fae, 0xe0b35d, 0x8fa8e6], 1.05], [brain(), [0x9fae58, 0xc98c5a, 0x7fa58a], .9], [table(), [0xb98a63, 0xd9b36a, 0xd58c8c], .72], [fan(), [0xd6455d, 0xe68a3c, 0xb45fc4], .7]];
    const weeds = [weed(), [0x7f8f2d, 0x5f7a2a, 0x9c7b33, 0x4c8a4a]], rocks = new THREE.IcosahedronGeometry(.6, 1).toNonIndexed(); rocks.deleteAttribute('uv'); paint(rocks, 0x9b917b);
    const fishes = [fishGeo([0xf6cf3a, [.28, .37, 0x1b1b1b], [-.45, -.3, 0x1b1b1b]]), fishGeo([0x2c7fe0, [-.5, -.22, 0xf3d64a]]), fishGeo([0xf4f0dc, [.18, .3, 0x222222], [-.12, .02, 0x222222], [-.4, -.28, 0x222222]])], parrot = fishGeo([0x2fa58f, [.3, .5, 0xe07f9a], [-.5, -.3, 0x6fd0c0]]);
    const q = lite ? .5 : 1;
    sites.forEach((s, si) => {
      const g = new THREE.Group(), r = rng(si * 77 + 5);
      const scatter = (geo, mat, n, cols, base, R, minD, y0 = 0) => {
        const im = new THREE.InstancedMesh(geo, mat, n); let k = 0;
        for (let t = 0; t < n * 6 && k < n; t++) { const a = r() * 6.283, d = Math.pow(r(), .6) * R, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, h = heightAt(x, z); if (h > minD || (cols && noise(x * .5 + si, z * .5) < .3)) continue; const sc = base * (.55 + r() * .9);
          X.position.set(x, h - .05 + y0, z); X.rotation.set(0, r() * 6.283, 0); X.scale.set(sc, sc * (.8 + r() * .5), sc); X.updateMatrix(); im.setMatrixAt(k, X.matrix); im.setColorAt(k, C.set(cols ? cols[r() * cols.length | 0] : 0xffffff)); k++; }
        im.count = k; im.computeBoundingSphere(); g.add(im); return im;
      };
      corals.forEach(([geo, cols, b], i) => scatter(geo, cm, Math.round([70, 40, 20, 20][i] * q), cols, b, 15, -1.3));
      scatter(weeds[0], wm, Math.round(300 * q), weeds[1], .8, 17, -.9); scatter(rocks, rm, Math.round(26 * q), null, 1, 17, -1);
      const schools = fishes.map((geo, i) => this.school(geo, fm, Math.round(26 * q), .2 + i * .03, s, r, g)); schools.push(this.school(parrot, fm, 7, .46, s, r, g));
      this.group.add(g); this.sites.push({ g, s, schools });
    });
  }
  school(geo, mat, n, size, s, r, g) {
    const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; g.add(im);
    const o = []; for (let i = 0; i < n; i++) o.push([(r() - .5) * 2.4, (r() - .5) * 1.1, (r() - .5) * 2.4, r() * 6, .8 + r() * .4]);
    return { im, o, size, a: r() * 6, R: 3 + r() * 5, y: -.9 - r() * 1.2, w: (.1 + r() * .1) * (r() > .5 ? 1 : -1), s };
  }
  update(dt, t, cam) {
    for (const { g, s, schools } of this.sites) {
      g.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < 62; if (!g.visible) continue;
      for (const f of schools) { f.a += dt * f.w; const n = f.o.length; for (let i = 0; i < n; i++) { const o = f.o[i], a = f.a + o[0] * .12, R = f.R + o[2] * .55 + Math.sin(t * .5 + o[3]) * .25; let x = s.x + Math.cos(a) * R, z = s.z + Math.sin(a) * R; const bot = heightAt(x, z) + .5, y = Math.min(U.uTide.value - .4, Math.max(bot, s.y + 1.6 + f.y + o[1] + Math.sin(t * .7 + o[3]) * .15)); const d = f.w > 0 ? 1 : -1; X.position.set(x, y, z); X.rotation.set(0, Math.atan2(-Math.sin(a) * d, Math.cos(a) * d) + Math.sin(t + o[3]) * .15, 0); X.scale.setScalar(bot > U.uTide.value - .5 ? 0 : f.size * o[4]); X.updateMatrix(); f.im.setMatrixAt(i, X.matrix); } f.im.instanceMatrix.needsUpdate = true; }
    }
  }
}

function dot() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 2, 32, 32, 30); a.addColorStop(0, 'rgba(255,255,255,.9)'); a.addColorStop(.4, 'rgba(255,255,255,.35)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
export class Snow { // 鏡頭周圍的懸浮微粒、氣泡與光束
  constructor() {
    this.group = new THREE.Group(); const n = 420, p = new Float32Array(n * 3), r = rng(9); for (let i = 0; i < n * 3; i++) p[i] = (r() - .5) * 18; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.tex = dot();
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: this.tex, size: .055, transparent: true, opacity: .65, depthWrite: false, color: 0xd8fff4 })); this.pts.frustumCulled = false; this.group.add(this.pts);
    this.rays = new THREE.Group(); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying vec2 vU;varying float vI;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vI=modelMatrix[3].x*3.1+modelMatrix[3].z;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'uniform float uTime,uDay;varying vec2 vU;varying float vI;void main(){float e=pow(sin(vU.x*3.1416),2.);gl_FragColor=vec4(.6,1.,.92,e*pow(vU.y,1.4)*(.5+.5*sin(uTime*.5+vI))*.17*uDay);}' });
    for (let i = 0; i < 9; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(.8 + r() * 1.6, 9).translate(0, -4.5, 0), m); q.position.set((r() - .5) * 20, 0, (r() - .5) * 20); q.rotation.z = .3; q.userData.o = q.position.clone(); this.rays.add(q); } this.group.add(this.rays);
    this.rings = []; for (let i = 0; i < 6; i++) { const q = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); q.renderOrder = 7; q.userData.t = 9; this.rings.push(q); }
  }
  ripple(p) { const r = this.rings.find((q) => q.userData.t > 2.4); if (r) { r.userData.t = 0; r.position.set(p.x, U.uTide.value + .09, p.z); } }
  update(dt, t, cam, under) {
    for (const q of this.rings) { q.userData.t += dt; const k = q.userData.t; q.visible = k < 2.4; q.scale.setScalar(.25 + k * .75); q.material.opacity = Math.max(0, .75 - k * .32); }
    this.pts.visible = this.rays.visible = under; if (!under) return;
    const a = this.pts.geometry.attributes.position, L = 18; for (let i = 0; i < a.count; i++) { let x = a.getX(i) + Math.sin(t * .3 + i) * dt * .06, y = a.getY(i) + dt * (i % 7 === 0 ? .7 : .03), z = a.getZ(i); x = cam.x + ((((x - cam.x) % L) + L * 1.5) % L) - L / 2; y = cam.y + ((((y - cam.y) % L) + L * 1.5) % L) - L / 2; z = cam.z + ((((z - cam.z) % L) + L * 1.5) % L) - L / 2; a.setXYZ(i, x, Math.min(y, U.uTide.value - .1), z); } a.needsUpdate = true;
    for (const q of this.rays.children) { const o = q.userData.o, G = 20; q.position.set(cam.x + ((((o.x - cam.x) % G) + G * 1.5) % G) - G / 2, U.uTide.value, cam.z + ((((o.z - cam.z) % G) + G * 1.5) % G) - G / 2); q.rotation.y = Math.atan2(cam.x - q.position.x, cam.z - q.position.z); }
  }
}
export function jellyfish() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xeaf4ff, transparent: true, opacity: .5, roughness: .2, side: THREE.DoubleSide, emissive: 0x5c86a0, emissiveIntensity: .35, depthWrite: false });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(.5, 24, 12, 0, 6.283, 0, 1.75), m), new THREE.Mesh(new THREE.TorusGeometry(.2, .07, 6, 4).rotateX(1.57), m));
  const tm = m.clone(); tm.opacity = .4; g.userData.t = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, q = new THREE.Mesh(new THREE.CylinderGeometry(.014, .004, 1.1, 4).translate(0, -.55, 0), tm); q.position.set(Math.cos(a) * .42, -.05, Math.sin(a) * .42); g.add(q); g.userData.t.push(q); }
  g.userData.tick = (t) => { const k = 1 + .1 * Math.sin(t * 2.4); g.children[0].scale.set(k, 2 - k, k); g.userData.t.forEach((q, i) => { q.rotation.x = .25 * Math.sin(t * 1.6 + i); q.rotation.z = .25 * Math.cos(t * 1.3 + i); }); }; return g;
}
export { sdAt, waveAt };
