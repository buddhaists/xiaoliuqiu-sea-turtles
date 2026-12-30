// 共用工具：雜訊、亂數、海中光影材質修補
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 }, uTide: { value: 0 }, uWave: { value: .16 }, uDay: { value: 1 },
  uBleach: { value: 0 }, uRoad: { value: null }, uUnder: { value: 0 }, uNoise: { value: noiseTex() },
};
function noiseTex() { // 預先烘焙的雜訊，避免在片段著色器逐點計算
  const n = 256, a = new Uint8Array(n * n); let s = 7; for (let i = 0; i < n * n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = s >>> 24; }
  const t = new THREE.DataTexture(a, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b;
}
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .15;
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const waveAt = (x, z, t = U.uTime.value) =>
  U.uTide.value + U.uWave.value * (.5 * Math.sin(.35 * x + .22 * z + 1.1 * t) + .3 * Math.sin(-.28 * x + .51 * z + 1.5 * t) + .2 * Math.sin(.9 * x + .7 * z + 2.2 * t));

const GLSL_NOISE = `
uniform sampler2D uNoise;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uNoise,(i+f+.5)/256.).r;}
float caus(vec2 p,float t){p*=1.15;float a=0.;for(int i=0;i<3;i++){p+=vec2(sin(p.y*1.3+t*.7),cos(p.x*1.2-t*.6))*.6;a+=abs(sin(p.x+t*.4)*cos(p.y-t*.3));p=p.yx*1.35+1.7;}return pow(clamp(1.25-a*.62,0.,1.),4.);}
`;
export { GLSL_NOISE };

// 讓一般材質具備：水下吸光、焦散光紋、隨浪搖曳、珊瑚白化、道路與窗格
export function sea(mat, opt = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vON; uniform float uTime; uniform float uTide;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vON = normal;
        vec3 iP = vec3(0.);
        #ifdef USE_INSTANCING
          iP = instanceMatrix[3].xyz;
        #endif
        ${opt.sway ? `float sw = position.y*position.y*${opt.sway.toFixed(3)};
        transformed.x += sw*(sin(uTime*1.1+iP.x*.5+iP.z*.3)+.4*sin(uTime*2.3+iP.z+position.y*2.));
        transformed.z += sw*.7*cos(uTime*.9+iP.x*.4);` : ''}
        ${opt.fish ? 'transformed.x += sin(uTime*11.+position.z*7.+iP.x*3.+iP.z*5.)*.05*(.4-position.z);' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp_ = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix*wp_;
        #endif
        vWP = (modelMatrix*wp_).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vON; uniform float uTime,uTide,uDay,uBleach; uniform sampler2D uRoad; ${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${opt.terrain ? `float gn = vn(vWP.xz*1.7)*.5+vn(vWP.xz*6.1)*.3+vn(vWP.xz*17.)*.2;
          diffuseColor.rgb *= .72+gn*.56;
          vec4 rd = texture2D(uRoad, vWP.xz/320.+.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, rd.rgb, rd.a*step(uTide,vWP.y));
          float fl = smoothstep(uTide,uTide+.05,vWP.y)*(1.-smoothstep(.06,.16,vWP.y)); float pn = vn(vWP.xz*1.3+4.)*.7+vn(vWP.xz*4.)*.3;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.2,.24,.09),vec3(.36,.31,.2),vn(vWP.xz*3.)), fl*.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16,.42,.43)+.12*caus(vWP.xz,uTime), fl*smoothstep(.56,.62,pn));
          float wet = 1.-smoothstep(uTide+.02,uTide+.22,vWP.y); diffuseColor.rgb *= 1.-wet*.28;` : ''}
        ${opt.coral ? 'float bl = clamp(uBleach*1.5-fract(vWP.x*.37+vWP.z*.21)*.5,0.,1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92,.92,.87), bl);' : ''}`)
      .replace('#include <opaque_fragment>', `
        ${opt.house ? `if(abs(vON.y)<.5){ float r=floor(vWP.y/.3); vec2 w=vec2(fract((vWP.x+vWP.z)*2.4),fract(vWP.y/.3));
          float win=step(.28,w.x)*step(w.x,.72)*step(.3,w.y)*step(w.y,.78);
          float on=step(.55,h21(floor(vec2((vWP.x+vWP.z)*2.4,r+7.))));
          outgoingLight=mix(outgoingLight,outgoingLight*.45+vec3(.03,.05,.06)*uDay,win*.8);
          outgoingLight+=vec3(1.,.66,.3)*win*on*(1.-uDay)*.9; }` : ''}
        float dp = uTide - vWP.y;
        if(dp>0.){ outgoingLight *= exp(-dp*vec3(.1,.02,.012));
          float c = caus(vWP.xz*.9, uTime); outgoingLight += c*vec3(.55,.85,.8)*uDay*exp(-dp*.2)*smoothstep(0.,.5,dp)*.5; }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => JSON.stringify(opt);
  return mat;
}
export const std = (color, opt = {}, seaOpt = {}) => sea(new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, ...opt }), seaOpt);

export function paint(geo, color) {
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}
// 供合併使用：統一去索引並塗色、平移、旋轉、縮放
export function part(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
  g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, color);
}
