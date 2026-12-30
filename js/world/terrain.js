// 真實海岸線＋高程資料建立的島嶼地形與海底礁棚
import * as THREE from 'three';
import { U, fbm, noise, smooth, clamp, sea } from './shared.js';

const N = 321, HALF = 160;
let H, D, map;
const samp = (A, x, z) => {
  const fx = clamp(x + HALF, 0, N - 1.001), fz = clamp(z + HALF, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
  return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + N] * (1 - u) + A[k + N + 1] * u) * v;
};
export const heightAt = (x, z) => samp(H, x, z);
export const sdAt = (x, z) => samp(D, x, z);            // 正值在海上、負值在陸上
export function outward(x, z, r = 5) {
  const gx = sdAt(x + r, z) - sdAt(x - r, z), gz = sdAt(x, z + r) - sdAt(x, z - r), l = Math.hypot(gx, gz) || 1;
  return [gx / l, gz / l];
}
export const mapData = () => map;

const FLATS = [[-29.5, -60.5, 5, 13], [-46.5, -28, 5, 13], [-22, 78.5, 4.5, 14], [96, -40, 3.5, 12]];
const PORTS = [[70, -76, 17], [16, 24, 17], [95, -47, 5], [-66, 90, 6]];
export const BEACHES = [[-54.5, 25, 10], [96.5, -51, 7], [4, -76, 6], [-32, -55, 5]];

export async function loadTerrain(onProgress) {
  const [bin, js] = await Promise.all([
    fetch('assets/geo/terrain.bin').then((r) => { if (!r.ok) throw new Error('terrain'); return r.arrayBuffer(); }),
    fetch('assets/geo/map.json').then((r) => r.json())]);
  onProgress?.(.4);
  map = js;
  const raw = new Int16Array(bin), n2 = N * N;
  H = new Float32Array(n2); D = new Float32Array(n2);
  for (let k = 0; k < n2; k++) D[k] = raw[n2 + k] / 100;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i - HALF, z = j - HALF, d = D[k], dem = raw[k] / 50;
    let port = 0; for (const [a, b, r] of PORTS) port = Math.max(port, 1 - smooth(r * .7, r, Math.hypot(x - a, z - b)));
    let beach = 0; for (const [a, b, r] of BEACHES) beach = Math.max(beach, 1 - smooth(r * .6, r, Math.hypot(x - a, z - b)));
    if (d <= 0) {
      const t = -d, ramp = smooth(beach * 3, 3 + beach * 6, t);
      H[k] = .14 + Math.min(t, 4) * .09 + Math.max(0, dem * .1 - .3) * ramp * (1 - port * .8) + (noise(x * .9, z * .9) - .5) * .25 * (1 - beach) * (1 - port);
    } else {
      let p = 2; for (const [a, b, w, r] of FLATS) p = Math.max(p, w * (1 - smooth(r * .5, r, Math.hypot(x - a, z - b))));
      p = p * (1 - port) + .3 * port;
      const q = Math.max(0, d - p), groove = (fbm(x * .22, z * .22) - .5) * 2.6 * smooth(0, 6, q) + (noise(x * .7, z * .7) - .5) * .7 * smooth(0, 4, q);
      H[k] = .14 - .47 * Math.min(1, d / p) + (noise(x * .8, z * .8) - .5) * .16 - port * smooth(0, 1.5, d) * 1.1
        - 5.2 * smooth(0, 13, q) - 6 * smooth(12, 45, q) - 6 * smooth(40, 95, q) + groove;
    }
  }
  return map;
}

function roadTexture(size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), s = size / 320;
  const L = (p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo']((p[i] + HALF) * s, (p[i + 1] + HALF) * s); };
  g.lineJoin = g.lineCap = 'round';
  for (const h of map.harbours) { L(h); g.closePath(); g.strokeStyle = 'rgba(176,174,164,1)'; g.lineWidth = 2.6 * s; g.stroke(); }
  for (const [k, w, col] of [[0, .16, '#b9a98a'], [1, .24, '#8d8f8b'], [2, .42, '#6d7274']]) {
    g.strokeStyle = col; g.lineWidth = w * s; for (const r of map.roads) if (r.k === k) { L(r.p); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildTerrain(lite) {
  U.uRoad.value = roadTexture(lite ? 1536 : 3072);
  const step = lite ? 2 : 1, M = (N - 1) / step + 1;
  const pos = new Float32Array(M * M * 3), col = new Float32Array(M * M * 3), idx = [];
  const C = (h) => new THREE.Color(h), c = new THREE.Color();
  const grassA = C(0x4f7f3a), grassB = C(0x7d9a4b), wood = C(0x2f6236), lime = C(0xb8ad95), limeD = C(0x7f786a), sand = C(0xefdcae), reefA = C(0x8b8a5c), reefB = C(0x9a8264), deep = C(0x4d6f70), sandSea = C(0xe3d6ac);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const gi = i * step, gj = j * step, k = gj * N + gi, x = gi - HALF, z = gj - HALF, h = H[k], d = D[k], n = fbm(x * .13 + 9, z * .13), o = (j * M + i) * 3;
    pos[o] = x; pos[o + 1] = h; pos[o + 2] = z;
    const sl = Math.hypot((H[Math.min(k + 1, N * N - 1)] - H[Math.max(0, k - 1)]) / 2, (H[Math.min(k + N, N * N - 1)] - H[Math.max(0, k - N)]) / 2);
    let beach = 0; for (const [a, b, r] of BEACHES) beach = Math.max(beach, 1 - smooth(r * .7, r * 1.05, Math.hypot(x - a, z - b)));
    if (d < 0) {
      c.copy(grassA).lerp(grassB, smooth(.35, .65, n)).lerp(wood, smooth(.5, .75, fbm(x * .06, z * .06 + 40)));
      c.lerp(lime, smooth(.28, .6, sl) * .8);
      c.lerp(noise(x, z) > .5 ? lime : limeD, 1 - smooth(1, 3.2, -d));
      c.lerp(sand, beach * (1 - smooth(3.5, 6.5, -d)));
    } else {
      c.copy(reefA).lerp(reefB, smooth(.4, .7, n)).lerp(sandSea, smooth(.52, .62, fbm(x * .19 + 70, z * .19)) * smooth(1.5, 5, d));
      c.lerp(deep, smooth(18, 60, d)); c.lerp(sandSea, beach * .8);
    }
    col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
    if (i < M - 1 && j < M - 1) { const a = j * M + i; idx.push(a, a + M, a + 1, a + 1, a + M, a + M + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, sea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { terrain: 1 }));
  m.receiveShadow = true; m.castShadow = !lite; m.name = 'terrain';
  const grp = new THREE.Group(); grp.add(m);
  const floor = new THREE.Mesh(new THREE.RingGeometry(150, 1600, 48, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x24484d, roughness: 1 }));
  floor.position.y = -17.4; grp.add(floor);
  return grp;
}

export function depthTexture() {
  const a = new Uint16Array(N * N); for (let i = 0; i < N * N; i++) a[i] = THREE.DataUtils.toHalfFloat(H[i]);
  const t = new THREE.DataTexture(a, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
