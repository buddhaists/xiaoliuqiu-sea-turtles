// 人物：岸上角色、浮潛客與潛水員
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sea, part, waveAt } from './shared.js';
const S = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b), CY = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 10), CAP = (r, h) => new THREE.CapsuleGeometry(r, h, 4, 10);
const mat = () => sea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }));
const mk = (P) => { const m = new THREE.Mesh(mergeGeometries(P), mat()); m.castShadow = true; return m; };
const SKIN = 0xd9a47c, HAIR = 0x2a211c;

export function person(d) {
  const o = new THREE.Group(), c = d.color, P = [part(CAP(.075, .38), 0x39525c, [.1, .27, 0]), part(CAP(.075, .38), 0x39525c, [-.1, .27, 0]), part(S(.09), 0xf1ece0, [.1, .05, .04], [0, 0, 0], [.9, .6, 1.4]), part(S(.09), 0xf1ece0, [-.1, .05, .04], [0, 0, 0], [.9, .6, 1.4]), part(CAP(.18, .32), c, [0, .78, 0], [0, 0, 0], [1, 1, .72]), part(CY(.06, .07, .1), SKIN, [0, 1.12, 0]), part(S(.17, 16, 12), SKIN, [0, 1.28, 0], [0, 0, 0], [.92, 1.05, .95]), part(S(.178, 14, 8), HAIR, [0, 1.32, -.025], [-.25, 0, 0], [.96, .98, .98]), part(S(.02, 6, 5), 0x1b1512, [.06, 1.28, .155]), part(S(.02, 6, 5), 0x1b1512, [-.06, 1.28, .155])];
  P[7].scale(1, 1, 1);
  if (d.hat === 'straw') P.push(part(CY(.34, .36, .03), 0xe3c67e, [0, 1.39, 0]), part(CY(.15, .19, .14), 0xe3c67e, [0, 1.46, 0]), part(CY(.192, .194, .035), c, [0, 1.41, 0]));
  if (d.hat === 'cap') P.push(part(S(.187, 14, 8), c, [0, 1.36, 0], [0, 0, 0], [1, .8, 1]), part(CY(.13, .13, .02), c, [0, 1.36, .17]));
  if (d.id === 'researcher') P.push(part(new THREE.BoxGeometry(.3, .38, .03), 0xf6f2e2, [.05, .82, .25], [-.5, 0, 0]));
  if (d.id === 'volunteer') P.push(part(S(.2), 0x3f8f86, [.36, .32, .05], [0, 0, 0], [1, 1.3, 1]));
  if (d.id === 'guide' || d.id === 'ranger') P.push(part(new THREE.BoxGeometry(.24, .34, .13), 0x5a6e4c, [0, .82, -.2]));
  if (d.id === 'cafe') P.push(part(CY(.07, .055, .17), 0x2aa198, [.27, .78, .22]));
  o.add(mk(P)); const arm = (x) => { const g = new THREE.Group(); g.position.set(x, .98, 0); g.add(mk([part(CAP(.052, .2), c, [0, -.14, 0]), part(CAP(.044, .17), SKIN, [0, -.38, .02]), part(S(.055), SKIN, [0, -.5, .03])])); o.add(g); return g; };
  const L = arm(.25), R = arm(-.25); o.userData.tick = (t) => { const w = Math.sin(t * .6 + d.color) > .55; L.rotation.set(.1 * Math.sin(t * 1.3), 0, .16); R.rotation.set(w ? -.2 : .1 * Math.sin(t * 1.3 + 2), 0, w ? -2.5 + .35 * Math.sin(t * 7) : -.16); o.children[0].rotation.y = .06 * Math.sin(t * .8); o.children[0].scale.y = 1 + .006 * Math.sin(t * 2); };
  return o;
}
export function swimmer(d) { // 朝 +z 俯臥
  const o = new THREE.Group(), dv = d.kind === 'diver', c = d.color, P = [part(CAP(.17, .42), c, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, .75]), part(S(.155, 14, 10), dv ? 0x20313a : HAIR, [0, .05, .46]), part(new THREE.BoxGeometry(.22, .1, .06), 0x9fe3ea, [0, .02, .6]), part(CAP(.05, .42), SKIN, [.2, -.04, .42], [1.3, .2, 0]), part(CAP(.05, .42), SKIN, [-.2, -.04, .42], [1.3, -.2, 0])];
  if (dv) P.push(part(CAP(.1, .42), 0xe0b93a, [0, .22, -.02], [Math.PI / 2, 0, 0]), part(new THREE.BoxGeometry(.26, .08, .4), 0x1b262b, [0, .12, 0])); else P.push(part(CY(.018, .018, .34), 0xe8541e, [.15, .22, .44]), part(CAP(.15, .24), 0xffb03a, [0, .05, .02], [Math.PI / 2, 0, 0], [1.05, 1, .8]));
  if (d.id === 'bad') P.push(part(new THREE.BoxGeometry(.13, .1, .1), 0x111417, [0, -.06, .84]));
  o.add(mk(P)); const legs = [.09, -.09].map((x) => { const g = new THREE.Group(); g.position.set(x, 0, -.36); g.add(mk([part(CAP(.065, .5), dv ? c : SKIN, [0, 0, -.3], [Math.PI / 2, 0, 0]), part(new THREE.BoxGeometry(.17, .025, .42), dv ? 0x111d22 : 0xf2d13a, [0, 0, -.8])])); o.add(g); return g; });
  o.userData.kick = 1; o.userData.tick = (t) => { const k = o.userData.kick; legs[0].rotation.x = .3 * k * Math.sin(t * 5); legs[1].rotation.x = -.3 * k * Math.sin(t * 5); }; return o;
}
export { waveAt };
