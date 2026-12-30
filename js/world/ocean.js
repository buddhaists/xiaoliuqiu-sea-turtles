// 海面、洋流線、天空與光源
import * as THREE from 'three';
import { U, GLSL_NOISE, smooth, lerp, rng } from './shared.js';
import { depthTexture, sdAt } from './terrain.js';

export const SKY = { sun: new THREE.Vector3(0, 1, 0), top: new THREE.Color(), hor: new THREE.Color(), sunC: new THREE.Color(), water: new THREE.Color(), shallow: new THREE.Color(), elev: 1 };

export function buildOcean(lite) {
  const seg = lite ? 130 : 190, g = new THREE.PlaneGeometry(2, 2, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position;
  const w = (u) => Math.sign(u) * (Math.abs(u) * 150 + Math.pow(Math.abs(u), 6) * 1400);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, w(p.getX(i)), 0, w(p.getZ(i)));
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { ...U, uH: { value: depthTexture() }, uSun: { value: SKY.sun }, uTop: { value: SKY.top }, uHor: { value: SKY.hor }, uSunC: { value: SKY.sunC }, uDeep: { value: SKY.water }, uShal: { value: SKY.shallow }, uFog: { value: .0016 } },
    vertexShader: `uniform float uTime,uTide,uWave; varying vec3 vP; varying vec3 vN;
      void main(){ vec3 p=position; float x=p.x,z=p.z,t=uTime,A=uWave;
      float a=.35*x+.22*z+1.1*t,b=-.28*x+.51*z+1.5*t,c=.9*x+.7*z+2.2*t;
      float far=1.-smoothstep(120.,320.,length(p.xz));
      p.y=uTide+far*A*(.5*sin(a)+.3*sin(b)+.2*sin(c));
      vN=normalize(vec3(-far*A*(.175*cos(a)-.084*cos(b)+.18*cos(c)),1.,-far*A*(.11*cos(a)+.153*cos(b)+.14*cos(c))));
      vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uTime,uTide,uWave,uDay,uFog; uniform sampler2D uH; uniform vec3 uSun,uTop,uHor,uSunC,uDeep,uShal; varying vec3 vP; varying vec3 vN; ${GLSL_NOISE}
      float hf(vec2 p){return vn(p)*.6+vn(p*2.3+3.)*.4;}
      void main(){
        vec3 V=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP);
        vec2 q=vP.xz; float t=uTime; float e=.12; float lod=1./(1.+dist*.02);
        vec2 q1=q*.9+vec2(t*.35,t*.2),q2=q*2.3-vec2(t*.3,-t*.42);
        float n0=hf(q1)+.5*hf(q2); float nx=hf(q1+vec2(e,0))+.5*hf(q2+vec2(e,0)); float nz=hf(q1+vec2(0,e))+.5*hf(q2+vec2(0,e));
        vec3 N=normalize(vN+vec3(n0-nx,0.,n0-nz)*1.5*lod);
        vec2 uv=(q+160.5)/321.; float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float dep=vP.y-mix(-17.4,texture2D(uH,clamp(uv,0.,1.)).r,inb);
        if(!gl_FrontFacing){
          float up=clamp(dot(-V,vec3(0,1,0)),0.,1.); vec3 Nn=N; float rip=pow(clamp(dot(normalize(-V+Nn*.8),normalize(uSun+vec3(0,.3,0))),0.,1.),24.);
          float c=caus(q*.7,t); vec3 col=mix(uDeep*.9,mix(uShal,vec3(.8,1.,.98),.45)*(.25+.75*uDay),smoothstep(.12,.85,up));
          col+=(c*.35+rip*.8)*uDay*vec3(.8,1.,.95); float f=1.-exp(-dist*.055); gl_FragColor=vec4(mix(col,uDeep,f),.94);
          #include <colorspace_fragment>
          return; }
        float fr=.02+.98*pow(1.-clamp(dot(N,V),0.,1.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y);
        vec3 sky=mix(uHor,uTop,pow(clamp(R.y,0.,1.),.55));
        float k=1.-exp(-max(dep,0.)*.42); vec3 body=mix(uShal,uDeep,1.-exp(-max(dep-.4,0.)*.16));
        body*=.92+.16*hf(q*.05+t*.01);
        vec3 col=mix(body,sky,clamp(fr,0.,.85));
        vec3 Hh=normalize(uSun+V); float sp=pow(max(dot(N,Hh),0.),220.)*2.2+pow(max(dot(N,Hh),0.),40.)*.12; col+=uSunC*sp;
        float fm=hf(q*1.6+t*.25); float band=sin(dep*9.-t*1.3+fm*5.)*.5+.5;
        float foam=(1.-smoothstep(.0,.5,dep))*smoothstep(.45,.8,band*.6+fm*.6)+ (1.-smoothstep(0.,.09,dep))*.7;
        foam+=smoothstep(.83,.97,hf(q*.8+vec2(t*.2,0.))*1.02)*uWave*.8*lod;
        foam=clamp(foam,0.,1.); col=mix(col,vec3(.95,.98,.97)*(.22+.78*uDay),foam);
        float a=max(mix(.25,.95,k),max(foam,fr)); float f=1.-exp(-pow(dist*uFog,2.)); col=mix(col,uHor,f); a=max(a,f);
        gl_FragColor=vec4(col,a);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; m.name = 'ocean'; return m;
}

// 黑潮支流示意流線
export function buildCurrents() {
  const grp = new THREE.Group(), r = rng(4);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: 'uniform float uTide; attribute float seed; varying vec2 vU; varying float vS; void main(){vU=uv;vS=seed;vec3 p=position;p.y+=uTide;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'uniform float uTime; varying vec2 vU; varying float vS; void main(){float d=fract(vU.x*5.-uTime*.16+vS);float a=smoothstep(0.,.75,d)*(1.-smoothstep(.93,1.,d))*(1.-pow(abs(vU.y*2.-1.),2.))*smoothstep(0.,.1,vU.x)*smoothstep(1.,.9,vU.x);gl_FragColor=vec4(.75,1.,.95,a*.6);}' });
  for (let i = 0; i < 26; i++) {
    let x = -190 + i * 15 + r() * 6, z = 190; const pts = [];
    for (let s = 0; s < 130; s++) {          // 由南向北，遇島繞流
      const d = sdAt(x, z), gx = sdAt(x + 3, z) - sdAt(x - 3, z), k = Math.max(0, 1 - d / 26);
      x += Math.sin(z * .02 + i) * .35 + Math.sign(gx || 1) * k * k * 5; z -= 3; pts.push(new THREE.Vector3(x, .32, z));
      if (d < 3) break;
    }
    if (pts.length < 25) continue;
    const cv = new THREE.CatmullRomCurve3(pts), n = 140, pos = [], uv = [], sd = [], ix = [], sv = r();
    for (let j = 0; j <= n; j++) { const p = cv.getPoint(j / n), tg = cv.getTangent(j / n), w = .42; pos.push(p.x - tg.z * w, p.y, p.z + tg.x * w, p.x + tg.z * w, p.y, p.z - tg.x * w); uv.push(j / n, 0, j / n, 1); sd.push(sv, sv); if (j < n) { const a = j * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('seed', new THREE.Float32BufferAttribute(sd, 1)); g.setIndex(ix);
    const m = new THREE.Mesh(g, mat); m.renderOrder = 6; grp.add(m);
  }
  return grp;
}

export function buildSky(scene, lite) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { ...U, uSun: { value: SKY.sun }, uTop: { value: SKY.top }, uHor: { value: SKY.hor }, uSunC: { value: SKY.sunC } },
    vertexShader: 'varying vec3 vD; void main(){vD=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.9999;}',
    fragmentShader: `uniform float uTime,uDay; uniform vec3 uSun,uTop,uHor,uSunC; varying vec3 vD; ${GLSL_NOISE}
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uHor,uTop,pow(y,.72));
      float s=max(dot(d,uSun),0.); c+=uSunC*(pow(s,900.)*3.+pow(s,24.)*.16);
      vec2 p=d.xz/(y+.12)*1.4+uTime*.006; float n=vn(p)*.5+vn(p*2.1)*.27+vn(p*4.7)*.15+vn(p*9.)*.08; float cl=smoothstep(.52,.78,n)*smoothstep(.02,.22,y);
      c=mix(c,mix(uHor,vec3(1.),.6)*(.16+.84*uDay)+uSunC*.05,cl*.75);
      float st=step(.9975,h21(floor(d.xz/(y+.35)*190.)))*(1.-uDay)*(1.-cl)*smoothstep(.05,.3,y); c+=st*(.5+.5*sin(uTime*2.+d.x*400.));
      float az=atan(d.x,-d.z); float win=smoothstep(-.35,.25,az)*(1.-smoothstep(1.7,2.2,az));   // 東北方台灣本島山影
      float r=(vn(vec2(az*7.,1.))*.6+vn(vec2(az*19.,4.))*.28+vn(vec2(az*47.,7.))*.12)*.085*win;
      c=mix(c,mix(uHor,uTop*.75,.45),(1.-smoothstep(r-.003,r,d.y))*.7*step(0.,d.y)*win);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat); m.frustumCulled = false; m.renderOrder = -10; scene.add(m);
  const hemi = new THREE.HemisphereLight(0xcfe9ff, 0x7a7358, 1), sun = new THREE.DirectionalLight(0xffffff, 3);
  if (!lite) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; }
  scene.add(hemi, sun, sun.target);
  return { mesh: m, hemi, sun };
}

const K = [ // 太陽高度 → 顏色
  [-.35, 0x050d1f, 0x13263c, 0x8fb0d8, 0x04151f, 0x0b3a44, .0],
  [-.06, 0x1b2c55, 0x8a5a66, 0xff9a62, 0x0a2836, 0x1c5a60, .16],
  [.12, 0x4d86bd, 0xf3bd8b, 0xffc48a, 0x0c4a5d, 0x3fa79f, .62],
  [.45, 0x2f7fc4, 0xc5e3ee, 0xfff0d4, 0x07506b, 0x43c5b8, 1],
  [1, 0x2374c0, 0xcfe9f1, 0xfff8ea, 0x065574, 0x4fd2c2, 1]];
const ca = new THREE.Color(), cb = new THREE.Color();
export function setHour(h, L) {
  const a = (h - 6) / 12 * Math.PI, el = Math.sin(a); SKY.elev = el;
  SKY.sun.set(Math.cos(a), Math.max(el, -.3), .42).normalize();
  let i = 0; while (i < K.length - 2 && el > K[i + 1][0]) i++;
  const A = K[i], B = K[i + 1], t = smooth(A[0], B[0], el), mix = (o, n) => o.copy(ca.set(A[n]).lerp(cb.set(B[n]), t));
  mix(SKY.top, 1); mix(SKY.hor, 2); mix(SKY.sunC, 3); mix(SKY.water, 4); mix(SKY.shallow, 5); U.uDay.value = lerp(A[6], B[6], t);
  const day = U.uDay.value; if (day < .12) SKY.sun.set(-.4, .75, .5).normalize(); // 月光
  L.sun.color.copy(SKY.sunC); L.sun.intensity = .3 + day * 2.75; L.hemi.intensity = .42 + day * 1.33;
  L.hemi.color.copy(SKY.top).lerp(ca.set(0xffffff), .12 + .43 * day);
}
