// 交通船、漁船、保育巡護船與航跡
import * as THREE from 'three';
import { part, waveAt, U, GLSL_NOISE } from './shared.js';
import { sdAt } from './terrain.js';
import { mesh } from './landmarks.js';

function hull(L, W, H, col, deck) { const s = new THREE.Shape(); s.moveTo(-W / 2, -L / 2); s.lineTo(W / 2, -L / 2); s.lineTo(W / 2, L * .12); s.quadraticCurveTo(W / 2, L * .36, 0, L / 2); s.quadraticCurveTo(-W / 2, L * .36, -W / 2, L * .12); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).scale(1, 1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -H * .5) { p.setX(i, p.getX(i) * .66); p.setZ(i, p.getZ(i) * .88); } g.translate(0, H * .62, 0); return [part(g, col), part(new THREE.ShapeGeometry(s, 10).rotateX(Math.PI / 2).rotateZ(Math.PI), deck, [0, H * .625, 0], [0, 0, 0], [.94, 1, .96])]; }
const b = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
export function ferry() { return mesh([...hull(4.4, 1.35, .7, 0xf7f7f2, 0xc9d3d1), part(b(1.37, .12, 3.2), 0x1f6fa8, [0, .1, -.5]), part(b(1.12, .5, 2.6), 0xffffff, [0, .44, -.4]), part(b(1.14, .2, 2.4), 0x25485a, [0, .58, -.4]), part(b(.86, .38, 1), 0xffffff, [0, .94, .1]), part(b(.88, .17, .86), 0x25485a, [0, 1.05, .16]), part(b(1.2, .05, 1.5), 0xe8541e, [0, 1.0, -1.1]), part(new THREE.CylinderGeometry(.02, .02, .6, 5), 0x555555, [0, 1.6, 0])], { side: THREE.DoubleSide }); }
export function fisher(c) { return mesh([...hull(2.6, .85, .5, c, 0xb58d5f), part(b(.55, .5, .6), 0xf6f3e6, [0, .32, -.35]), part(b(.57, .16, .5), 0x2b4a55, [0, .55, -.32]), part(b(.68, .05, .8), 0xe06a3a, [0, .82, -.35]), part(new THREE.CylinderGeometry(.018, .018, 1, 5), 0x6d5a40, [0, .8, .45]), part(new THREE.CylinderGeometry(.012, .012, 1.3, 5), 0x6d5a40, [0, 1, .25], [1, 0, 0]), ...[.5, .8, -.9].map((z) => part(new THREE.SphereGeometry(.07, 8, 6), 0xffe9a8, [0, .5, z]))], { side: THREE.DoubleSide }); }
export function patrol() { return mesh([...hull(2.9, .9, .52, 0x113f4a, 0xd7dedb), part(b(.92, .09, 2.2), 0xf2b233, [0, .08, -.25]), part(b(.62, .46, .95), 0xffffff, [0, .33, -.2]), part(b(.64, .17, .8), 0x1f3b44, [0, .5, -.15]), part(b(.7, .05, 1.05), 0x0f8f8a, [0, .79, -.2]), part(b(.22, .08, .12), 0xe8541e, [0, .84, -.1])], { side: THREE.DoubleSide }); }

export function ring(R, n = 72) { // 依真實海岸線外推的環島航線（逆時針）
  const P = []; for (let i = 0; i < n; i++) { const a = -Math.PI / 4 - i / n * Math.PI * 2; let r = 20; while (sdAt(Math.cos(a) * r, Math.sin(a) * r) < R && r < 158) r += 1; P.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  for (let k = 0; k < 3; k++) { const Q = P.map((p, i) => p.clone().add(P[(i + 1) % n]).add(P[(i + n - 1) % n]).divideScalar(3)); Q.forEach((q, i) => P[i].copy(q)); } return new THREE.CatmullRomCurve3(P, true);
}
export class Fleet {
  constructor() {
    this.group = new THREE.Group(); this.boats = [];
    const wm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uTime,uDay;varying vec2 vU;${GLSL_NOISE} void main(){float w=1.-vU.y;float x=abs(vU.x-.5)*2.;float n=vn(vec2(vU.x*9.,vU.y*22.+uTime*3.));float e=smoothstep(.55,.95,x)*(1.-smoothstep(.95,1.,x))+(1.-smoothstep(0.,.5,x))*.6;gl_FragColor=vec4(vec3(.3+.7*uDay),e*pow(vU.y,1.6)*(.4+n*.8));}` });
    const V = (a) => new THREE.CatmullRomCurve3(a.map(([x, z]) => new THREE.Vector3(x, 0, z)), true);
    const add = (m, curve, sp, u, name, L, pause) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, -.5), wm); w.scale.set(L * .75, 1, L * 1.7); w.position.set(0, .1, -L * .3); w.renderOrder = 6; const g = new THREE.Group(); g.add(m, w); g.name = name; this.group.add(g); this.boats.push({ g, curve, sp, u, len: curve.getLength(), w, pause, wait: 0, k: 1 }); };
    add(ferry(), V([[71.6, -80], [73.5, -92], [82, -108], [112, -146], [150, -210], [120, -220], [92, -150], [78, -112], [72.8, -93], [69.6, -80], [68.6, -76.6], [70.6, -76]]), 5, .1, '交通船', 4.4, .93);
    add(fisher(0x2f7f9f), V([[27, 46], [50, 40], [92, 20], [120, -10], [110, 40], [60, 70], [34, 66]]), 1.8, .2, '漁船', 2.6); add(fisher(0xb8443a), V([[-70, -30], [-90, -60], [-60, -100], [-20, -112], [-40, -84], [-60, -50]]), 1.6, .6, '漁船', 2.6);
    add(patrol(), ring(17), 3.2, .5, '保育巡護船', 2.9);
    for (const [x, z, a, c] of [[62, -80.5, .7, 0xe0a63a], [77.5, -71.6, .6, 0x3f8f62], [12.5, 29, -.7, 0x2f6fa0], [18, 24.5, -.7, 0xc2583e]]) { const m = fisher(c); m.position.set(x, 0, z); m.rotation.y = a; m.userData.still = 1; m.scale.setScalar(.85); this.group.add(m); }
  }
  update(dt, t) {
    for (const o of this.boats) { if (o.pause && Math.abs(o.u - o.pause) < .004 && o.wait < 9) { o.wait += dt; o.k = Math.max(0, o.k - dt); } else { o.k = Math.min(1, o.k + dt * .4); if (o.pause && Math.abs(o.u - o.pause) > .1) o.wait = 0; }
      o.u = (o.u + dt * o.sp * o.k / o.len) % 1; const p = o.curve.getPointAt(o.u), d = o.curve.getTangentAt(o.u); o.g.position.set(p.x, waveAt(p.x, p.z, t) - .02, p.z); o.g.rotation.set(.02 * Math.sin(t * 1.4), Math.atan2(d.x, d.z), .035 * Math.sin(t * 1.1 + o.len)); o.w.visible = o.k > .15; }
    for (const m of this.group.children) if (m.userData.still) { m.position.y = waveAt(m.position.x, m.position.z, t); m.rotation.z = .04 * Math.sin(t * 1.2 + m.position.x); }
  }
}
