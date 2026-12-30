// 鏡頭：環島飛越、站點三種視角與手動操作
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { heightAt, sdAt, outward } from './world/terrain.js';
import { U, clamp, lerp, smooth } from './world/shared.js';

export function layout(st) { // 為每個站點計算潛水點與視角
  const [ox, oz] = outward(st.x, st.z, 7); let d = 0, x = st.x, z = st.z; while (d < 60 && !(sdAt(x, z) > 7 && heightAt(x, z) < -4.3)) { d += .5; x = st.x + ox * d; z = st.z + oz * d; }
  st.out = [ox, oz]; st.dive = { x, z, y: heightAt(x, z), r: 9 }; return st;
}
export class Rig {
  constructor(cam, dom) {
    this.cam = cam; const c = this.c = new OrbitControls(cam, dom); c.enableDamping = true; c.dampingFactor = .07; c.minDistance = 1.6; c.maxDistance = 330; c.zoomSpeed = .9; c.rotateSpeed = .65; c.panSpeed = .7; c.autoRotateSpeed = .35; c.screenSpacePanning = false;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; this.tw = null; this.mode = 'island'; this.locked = false;
    dom.addEventListener('pointerdown', () => { if (!this.locked) { this.stop(); c.autoRotate = false; this.onGrab?.(); } }); dom.addEventListener('wheel', () => { if (!this.locked) { this.stop(); this.onGrab?.(); } }, { passive: true });
  }
  stop() { this.tw?.kill(); this.tw = null; this.c.enabled = !this.locked; }
  shot(st, mode) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z), narrow = this.cam.aspect < .8 ? 1.45 : 1;
    if (st.id === 'island' || mode === 'island') { const n = narrow * (innerWidth > 860 && document.body.classList.contains('dock') ? 1.2 : 1); return { p: V(118 * n, 92 * n, 128 * n), t: V(0, 0, 2), mode: 'island' }; }
    const [ox, oz] = st.out, tx = -oz, tz = ox, h = Math.max(0, heightAt(st.x, st.z));
    if (mode === 'air') return { p: V(st.x + ox * 27 * narrow + tx * 13, h + 17 * narrow, st.z + oz * 27 * narrow + tz * 13), t: V(st.x - ox * 3, h * .6, st.z - oz * 3), mode };
    if (mode === 'coast') { const k = st.id === 'light' ? 6.5 : 9.5; const x = st.x + ox * k * narrow + tx * 4, z = st.z + oz * k * narrow + tz * 4; return { p: V(x, Math.max(heightAt(x, z) + 1.4, h + (st.id === 'light' ? 3.2 : 2.5)), z), t: V(st.x, h + (st.id === 'light' ? 2.6 : 1), st.z), mode }; }
    const q = st.dive; let best = null; // 從數個角度挑選沒有被礁石遮住的水下機位
    for (const a of [.4, -.4, 1.1, -1.1, 1.9, -1.9, 2.7]) { const b = Math.atan2(oz, ox) + a, x = q.x + Math.cos(b) * 6.4, z = q.z + Math.sin(b) * 6.4, clr = -heightAt(x, z), s = Math.min(clr, 6) - Math.abs(a) * .4; if (!best || s > best.s) best = { s, x, z }; }
    const y = Math.max(heightAt(best.x, best.z) + 1.1, -2.7); return { p: V(best.x, Math.min(y, -1.15), best.z), t: V(q.x, Math.max(q.y + 1.5, -3.2), q.z), mode: 'dive' };
  }
  go(st, mode, dur) { this.st = st; const s = this.shot(st, mode); this.mode = s.mode; return this.fly(s.p, s.t, dur); }
  fly(p1, t1, dur) {
    this.stop(); const c = this.c, p0 = this.cam.position.clone(), t0 = c.target.clone(), dist = p0.distanceTo(p1), flat = Math.hypot(p0.x - p1.x, p0.z - p1.z); let D = dur ?? clamp(1.6 + flat * .035, 1.8, 7); if (this.reduced) D = .01;
    const far = flat > 34, a0 = Math.atan2(p0.z, p0.x), r0 = Math.hypot(p0.x, p0.z), r1 = Math.hypot(p1.x, p1.z); let da = Math.atan2(p1.z, p1.x) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    c.enabled = false; c.autoRotate = false; const o = { k: 0 };
    return new Promise((res) => { this.res = res; this.tw = gsap.to(o, { k: 1, duration: D, ease: far ? 'power1.inOut' : 'power2.inOut', onUpdate: () => {
      const k = o.k, P = this.cam.position; if (far) { const a = a0 + da * k, r = lerp(r0, r1, k); P.set(Math.cos(a) * r, 0, Math.sin(a) * r); } else P.lerpVectors(p0, p1, k);
      P.y = lerp(p0.y, p1.y, k) + (far ? Math.sin(Math.PI * k) * Math.min(20, dist * .16) : 0); const g = heightAt(P.x, P.z), e = Math.sin(Math.PI * clamp(k, 0, 1)); P.y = Math.max(P.y, g + .7 + (far ? e * 5 : 0));
      c.target.lerpVectors(t0, t1, smooth(0, far ? .85 : 1, k)); this.cam.lookAt(c.target); }, onComplete: () => { this.tw = null; c.enabled = !this.locked; c.autoRotate = !!this.drift && !this.reduced; res(true); } }); });
  }
  update(dt) {
    const c = this.c, cam = this.cam; if (this.tw || this.locked) return; const under = c.target.y < -.3; c.maxPolarAngle = under ? Math.PI * .86 : Math.PI * .497; c.minPolarAngle = .08; c.update(dt);
    const T = c.target, L = Math.hypot(T.x, T.z); if (L > 150) { T.x *= 150 / L; T.z *= 150 / L; } const g = heightAt(cam.position.x, cam.position.z) + .55; if (cam.position.y < g) { cam.position.y = g; cam.lookAt(T); }
    if (!under && cam.position.y < U.uTide.value + .7) { cam.position.y = U.uTide.value + .7; cam.lookAt(T); }
  }
  get under() { return this.cam.position.y < U.uTide.value - .05; }
}
