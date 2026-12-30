// 由 OpenStreetMap 與 Terrarium 高程圖磚產生 assets/geo。一般使用者不需要執行。
// 需要：npm i pngjs；工作目錄放入 osm.json、bld.json（Overpass API 匯出）與 t_<x>_<y>.png（z14 圖磚）
// 用法：node build-geo.js <輸出資料夾>
const fs=require('fs'),path=require('path');const {PNG}=require('pngjs');
const out=process.argv[2];
const el=require('./osm.json').elements,bl=require('./bld.json').elements;
const LON=120.3705,LAT=22.339,M=20,c=Math.cos(LAT*Math.PI/180);
const X=lo=>(lo-LON)*c*111320/M,Z=la=>-(la-LAT)*110720/M;
// join coast
let ways=el.filter(e=>e.tags?.natural=='coastline').map(w=>({n:w.nodes,g:w.geometry}));
const rings=[];while(ways.length){let r=ways.shift();let g=[...r.g],s=r.n[0],e=r.n.at(-1);while(s!==e){const i=ways.findIndex(w=>w.n[0]===e);if(i<0){console.log('open ring',s,e);break}const w=ways.splice(i,1)[0];g.push(...w.g.slice(1));e=w.n.at(-1)}rings.push(g.map(p=>[X(p.lon),Z(p.lat)]))}
rings.sort((a,b)=>b.length-a.length);console.log(rings.map(r=>r.length));const coast=rings[0];
// DEM
const T={};for(const x of [13669,13670,13671])for(const y of [7147,7148,7149])T[x+'_'+y]=PNG.sync.read(fs.readFileSync(`t_${x}_${y}.png`));
const px=(x,y)=>{const t=T[(x>>8)+'_'+(y>>8)];if(!t)return 0;const i=((y&255)*256+(x&255))*4,d=t.data;return d[i]*256+d[i+1]+d[i+2]/256-32768};
const n=2**14*256;const dem=(x,z)=>{const lo=x*M/(c*111320)+LON,la=LAT-z*M/110720;const fx=(lo+180)/360*n-.5,fy=(1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2*n-.5;const a=Math.floor(fx),b=Math.floor(fy),u=fx-a,v=fy-b;return (px(a,b)*(1-u)+px(a+1,b)*u)*(1-v)+(px(a,b+1)*(1-u)+px(a+1,b+1)*u)*v};
const N=321,S=320,H=new Float32Array(N*N),D=new Float32Array(N*N);
const sd=(x,z)=>{let m=1e9,ins=false;for(let i=0,j=coast.length-1;i<coast.length;j=i++){const[a,b]=coast[i],[p,q]=coast[j];if((b>z)!==(q>z)&&x<(p-a)*(z-b)/(q-b)+a)ins=!ins;const dx=p-a,dz=q-b;const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));const e=(x-a-t*dx)**2+(z-b-t*dz)**2;if(e<m)m=e}return Math.sqrt(m)*(ins?-1:1)};
let mx=-1e9;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i-160,z=j-160;let h=0,w=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=(a?1:2)*(b?1:2);h+=k*dem(x+a*.8,z+b*.8);w+=k}H[j*N+i]=h/w;D[j*N+i]=sd(x,z);mx=Math.max(mx,h/w)}
console.log('max elev',mx);
const harb=el.filter(e=>e.type=='way'&&e.tags?.natural=='water'&&/港|海子口/.test(e.tags.name||'')).map(e=>e.geometry.map(p=>[X(p.lon),Z(p.lat)]));
const psd=(P,x,z)=>{let m=1e9,ins=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[a,b]=P[i],[p,q]=P[j];if((b>z)!==(q>z)&&x<(p-a)*(z-b)/(q-b)+a)ins=!ins;const dx=p-a,dz=q-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(x-a-t*dx,z-b-t*dz))}return ins?-m:m};
const cap=(x,z,a,b,c,d,r)=>{const dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a-t*dx,z-b-t*dz)-r};
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i-160,z=j-160,k=j*N+i;let d=D[k];for(const h of harb)d=Math.max(d,-psd(h,x,z));d=Math.max(d,-cap(x,z,69,-82,73,-94,1.8),-cap(x,z,19,30,26,41,1.8));D[k]=d}
const buf=Buffer.alloc(N*N*4);for(let i=0;i<N*N;i++){buf.writeInt16LE(Math.round(H[i]*50),i*2);buf.writeInt16LE(Math.round(Math.max(-300,Math.min(300,D[i]))*100),N*N*2+i*2)}
fs.writeFileSync(path.join(out,'terrain.bin'),buf);
const r1=v=>+v.toFixed(2);const line=g=>g.flatMap(p=>[r1(X(p.lon)),r1(Z(p.lat))]);
const roads=el.filter(e=>e.type=='way'&&e.tags?.highway&&!/steps/.test(e.tags.highway)).map(e=>({k:/tertiary|secondary|primary/.test(e.tags.highway)?2:/footway|path|cycle|track/.test(e.tags.highway)?0:1,p:line(e.geometry)}));
const piers=bl.filter(e=>e.tags?.man_made).map(e=>line(e.geometry));
const beaches=bl.filter(e=>e.tags?.natural=='beach').map(e=>({n:e.tags.name||'',p:line(e.geometry)}));
const b=[];for(const e of bl.filter(e=>e.tags?.building)){const g=e.geometry.map(p=>[X(p.lon),Z(p.lat)]);let L=0,an=0;for(let i=1;i<g.length;i++){const dx=g[i][0]-g[i-1][0],dz=g[i][1]-g[i-1][1],l=Math.hypot(dx,dz);if(l>L){L=l;an=Math.atan2(dz,dx)}}const co=Math.cos(an),si=Math.sin(an);let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(const[x,z]of g){const u=x*co+z*si,v=-x*si+z*co;a0=Math.min(a0,u);a1=Math.max(a1,u);b0=Math.min(b0,v);b1=Math.max(b1,v)}const u=(a0+a1)/2,v=(b0+b1)/2;b.push(r1(u*co-v*si),r1(u*si+v*co),r1(a1-a0),r1(b1-b0),r1(an),+(e.tags['building:levels']||0))}
console.log('roads',roads.length,'piers',piers.length,'beach',beaches.map(b=>b.n),'bld',b.length/6);
fs.writeFileSync(path.join(out,'map.json'),JSON.stringify({harbours:harb.map(h=>h.flat().map(v=>+v.toFixed(2))),coast:coast.flat().map(r1),roads,piers,beaches,buildings:b}));
const xs=coast.map(p=>p[0]),zs=coast.map(p=>p[1]);console.log('ext',Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs));
const pts={port:[22.35196,120.3847],vase:[22.35566,120.38074],beauty:[22.35305,120.37272],duzai:[22.34973,120.36524],shanfu:[22.34434,120.36238],shanfuport:[22.341,120.3634],geban:[22.33585,120.3616],wugui:[22.3297,120.3552],sunset:[22.32437,120.35349],houshi:[22.32527,120.36598],light:[22.32884,120.36651],dafu:[22.33648,120.37642],lobster:[22.34498,120.38829],zhongao:[22.34836,120.38894]};
for(const k in pts){const x=X(pts[k][1]),z=Z(pts[k][0]);console.log(k,r1(x),r1(z),'sd',r1(sd(x,z)),'dem',r1(dem(x,z)))}
