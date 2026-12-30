import * as THREE from 'three';
import { STATIONS, PEOPLE, SWIMMERS, DEBRIS } from './data/content.js';
import { U, waveAt, clamp, lerp } from './world/shared.js';
import { loadTerrain, buildTerrain, heightAt, sdAt, outward } from './world/terrain.js';
import { SKY, buildOcean, buildCurrents, buildSky, setHour } from './world/ocean.js';
import { Turtle, turtleModel } from './world/turtle.js';
import { Reef, Snow } from './world/life.js';
import { buildLandmarks } from './world/landmarks.js';
import { person, swimmer } from './world/people.js';
import { Fleet, ring } from './world/boats.js';
import { Debris } from './world/debris.js';
import { Rig, layout } from './camera.js';
import { audio } from './audio.js';
import { narr } from './narrator.js';
import { UI, tideM } from './ui.js';
import { state, save } from './state.js';
import * as SC from './scenarios.js';

const $ = (s) => document.querySelector(s), lite = matchMedia('(pointer:coarse)').matches || innerWidth < 860;
const load = (p, m) => { $('#load i').style.width = `${p * 100}%`; if (m) $('#loadMsg').textContent = m; return new Promise((r) => { setTimeout(r, 16); }); };
const app = window.__app = { mode: 'manual', byId: Object.fromEntries(STATIONS.map((s) => [s.id, s])), current: STATIONS[0], DEBRIS, grabbed: false,
  env: { hour: 9.5, temp: 28, wave: .6, tide: 'auto', bleach() { return clamp((this.temp - 29.3) / 2.6, 0, 1); }, vis() { return clamp(19 - this.wave * 6, 5, 19); } } };

async function boot() {
  gsap.ticker.lagSmoothing(0); // 慢速裝置也依真實時間飛行，與語音保持同步
  const canvas = $('#gl'); let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' }); } catch { return load(1, '這個瀏覽器無法啟動 3D 顯示，請更新瀏覽器或開啟硬體加速。'); }
  app.renderer = R; let ratio = Math.min(devicePixelRatio, lite ? 1.5 : 1.75); R.setPixelRatio(ratio); R.shadowMap.enabled = !lite; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; let fr = 0;
  const scene = app.scene = new THREE.Scene(), cam = app.cam = new THREE.PerspectiveCamera(50, 1, .08, 3000); scene.fog = new THREE.FogExp2(0xffffff, .0016);
  await load(.1); await loadTerrain((p) => load(p)); STATIONS.slice(1).forEach(layout);
  await load(.5, '正在堆疊珊瑚礁'); scene.add(app.terrain = buildTerrain(lite)); const ocean = buildOcean(lite), cur = buildCurrents(), sky = buildSky(scene, lite); scene.add(ocean, cur);
  await load(.65, '正在種下海藻'); const sites = STATIONS.slice(1).filter((s) => s.id !== 'light').map((s) => s.dive); const reef = new Reef(sites, lite); scene.add(reef.group);
  await load(.8, '海龜正在游過來'); const lm = buildLandmarks(lite); scene.add(lm.group); const fleet = new Fleet(); scene.add(fleet.group); const snow = app.snow = new Snow(); scene.add(snow.group, ...snow.rings);
  const debris = app.debris = new Debris(); scene.add(debris.group); STATIONS.slice(1).forEach((s) => { if (s.id !== 'light') debris.scatter(s.dive, s.id === 'wugui' ? 7 : 2); }); debris.scatter(app.byId.zhongao, 5, 6, ['sand']);
  const picks = []; const hit = (g, r, y, pick) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); m.position.y = y; m.userData.pick = pick; g.add(m); picks.push(m); return m; };
  const turtles = app.turtles = []; STATIONS.slice(1).forEach((s) => { if (s.id === 'light') return; for (let k = 0; k < (s.heat > .75 ? 2 : 1); k++) { const t = new Turtle({ ...s.dive, r: k ? 7 : 3 }, turtles.length, (q) => { if (q.p.distanceTo(cam.position) < 40) { snow.ripple(q.p); audio.play('breath'); } }); scene.add(t.g); turtles.push(t); hit(t.g, .85, 0, { kind: 'turtle', o: t }); } });
  // 救傷池中的海龜
  const pt = turtleModel(.42); pt.position.set(0, .33, 0); lm.tank.add(pt);
  const tags = [];
  const tagTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#d9480f'; g.beginPath(); g.arc(32, 28, 24, 0, 7); g.moveTo(22, 46); g.lineTo(32, 62); g.lineTo(42, 46); g.fill(); g.fillStyle = '#fff'; for (const x of [20, 32, 44]) { g.beginPath(); g.arc(x, 28, 4, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const tag = (g, y) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex, sizeAttenuation: false, depthTest: true, depthWrite: false, fog: false })); s.renderOrder = 9; s.scale.setScalar(.032); s.position.y = y; s.center.set(.5, 0); g.add(s); tags.push(s); return s; };
  const ppl = []; const side = { guide: [-26.4, -59.6], conserver: [11, 21.6], researcher: [-19, 57.9], ranger: [-52.5, 23.2], volunteer: [94.6, -51.6], harbor: [66.5, -78.3], cafe: [50.4, -90.4] };
  for (const d of PEOPLE) { const g = person(d), s = app.byId[d.st]; let [x, z] = side[d.id]; const o = outward(s.x, s.z); let k = 0; while ((sdAt(x, z) > -.5 || heightAt(x, z) < .12) && k++ < 40) { x -= o[0] * .3; z -= o[1] * .3; } g.position.set(x, heightAt(x, z), z); g.rotation.y = Math.atan2(o[0], o[1]); g.scale.setScalar(.52); tag(g, 1.75); hit(g, .95, .8, { kind: 'person', o: d }); scene.add(g); ppl.push({ g, d }); }
  const sw = SWIMMERS.map((d, i) => { const g = swimmer(d), s = app.byId[d.st].dive; g.position.set(s.x + 4, d.kind === 'diver' ? -2.6 : 0, s.z + 3); tag(g, .55); hit(g, 1, 0, { kind: 'person', o: d }); scene.add(g); return { g, d, s, t: turtles.find((q) => q.home.x === s.x), a: i }; });
  app.route = ring(20).getPoints(90); const ui = app.ui = new UI(app); const rig = app.rig = new Rig(cam, canvas); cam.position.set(150, 70, 150).multiplyScalar(innerWidth < innerHeight ? 1.55 : 1); rig.c.target.set(-20, 0, 0); cam.lookAt(rig.c.target);
  app.setHour = (h, now) => { gsap.killTweensOf(app.env, 'hour'); if (now) { app.env.hour = h; ui.env(); } else gsap.to(app.env, { hour: h, duration: rig.reduced ? 0 : 2.5, ease: 'sine.inOut', onUpdate: () => ui.env() }); };

  // 導覽流程
  const visit = (s) => { if (!state.visited.includes(s.id)) { state.visited.push(s.id); save(); } };
  app.setMode = (m, quiet) => { app.mode = m; rig.drift = m === 'auto'; if (m === 'manual') { rig.c.autoRotate = false; if (quiet) narr.pause(); } ui.modeState(m); };
  app.goStation = (s, play = app.mode === 'auto') => { if (SC.active()) SC.quit(app); audio.play('click'); app.current = s; app.grabbed = app.grabbed2 = false; visit(s); ui.render(); if (play) narr.play(s); else { narr.pause(); narr.st = s; narr.i = 0; ui.player(s, 0); rig.go(s, 'air').then(() => ui.viewState(rig.mode)); } if (!play && innerWidth > 860) ui.open('info'); };
  app.view = (v) => { app.grabbed2 = false; app.grabbed = v !== 'island' || app.mode !== 'auto'; let s = app.current; if (v !== 'island' && s.id === 'island') { s = app.byId.shanfu; app.current = s; visit(s); narr.pause(); narr.st = s; narr.i = 0; ui.player(s, 0); ui.render(); } rig.go(s, v); ui.viewState(v); };
  narr.onLine = (s, i, shot) => { ui.player(s, i); if (shot && !app.grabbed && !SC.active()) { rig.go(s, shot); ui.viewState(rig.mode); } }; narr.onState = () => ui.playState();
  narr.onEnd = (s) => { if (app.mode !== 'auto') return; const n = STATIONS[STATIONS.indexOf(s) + 1]; if (n) app.goStation(n, true); else { app.setMode('manual'); ui.open('task'); ui.toast('導覽完成。選出你的保育行動吧'); } };
  rig.onGrab = () => { app.grabbed = app.grabbed2 = true; ui.viewState(''); if (app.mode === 'auto') { app.setMode('manual'); ui.toast('已切換為手動導覽'); } };
  app.sync = () => { narr.st = app.current; narr.i = 0; visit(app.current); ui.player(app.current, 0); ui.render(); };
  const step = (d) => app.goStation(STATIONS[(STATIONS.indexOf(app.current) + d + STATIONS.length) % STATIONS.length]);
  $('#bPlay').onclick = () => { if (narr.st && !narr.playing && narr.i >= narr.st.say.length) narr.play(narr.st); else if (narr.st) narr.toggle(); else app.goStation(app.current, true); }; $('#bPrev').onclick = () => step(-1); $('#bNext').onclick = () => step(1); $('#rate').onchange = (e) => narr.setRate(+e.target.value);
  document.querySelectorAll('#mode button').forEach((b) => { b.onclick = () => { app.setMode(b.dataset.m, b.dataset.m === 'manual'); if (b.dataset.m === 'auto') { app.grabbed = false; app.goStation(app.current, true); } }; }); document.querySelectorAll('#views button').forEach((b) => { b.onclick = () => { audio.play('click'); app.view(b.dataset.v); }; });
  $('#bDay').onclick = () => { const h = app.env.hour; app.setHour(h > 6 && h < 16 ? 17.6 : h >= 16 && h < 19 ? 21.5 : 9.5); };
  addEventListener('keydown', (e) => { if (e.target.matches('input,select,textarea') || $('#dlg').open || document.body.classList.contains('intro') || SC.active()) return; const k = e.key; if (k === ' ' && !e.target.closest('button')) { e.preventDefault(); $('#bPlay').click(); } if (k === 'ArrowRight') step(1); if (k === 'ArrowLeft') step(-1); if (k >= '1' && k <= '4') app.view(['island', 'air', 'coast', 'dive'][k - 1]); if (k.toLowerCase() === 'm') $('#mute').click(); });

  // 點選
  const ray = new THREE.Raycaster(), M2 = new THREE.Vector2(); let dn = null;
  const pickAt = (x, y) => { M2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(M2, cam); const L = [...picks.filter((m) => m.parent.visible), ...debris.items.filter((o) => o.g.visible && !o.taken).map((o) => o.g.children[1])], h = ray.intersectObjects(L, false)[0]; return h && h.distance < 75 && !blocked(cam.position, h.point) ? h.object.userData.pick : null; };
  canvas.addEventListener('pointerdown', (e) => { dn = [e.clientX, e.clientY]; }); canvas.addEventListener('pointerup', (e) => { if (!dn || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 7) return; const p = pickAt(e.clientX, e.clientY); if (!p) return; const sc = SC.active(); if (p.kind === 'debris') collect(p.o); else if (!sc) p.kind === 'person' ? ui.person(p.o) : ui.turtle(p.o); });
  let hv = 0; canvas.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch' || performance.now() - hv < 90) return; hv = performance.now(); canvas.style.cursor = pickAt(e.clientX, e.clientY) ? 'pointer' : 'grab'; });
  const collect = app.collect = (o) => { if (o.taken) return; o.taken = true; audio.play('collect'); state.clean[o.type] = (state.clean[o.type] || 0) + 1; const first = state.clean[o.type] === 1; save(); ui.toast(first ? `${DEBRIS[o.type][0]}：${DEBRIS[o.type][1]}` : `已清理 ${DEBRIS[o.type][0]}`); gsap.to(o.g.position, { y: '+=1.2', duration: .5 }); gsap.to(o.g.scale, { x: .01, y: .01, z: .01, duration: .5, ease: 'back.in(2)', onComplete: () => debris.remove(o) }); };
  const blocked = (a, b) => { for (let i = 1; i < 14; i++) { const k = i / 15; if (heightAt(lerp(a.x, b.x, k), lerp(a.z, b.z, k)) > lerp(a.y, b.y, k) + .3) return true; } return false; };

  app.resize = () => { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 60 : 48; const dk = w > 860 && document.body.classList.contains('dock') ? 186 : 0; cam.setViewOffset(w, h, dk, w > 860 ? 40 : 60, w, h); cam.updateProjectionMatrix(); }; addEventListener('resize', app.resize); app.resize();
  const fogU = new THREE.Color(), v = new THREE.Vector3(); let t = 0, slow = 0, frames = 0, uiT = 0, shT = 0;
  const frame = app.frame = (dt) => {
    t += dt; U.uTime.value = t; const E = app.env; const tgt = E.tide === 'auto' ? (tideM(E.hour) - .9) * .95 : E.tide === 'low' ? -.42 : .42; U.uTide.value = lerp(U.uTide.value, tgt, clamp(dt * .9, 0, 1)); U.uWave.value = .05 + E.wave * .16; U.uBleach.value = lerp(U.uBleach.value, E.bleach(), clamp(dt * .8, 0, 1)); setHour(E.hour, sky);
    if (rig.mode === "dive" && !app.grabbed2 && !rig.tw && !rig.locked) { let b = null, bd = 7.5; for (const q of turtles) { const d = q.p.distanceTo(cam.position); if (d < bd) { bd = d; b = q; } } if (b) rig.c.target.lerp(b.p, clamp(dt * .5, 0, 1)); } rig.update(dt); const under = rig.under, busy = !!SC.active(); for (const s of tags) s.visible = !busy; document.body.classList.toggle('under', under); SC.tick(app, dt, t);
    fogU.copy(SKY.water).lerp(SKY.shallow, .42); fogU.b *= 1.18; if (under) { sky.hemi.intensity *= 1.75; sky.hemi.groundColor.set(0x9ab8a8); } else sky.hemi.groundColor.set(0x7a7358); if (under) { scene.fog.color.copy(fogU); scene.fog.density = .5 / E.vis() + .008; sky.mesh.visible = cur.visible = false; scene.background = fogU; ocean.material.uniforms.uDeep.value = fogU; } else { scene.fog.color.copy(SKY.hor); scene.fog.density = .0016; sky.mesh.visible = true; cur.visible = cam.position.y > 6; scene.background = null; ocean.material.uniforms.uDeep.value = SKY.water; }
    const T = rig.c.target, D = clamp(cam.position.distanceTo(T) * .8, 16, 125); if (sky.sun.castShadow && Math.abs(D - shT) > D * .08) { shT = D; const c = sky.sun.shadow.camera; c.left = c.bottom = -D; c.right = c.top = D; c.near = 1; c.far = 400; c.updateProjectionMatrix(); } sky.sun.target.position.copy(T).setY(0); sky.sun.position.copy(sky.sun.target.position).addScaledVector(SKY.sun, 180);
    for (const q of turtles) { q.g.visible = Math.hypot(q.p.x - cam.position.x, q.p.z - cam.position.z) < 80; q.update(dt); }
    for (const p of ppl) { p.g.visible = p.g.position.distanceTo(cam.position) < 90 && !(SC.active() === 'light' && p.d.id === 'ranger'); if (p.g.visible) p.g.userData.tick(t); }
    for (const q of sw) { const g = q.g, tp = q.t.p; g.visible = Math.hypot(g.position.x - cam.position.x, g.position.z - cam.position.z) < 80; let gx, gz, sp = .5; if (q.d.id === 'bad') { gx = tp.x - q.t.dir.x * 1.5; gz = tp.z - q.t.dir.z * 1.5; sp = .62; } else if (q.d.kind === 'diver') { q.a += dt * .09; gx = q.s.x + Math.cos(q.a) * 5.5; gz = q.s.z + Math.sin(q.a) * 5.5; } else { v.set(g.position.x - tp.x, 0, g.position.z - tp.z); const l = v.length() || 1; gx = tp.x + v.x / l * 4.2; gz = tp.z + v.z / l * 4.2; }
      let dx = gx - g.position.x, dz = gz - g.position.z, l = Math.hypot(dx, dz); const mv = l > .25 ? Math.min(sp, l) : 0; if (l > .01) { g.position.x += dx / l * mv * dt; g.position.z += dz / l * mv * dt; } const fx = q.d.kind === 'diver' ? dx : tp.x - g.position.x, fz = q.d.kind === 'diver' ? dz : tp.z - g.position.z, ry = Math.atan2(fx, fz); let dr = ry - g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); g.rotation.y += dr * clamp(dt * 1.5, 0, 1); g.position.y = q.d.kind === 'diver' ? Math.max(heightAt(g.position.x, g.position.z) + .8, -2.5 + Math.sin(t * .5) * .2) : waveAt(g.position.x, g.position.z, t) - .1; g.rotation.x = .1; g.userData.kick = mv > .1 ? 1 : .25; g.userData.tick(t); }
    reef.update(dt, t, cam.position); snow.update(dt, t, cam.position, under); fleet.update(dt, t); debris.update(dt, t, cam.position); lm.lighthouse.userData.beams.rotation.y = t * .55;
    audio.scene(under ? 'dive' : cam.position.y > 12 ? 'air' : 'coast', U.uDay.value < .2); audio.tick(t, under ? 'dive' : 'air');
    if (fr++ % 3 === 0) R.shadowMap.needsUpdate = true; R.render(scene, cam); uiT += dt; labels(under); if (uiT > .2) { uiT = 0; ui.map(ui.tab === 'mon' && document.body.classList.contains('dock') ? $('#bigMap') : $('#miniMap')); if (innerWidth > 1180) ui.map($('#miniMap')); near(under); }
  };
  const labels = (under) => { const boxes = [], W = innerWidth, H = innerHeight, L = ui.labels.map((o) => { const s = o.s; v.set(s.x, Math.max(heightAt(s.x, s.z), 0) + (s.id === 'light' ? 5 : 3.4), s.z); const d = v.distanceTo(cam.position), vis = !under && d > 22 && !blocked(cam.position, v); v.project(cam); return { ...o, d: s === app.current ? 0 : d, vis: vis && v.z < 1 && Math.abs(v.x) < .96 && v.y < .8 && v.y > -.9, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; }).sort((a, b) => a.d - b.d); for (const o of L) { o.b.style.visibility = o.vis ? 'visible' : 'hidden'; if (!o.vis) continue; const w = o.s.name.length * 14 + 24, c = boxes.some((q) => Math.abs(q[0] - o.x) < (q[2] + w) / 2 && Math.abs(q[1] - o.y) < 32); o.b.classList.toggle('dot', c); if (!c) boxes.push([o.x, o.y, w]); o.b.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) translate(-50%,-100%)`; } };
  let lastNear = 99, warnT = 0; const near = (under) => { const sim = SC.simDistance(); let m = 99, who = ''; if (sim != null) { m = sim; who = '量測：情境中的浮潛客與海龜'; } else if (under) { for (const q of turtles) m = Math.min(m, q.p.distanceTo(cam.position) * SC.M); who = '量測：你的潛水視角與最近的海龜'; if (m < 5 && lastNear >= 5 && t - warnT > 12 && app.mode === 'manual' && app.grabbed) { warnT = t; audio.play('warn'); ui.toast('你離海龜不到 5 公尺，請慢慢退開'); } lastNear = m; } else { let b = null; for (const s of sw) if (s.d.kind !== 'diver') for (const q of turtles) { const d = q.p.distanceTo(s.g.position) * SC.M; if (d < m) { m = d; b = s; } } who = `量測：${b?.d.name || '浮潛客'}與最近的海龜（比例換算）`; } ui.dist(m, who); };
  frame(.016); await load(1, '準備好了'); $('#load').hidden = true; $('#loadMsg').hidden = true; $('.go').hidden = false; ui.modeState('manual'); ui.viewState('island'); ui.player(STATIONS[0], 0); narr.st = STATIONS[0];
  let last = performance.now(); R.setAnimationLoop((n) => { const raw = (n - last) / 1000; last = n; frame(clamp(raw, .001, .05)); if (document.body.classList.contains('intro') && !rig.tw) { rig.c.autoRotate = !rig.reduced; } if (raw < .15) { slow += raw; if (++frames === 90) { const a = slow / 90; if (a > .034 && ratio > .7) { ratio = Math.max(.7, ratio * .8); R.setPixelRatio(ratio); app.resize(); } frames = 0; slow = 0; } } });
  const begin = (m) => { document.body.classList.remove('intro'); audio.start(); if (innerWidth > 860) ui.open('st'); app.setMode(m); rig.c.autoRotate = false; if (m === 'auto') app.goStation(STATIONS[0], true); else { rig.go(STATIONS[0], 'island'); ui.toast('點選島上的站點，或拖曳旋轉視角'); } }; $('#goAuto').onclick = () => begin('auto'); $('#goFree').onclick = () => begin('manual');
  document.addEventListener('visibilitychange', () => { if (document.hidden && narr.playing) { narr.pause(); app.wasPlaying = true; } });
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); app.install = e; });
if ('serviceWorker' in navigator && !/[?&]nosw/.test(location.search)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
boot().catch((e) => { console.error(e); load(1, '載入失敗，請重新整理。若直接開啟檔案，請改用本機伺服器（見 README）。'); });
