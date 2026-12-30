// 花瓶岩、海蝕洞、燈塔、漁港、涼亭、宣導站、救傷教育站、聚落與植被
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, sea, rng, part, noise, fbm, smooth, std } from './shared.js';
import { heightAt, sdAt, outward, mapData, BEACHES } from './terrain.js';

const vc = (o = {}, s = {}) => sea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, ...o }), s);
const X = new THREE.Object3D(), C = new THREE.Color();
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
export const mesh = (parts, o, s) => { const m = new THREE.Mesh(mergeGeometries(parts), vc(o, s)); m.castShadow = m.receiveShadow = true; return m; };

export function rock(seed, sx, sy, sz, detail = 4) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm(x * 1.7 + seed, z * 1.7 + y * 1.3 + seed * 2), k = .74 + n * .55 - .1 * Math.abs(Math.sin(y * 7 + n * 5)); p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz); C.set(0xc2b595).lerp(new THREE.Color(0x6f675a), smooth(.35, .75, noise(x * 4 + seed, y * 5 + z * 3))); if (y > .62) C.lerp(new THREE.Color(0x4f7d37), smooth(.62, .8, y) * .85); C.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
function vase() {
  const prof = [[0, 0], [1.05, 0], [.86, .25], [.6, .55], [.5, .9], [.56, 1.25], [.86, 1.6], [1.3, 1.95], [1.5, 2.35], [1.38, 2.7], [.95, 2.92], [0, 3]].map((p) => new THREE.Vector2(...p));
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(44), 48), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = .84 + .34 * fbm(Math.cos(a) * 1.8 + 5, Math.sin(a) * 1.8 + y * 1.5) + .06 * Math.sin(y * 11 + a * 2); p.setXYZ(i, x * k, y, z * k * .9); C.set(0xc9bb99).lerp(new THREE.Color(0x71685a), smooth(.35, .7, noise(a * 3 + 9, y * 5))); C.multiplyScalar(.75 + .25 * smooth(.2, 1.3, Math.abs(y - .9))); C.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals();
  const o = new THREE.Group(), m = new THREE.Mesh(g, vc()); m.castShadow = m.receiveShadow = true; o.add(m); const r = rng(2), P = [];
  for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 1.05; P.push(part(new THREE.IcosahedronGeometry(.17 + r() * .2, 1), [0x3f7a35, 0x5a9040, 0x2f6533][i % 3], [Math.cos(a) * d, 2.86 + r() * .2, Math.sin(a) * d], [0, 0, 0], [1, .75, 1])); } o.add(mesh(P)); return o;
}
export function lighthouse() {
  const o = new THREE.Group(), W = 0xf7f6f0; o.add(mesh([part(box(1.5, .35, 1.5), 0xe6e2d6), part(new THREE.CylinderGeometry(.38, .52, 2.3, 24), W, [0, 1.5, 0]), part(new THREE.CylinderGeometry(.58, .5, .12, 24), W, [0, 2.7, 0]), part(new THREE.TorusGeometry(.56, .018, 6, 24).rotateX(1.57), 0x394b50, [0, 2.95, 0]), ...Array.from({ length: 10 }, (_, i) => part(new THREE.CylinderGeometry(.012, .012, .2, 4), 0x394b50, [Math.cos(i * .628) * .56, 2.85, Math.sin(i * .628) * .56])), part(new THREE.CylinderGeometry(.04, .3, .3, 20), 0x2c3e42, [0, 3.38, 0]), part(new THREE.SphereGeometry(.06, 8, 6), 0x2c3e42, [0, 3.56, 0]), part(box(.24, .5, .06), 0x3e6a70, [0, .35, .5]), part(box(1.5, .7, .9), W, [-1.25, 0, 0]), part(box(1.62, .08, 1.02), 0xb9b3a2, [-1.25, .7, 0])]));
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .44, 16), new THREE.MeshBasicMaterial({ color: 0xffefb0 })); lamp.position.y = 3.02; o.add(lamp);
  const beams = new THREE.Group(); beams.position.y = 3.02; const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uDay;varying vec2 vU;void main(){gl_FragColor=vec4(1.,.93,.7,pow(vU.y,2.2)*mix(.42,.05,uDay));}' });
  for (const s of [0, Math.PI]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.12, 5, 62, 24, 1, true).translate(0, -31, 0).rotateZ(Math.PI / 2 + .035), bm); b.rotation.y = s; b.renderOrder = 8; beams.add(b); } o.add(beams); o.userData.beams = beams; return o;
}
export function pavilion() { const w = 0x8a5a36, P = [part(box(1.7, .12, 1.7), 0xc9c0ab), part(new THREE.ConeGeometry(1.45, .62, 4).rotateY(.785), 0xb5533a, [0, 1.5, 0]), part(new THREE.ConeGeometry(.12, .2, 6), 0xd9a441, [0, 1.88, 0])]; for (const x of [-.65, .65]) for (const z of [-.65, .65]) P.push(part(new THREE.CylinderGeometry(.055, .055, 1.1, 8), w, [x, .67, z])); for (const z of [-.6, .6]) P.push(part(box(1.1, .06, .2), 0xa9744a, [0, .36, z])); return mesh(P); }
export function station(color, sign) { // 宣導站／救傷站
  const o = new THREE.Group(); o.add(mesh([part(box(3, .14, 2), 0xcfc8b6), part(box(2.4, .95, 1.4), 0xf5f3ea, [0, .14, -.15]), part(box(2.75, .1, 1.9), color, [0, 1.12, -.05], [.09, 0, 0]), part(box(.42, .66, .05), 0x3a6a70, [-.55, .14, .56]), part(box(1.1, .42, .05), 0x9fd2d6, [.45, .45, .56]), part(new THREE.CylinderGeometry(.03, .03, 1.1, 6), 0x5a5148, [1.4, .6, .85]), part(new THREE.CylinderGeometry(.03, .03, 1.1, 6), 0x5a5148, [-1.4, .6, .85])]));
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const g = c.getContext('2d'); g.fillStyle = '#0d3138'; g.fillRect(0, 0, 512, 112); g.fillStyle = '#fff'; g.font = '700 58px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sign, 256, 60, 480); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .415), new THREE.MeshBasicMaterial({ map: t })); s.position.set(0, 1.38, .85); o.add(s); return o;
}
function palm() { const P = []; let x = 0, y = 0; for (let i = 0; i < 6; i++) { P.push(part(new THREE.CylinderGeometry(.045 - i * .003, .05 - i * .003, .3, 6), 0x9a8463, [x, y + .15, 0], [0, 0, -.05 * i])); x += .02 * i; y += .28; } for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, g = new THREE.PlaneGeometry(.2, .95, 2, 5).rotateX(-Math.PI / 2).translate(0, 0, .47), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k); p.setY(k, .16 * Math.sin(z * 2.4) - z * z * .5 - Math.abs(p.getX(k)) * .5); p.setX(k, p.getX(k) * (1.1 - z)); } g.computeVertexNormals(); P.push(part(g, i % 2 ? 0x4f8a3a : 0x67a044, [x, y, 0], [0, a, 0])); } return mergeGeometries(P); }
function tree() { return mergeGeometries([part(new THREE.CylinderGeometry(.05, .08, .3, 4, 1, true), 0x6d5438, [0, .15, 0]), part(new THREE.IcosahedronGeometry(.36, 1), 0xffffff, [0, .48, 0], [0, 0, 0], [1, .78, 1]), part(new THREE.IcosahedronGeometry(.27, 0), 0xe6f0d0, [.22, .42, .1])]); }

export function buildLandmarks(lite) {
  const G = new THREE.Group(), M = mapData(), out = { group: G, lights: [] };
  const put = (o, x, z, ry = 0, s = 1, dy = 0) => { o.position.set(x, heightAt(x, z) + dy, z); o.rotation.y = ry; o.scale.setScalar(s); G.add(o); return o; };
  const face = (x, z) => { const [a, b] = outward(x, z); return Math.atan2(a, b); };
  // 聚落
  const B = M.buildings, nB = B.length / 6, bg = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed(), bc = new Float32Array(bg.attributes.position.count * 3); bg.deleteAttribute('uv');
  for (let i = 0; i < bg.attributes.position.count; i++) bc.fill(bg.attributes.normal.getY(i) > .5 ? .72 : 1, i * 3, i * 3 + 3); bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const bm = new THREE.InstancedMesh(bg, vc({}, { house: 1 }), nB), r = rng(8), cols = [0xf0ebdf, 0xe2d7c3, 0xd8dcd9, 0xefe0c8, 0xcfd9dc, 0xe5c9b0, 0xd7a78f]; let k = 0; const occ = new Set(), cell = (x, z) => ((x + 160) | 0) * 1000 + ((z + 160) | 0);
  for (let i = 0; i < nB; i++) { const [x, z, w, d, a, l] = B.slice(i * 6, i * 6 + 6); if (sdAt(x, z) > -.5 || w < .15 || d < .15) continue; const h = (l || 1 + Math.floor(r() * 2.6)) * .3 + .06; X.position.set(x, heightAt(x, z) - .12, z); X.rotation.set(0, -a, 0); X.scale.set(w, h + .12, d); X.updateMatrix(); bm.setMatrixAt(k, X.matrix); bm.setColorAt(k, C.set(cols[r() * cols.length | 0])); k++; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) occ.add(cell(x + u * w / 2, z + v * d / 2)); }
  bm.count = k; bm.castShadow = bm.receiveShadow = true; G.add(bm); out.buildings = k;
  for (const rd of M.roads) if (rd.k) for (let i = 2; i < rd.p.length; i += 2) { const L = Math.hypot(rd.p[i] - rd.p[i - 2], rd.p[i + 1] - rd.p[i - 1]); for (let t = 0; t <= L; t += .5) occ.add(cell(rd.p[i - 2] + (rd.p[i] - rd.p[i - 2]) * t / L, rd.p[i - 1] + (rd.p[i + 1] - rd.p[i - 1]) * t / L)); }
  // 植被
  const nT = lite ? 1400 : 3800, tm = new THREE.InstancedMesh(tree(), vc({ flatShading: true }), nT), pm = new THREE.InstancedMesh(palm(), vc({ side: THREE.DoubleSide }), lite ? 120 : 260), gc = [0x3f7434, 0x55883d, 0x2f6233, 0x6f9845, 0x4a7f45]; let a = 0, b = 0;
  for (let t = 0; t < 60000 && (a < nT || b < pm.count); t++) { const x = r() * 200 - 98, z = r() * 200 - 98, d = sdAt(x, z); if (d > -1.6 || occ.has(cell(x, z))) continue; if (BEACHES.some(([p, q, R]) => Math.hypot(x - p, z - q) < R && d > -4.5)) continue;
    const s = .7 + r() * .9; X.position.set(x, heightAt(x, z) - .05, z); X.rotation.set(0, r() * 6.28, 0); X.scale.set(s, s * (.8 + r() * .5), s); X.updateMatrix();
    if (d > -7 && r() < .18 && b < pm.instanceMatrix.count) { pm.setMatrixAt(b++, X.matrix); continue; } if (a < nT && fbm(x * .06, z * .06 + 40) + r() * .3 > .52) { tm.setMatrixAt(a, X.matrix); tm.setColorAt(a++, C.set(gc[r() * 5 | 0])); } }
  tm.count = a; pm.count = b; tm.castShadow = pm.castShadow = !lite; G.add(tm, pm);
  // 地標
  put(vase(), 52.9, -92.4, 0, 1.1, -.15); out.vase = [52.9, -92.4];
  const beauty = [[7, -76.6, 1.6, 1.9, 1.3], [9.6, -77.4, 1.3, 1.5, 1.2], [4.3, -75.2, 1.4, 1.3, 1.3], [12, -78, 1.5, 2, 1.2], [14.6, -79.5, 1, 1.2, 1.1]];
  beauty.forEach(([x, z, sx, sy, sz], i) => { const m = new THREE.Mesh(rock(i * 7 + 1, sx, sy, sz), vc()); m.castShadow = m.receiveShadow = true; put(m, x, z, i, 1, sy * .25); });
  const arch = (x, z, ry, s, seed) => { const g = new THREE.TorusGeometry(1.1, .52, 14, 34, Math.PI * 1.08), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), w = p.getZ(i), n = fbm(u * 1.8 + seed, v * 1.8 + w), q = .78 + n * .5; p.setXYZ(i, u * q, v * q, w * q * 1.5); C.set(0xbfb08e).lerp(new THREE.Color(0x675f52), smooth(.35, .7, noise(u * 4 + seed, v * 4))).toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); const m = new THREE.Mesh(g, vc()); m.castShadow = m.receiveShadow = true; put(m, x, z, ry, s, -.1); };
  arch(2, -77.4, face(2, -77.4), 1.15, 3); arch(-82.6, 50, face(-82, 51), 1.2, 9); arch(93.2, -34.5, face(93, -34), 1.1, 14);
  [[-81.8, 53.5, 1.5, 1.3], [-83, 47, 1.4, 1.6], [-80.6, 56, 1.1, 1], [93.4, -31.5, 1.2, 1.2], [92.4, -37, 1.4, 1.5], [91.6, -29, 1, .9], [-19, 78, .9, .7], [-25, 78.4, 1, .6], [-31.5, -58.5, .8, .5]].forEach(([x, z, s, h], i) => { const m = new THREE.Mesh(rock(i * 5 + 31, s, h, s), vc()); m.castShadow = m.receiveShadow = true; put(m, x, z, i * 2, 1, h * .2); });
  out.lighthouse = put(lighthouse(), -20.5, 56.2, .4, 1.25);
  [[-85.4, 79.5], [48, -89.2], [16.5, -77], [-78.5, 55], [89.6, -35]].forEach(([x, z]) => put(pavilion(), x, z, face(x, z), .8));
  out.hub = put(station(0x0f8f8a, '海洋保育宣導站'), -25.6, -58, face(-27, -59), .72);
  out.rescue = put(station(0xe8541e, '海龜救傷教育站'), 8.5, 20.5, face(12, 24), .8);
  const tanks = [part(new THREE.CylinderGeometry(.55, .55, .32, 24), 0x5a8f98, [0, .16, 0]), part(new THREE.CylinderGeometry(.55, .55, .32, 24), 0x5a8f98, [1.35, .16, 0]), part(new THREE.CircleGeometry(.49, 24).rotateX(-1.57), 0x53c0c2, [0, .33, 0]), part(new THREE.CircleGeometry(.49, 24).rotateX(-1.57), 0x53c0c2, [1.35, .33, 0])]; const tk = mesh(tanks); put(tk, 11, 18.4, .6, .8); out.tank = tk;
  // 碼頭與防波堤
  const Q = []; const wall = (p, w, h, col, y = -.6) => { for (let i = 2; i < p.length; i += 2) { const x = (p[i] + p[i - 2]) / 2, z = (p[i + 1] + p[i - 1]) / 2, dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], L = Math.hypot(dx, dz); if (L > .05) Q.push(part(box(L + w * .6, h, w), col, [x, y, z], [0, -Math.atan2(dz, dx), 0])); } };
  M.harbours.forEach((h) => wall([...h, h[0], h[1]], .5, .88, 0xc3beb0)); M.piers.forEach((p) => wall(p, .8, 1.1, 0xb3afa3)); wall([26, 30, 30, 28.4, 34, 28], 1, 1.1, 0xb3afa3); wall([-46.6, -5, -44.5, -3.4, -40.6, -4.2], 1, 1.1, 0xb3afa3);
  for (const [x, z, c] of [[70.6, -85.4, 0xd23b2e], [75.4, -84.6, 0x2c9a57], [34, 28, 0xd23b2e], [-46.4, -5, 0x2c9a57]]) Q.push(part(new THREE.CylinderGeometry(.13, .17, 1.1, 10), c, [x, .95, z]), part(new THREE.SphereGeometry(.13, 10, 8), 0xfff2c0, [x, 1.56, z]));
  G.add(mesh(Q));
  // 產卵沙灘：保護圍欄與母龜爬痕
  const nx = -50.4, nz = 21.4, N = [part(new THREE.SphereGeometry(.42, 14, 8), 0xd8c08a, [0, .02, 0], [0, 0, 0], [1, .3, 1])]; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; N.push(part(new THREE.CylinderGeometry(.02, .02, .5, 5), 0xe8541e, [Math.cos(a) * .8, .25, Math.sin(a) * .8])); } N.push(part(new THREE.TorusGeometry(.8, .012, 5, 28).rotateX(1.57), 0xffffff, [0, .4, 0]), part(box(.5, .32, .03), 0xfff6d8, [0, .35, .82])); put(mesh(N), nx, nz, face(nx, nz)); out.nest = [nx, nz];
  return out;
}
export { std };
