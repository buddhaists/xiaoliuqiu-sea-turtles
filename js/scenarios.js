// 情境體驗：海龜之眼、太近了、沙灘之夜、救援決策、安全賞龜檢核、淨灘
import * as THREE from 'three';
import { U, waveAt, clamp, lerp, rng, part } from './world/shared.js';
import { heightAt, outward, sdAt } from './world/terrain.js';
import { jellyfish } from './world/life.js';
import { bagMesh } from './world/debris.js';
import { Turtle, turtleModel, animTurtle, hatchlingGeo } from './world/turtle.js';
import { swimmer } from './world/people.js';
import { mesh } from './world/landmarks.js';
import { state, save, cleaned } from './state.js';
import { audio } from './audio.js';

export const M = 1.7; // 情境中 1 單位 ≈ 1.7 公尺（依放大後的海龜與人物換算）
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let cur = null;
export const SCEN = {
  eye: { name: '海龜之眼', stage: 'believe', st: 'wugui', d: '用海龜的視角，分辨漂來的是食物還是塑膠' },
  chase: { name: '太近了', stage: 'believe', st: 'lobster', d: '看看一路追著拍照，海龜會發生什麼事' },
  light: { name: '沙灘之夜', stage: 'believe', st: 'geban', d: '關掉海岸燈光，幫幼龜找到大海' },
  clean: { name: '海廢清理', stage: 'act', st: 'zhongao', d: '清理 12 件海廢，並認識它們的來源' },
  distance: { name: '安全賞龜檢核', stage: 'act', st: 'lobster', d: '保持 5 公尺以上，陪海龜完成一次換氣' },
  rescue: { name: '118 救援決策', stage: 'act', st: 'dafu', d: '遇到被漁網纏住的海龜，你會怎麼做？' },
};
export const active = () => cur?.id || null;
export function quit(app) { if (!cur) return; const c = cur; cur = null; c.end?.(); app.scene.remove(c.g); app.rig.locked = false; app.rig.c.enabled = true; app.ui.scene(null); app.setHour(c.hour, true); app.sync(); app.rig.go(app.byId[c.st], 'coast', 1.6); app.ui.viewState('coast'); if (innerWidth > 860) app.ui.open('task'); }
export function tick(app, dt, t) { cur?.tick?.(dt, t); }
export async function start(id, app) {
  if (cur) quit(app); app.setMode('manual', true); const def = SCEN[id], st = app.byId[def.st], g = new THREE.Group(); app.scene.add(g); cur = { id, st: def.st, g, hour: app.env.hour }; app.current = st; app.ui.closeDock(); await RUN[id](app, st, g, cur);
}
const finish = (id) => { if (!state.scen.includes(id)) state.scen.push(id); save(); audio.play('good'); };

const RUN = {
  async eye(app, st, g, me) {
    const [ox, oz] = st.out, c = V(st.dive.x + ox * 9, -2.6, st.dive.z + oz * 9), fw = V(-oz, 0, ox); app.rig.locked = true; app.setHour(10, true); app.rig.fly(c.clone(), c.clone().addScaledVector(fw, 5), 2.5);
    const tl = turtleModel(1); g.add(tl); // 畫面下緣可見自己的前鰭
    const seq = ['jelly', 'bag', 'bag', 'jelly', 'bag', 'jelly']; const r = rng(Date.now() & 65535); for (let i = seq.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [seq[i], seq[j]] = [seq[j], seq[i]]; }
    let i = -1, ob = null, wait = true, plastic = 0, food = 0, missed = 0, k = 0;
    const next = () => { if (ob) g.remove(ob); i++; if (i >= seq.length) return sum(); ob = seq[i] === 'jelly' ? jellyfish() : bagMesh(); if (seq[i] === 'jelly') ob.scale.setScalar(.95); ob.traverse((q) => { q.renderOrder = 9; }); g.add(ob); k = 0; wait = false; app.ui.scene({ title: '海龜之眼', step: `${i + 1} / ${seq.length}`, text: '有東西漂過來了。你餓了，要吃嗎？', btn: [['吃掉', () => pick(true)], ['避開', () => pick(false)]] }); };
    const pick = (eat) => { if (wait) return; wait = true; k = 1; const bag = seq[i] === 'bag'; let s; if (bag && eat) { plastic++; s = '那是塑膠袋。它不會被消化，會留在你的腸胃裡。'; } else if (bag) s = '那是塑膠袋，你避開了。但真正的海龜沒有人提醒。'; else if (eat) { food++; s = '是水母，你吃到了一餐。'; } else { missed++; s = '其實是水母。你錯過了一餐。'; } audio.play(bag === eat ? 'bad' : 'good'); app.ui.scene({ title: '海龜之眼', step: `${i + 1} / ${seq.length}`, text: s, btn: [[i + 1 < seq.length ? '繼續游' : '看結果', next]] }); };
    const sum = () => { ob = null; finish('eye'); app.ui.scene({ title: '這一天的胃', text: `你吃到 ${food} 隻水母、吞下 ${plastic} 個塑膠袋，錯過 ${missed} 餐。${plastic ? '只要認錯一次，就可能付出健康甚至生命。' : '你每次都認出來了，但海龜每天都要面對這樣的選擇。'}問題不在海龜的眼力，而是塑膠不該出現在海裡。`, btn: [['再試一次', () => start('eye', app)], ['完成', () => quit(app)]] }); };
    me.tick = (dt, t) => { const P = app.cam.position; if (!app.rig.tw) { P.set(c.x, c.y + Math.sin(t * .8) * .1, c.z); app.cam.lookAt(c.x + fw.x * 5, c.y - .1 + Math.sin(t * .5) * .12, c.z + fw.z * 5); } tl.position.copy(P).addScaledVector(fw, -.72); tl.position.y -= .36; tl.rotation.y = Math.atan2(fw.x, fw.z); animTurtle(tl, t * 1.6, .7); tl.userData.head.visible = false;
      if (ob) { k = Math.min(1, k + dt * .11); const d = wait ? 2.5 : lerp(12, 3.1, k); ob.position.lerp(V(c.x + fw.x * d + ox * Math.sin(t * .4) * .3, c.y + .25 + Math.sin(t * .7) * .15, c.z + fw.z * d + oz * Math.sin(t * .4) * .3), wait ? clamp(dt * 3, 0, 1) : 1); ob.rotation.y = t * .25; ob.userData.tick(t); } };
    app.ui.scene({ title: '海龜之眼', text: '你現在是一隻年輕的綠蠵龜。海水有點混濁，前方的東西要靠近才看得清楚。請在它靠近時決定：吃，還是避開？', btn: [['開始', next]] });
  },

  async chase(app, st, g, me) { return distanceSim(app, st, g, me, true); },
  async distance(app, st, g, me) { return distanceSim(app, st, g, me, false); },

  async light(app, st, g, me) {
    app.setHour(21.5, true); const [ox, oz] = outward(-53, 24.5, 6), tx = -oz, tz = ox, base = V(-53, 0, 24.5); let k = 0; while (sdAt(base.x, base.z) > -3.6 && k++ < 40) { base.x -= ox * .3; base.z -= oz * .3; }
    const at = (a, b) => V(base.x + ox * a + tx * b, 0, base.z + oz * a + tz * b), geo = hatchlingGeo(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, emissive: 0x33423f });
    const L = [['民宿庭院燈', -3.2, -3.6], ['海岸路燈', -3.6, 1], ['遊客手機燈', -.6, 4.6]].map(([n, a, b], i) => { const p = at(a, b); p.y = heightAt(p.x, p.z); const post = mesh([part(new THREE.CylinderGeometry(.03, .04, i === 2 ? .35 : 1.1, 6), 0x59666a, [0, i === 2 ? .17 : .55, 0])]); post.position.copy(p); const bulb = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd98a })); bulb.position.copy(p).add(V(0, i === 2 ? .38 : 1.15, 0)); const l = new THREE.PointLight(0xffc46b, 14, 9, 1.6); l.position.copy(bulb.position); g.add(post, bulb, l); return { n, p, on: true, bulb, l }; });
    let H = [], ran = 0, tried = false; const spawn = () => { H.forEach((h) => g.remove(h.m)); H = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(geo, mat), p = at((i % 4) * .12 - .2, (i % 7 - 3) * .18); m.scale.setScalar(.34); m.position.copy(p); g.add(m); H.push({ m, a: Math.random() * 6, w: i * .22, s: .55 + Math.random() * .25, done: 0 }); } ran = 1; tried = true; show(); };
    const show = (msg) => { const on = L.filter((l) => l.on).length; app.ui.scene({ title: '沙灘之夜', text: msg || (ran ? '幼龜正在找最亮的方向。' : '幼龜剛鑽出沙面。海平面映著月光，岸上卻有三盞燈更亮。先直接放手讓牠們走，看看會發生什麼事。'), toggles: L.map((l) => [l.n, l.on, () => { l.on = !l.on; l.bulb.material.color.set(l.on ? 0xffd98a : 0x2b2f33); l.l.intensity = l.on ? 14 : 0; audio.play('click'); show(); }]), btn: ran ? [] : [[tried ? '再讓一窩幼龜出發' : '讓幼龜出發', spawn]] }); if (!ran && tried) app.ui.sceneNote(on ? `還有 ${on} 盞燈亮著` : '沙灘暗下來了'); };
    const sea1 = () => { const s = H.filter((h) => h.done === 1).length, on = L.filter((l) => l.on).length; ran = 0; if (s >= 12) { finish('light'); app.ui.scene({ title: '牠們回到海裡了', text: `${s} 隻幼龜抵達大海。沙灘暗下來，海平面就重新成為最亮的地方。關燈、使用遮罩或低色溫燈具，以及不在夜間沙灘開手電筒，都能幫上忙。`, btn: [['再看一次', () => { L.forEach((l) => { l.on = true; l.bulb.material.color.set(0xffd98a); l.l.intensity = 14; }); tried = false; show(); }], ['完成', () => quit(app)]] }); } else { audio.play('bad'); show(`只有 ${s} 隻抵達大海，其他 ${H.length - s} 隻被燈光引向陸地。在野外，牠們可能脫水、被車輾過或被捕食。${on ? '試著關掉燈，再放一窩。' : ''}`); } };
    const vw = at(-.1, .3); app.rig.locked = true; app.rig.fly(at(2.6, app.cam.aspect < .8 ? -13 : -8.6).setY(app.cam.aspect < .8 ? 6.6 : 4.6), vw.setY(heightAt(vw.x, vw.z) - .5), 2.8);
    me.tick = (dt, t) => { if (!ran) return; ran += dt; let left = 0; for (const h of H) { if (h.done) continue; h.w -= dt; if (h.w > 0) { left++; continue; } const p = h.m.position; let dx = ox * 1.0, dz = oz * 1.0; for (const l of L) if (l.on) { const a = l.p.x - p.x, b = l.p.z - p.z, d = Math.hypot(a, b) + .3, w = 5.2 / (d + .7); dx += a / d * w; dz += b / d * w; } const n = Math.hypot(dx, dz) || 1, wob = Math.sin(t * 3 + h.a) * .35; dx = dx / n - dz / n * wob; dz = dz / n + dx * wob; p.x += dx * h.s * dt; p.z += dz * h.s * dt; p.y = Math.max(heightAt(p.x, p.z), waveAt(p.x, p.z) - .05) + .01; h.m.rotation.set(0, Math.atan2(dx, dz) + Math.sin(t * 14 + h.a) * .15, Math.sin(t * 14 + h.a) * .12); if (heightAt(p.x, p.z) < U.uTide.value) h.done = 1; else if (L.some((l) => l.on && Math.hypot(l.p.x - p.x, l.p.z - p.z) < .45)) h.done = 2; else left++; } if (!left || ran > 18) sea1(); };
    me.end = () => { geo.dispose(); }; show();
  },

  async clean(app, st, g, me) {
    app.debris.scatter(st.dive, Math.max(0, 14 - app.debris.items.filter((o) => Math.hypot(o.x - st.dive.x, o.z - st.dive.z) < 9).length), 7, ['float']); app.debris.scatter({ x: st.x - st.out[0] * 1, z: st.z - st.out[1] * 1 }, 6, 5, ['sand']);
    const [ox, oz] = st.out, D = st.dive; app.rig.fly(V(D.x + ox * 6, 6.5, D.z + oz * 6), V(D.x - ox * 3, 0, D.z - oz * 3), 2.2); let shown = -1, base = cleaned(), ended = false;
    me.tick = () => { const n = cleaned() - base; if (n === shown || ended) return; shown = n; if (n >= 12) { ended = true; const k = state.clean, top = Object.entries(k).map(([a, b]) => `${app.DEBRIS[a][0]} ${b}`).join('、'); app.ui.scene({ title: '這片海面乾淨多了', text: `你的累計紀錄：${top}。淨灘時留下分類數量，才能追查來源、推動源頭減量。`, btn: [['完成', () => quit(app)]] }); return; } app.ui.scene({ title: '海廢清理', step: `${n} / 12`, text: '點一下漂流物或沙灘上的垃圾，把它收進網袋。可以拖曳旋轉視角。', meter: [n / 12, 'ok'], btn: [['看水下', () => app.rig.go(st, 'dive', 2)], ['看水面', () => app.rig.fly(V(D.x + ox * 6, 6.5, D.z + oz * 6), V(D.x - ox * 3, 0, D.z - oz * 3), 2)]] }); };
  },

  async rescue(app, st, g, me) {
    const D = st.dive, t0 = turtleModel(1.1); t0.position.set(D.x, 0, D.z); t0.rotation.y = 1; g.add(t0); const { netMesh } = await import('./world/debris.js'); const net = netMesh(); net.scale.set(1, .8, 1); g.add(net); app.rig.fly(V(D.x + st.out[0] * 4, 3, D.z + st.out[1] * 4), V(D.x, 0, D.z), 2.2);
    me.tick = (dt, t) => { t0.position.y = waveAt(D.x, D.z, t) - .06; net.position.copy(t0.position); net.position.y += .12; net.rotation.y = 1; animTurtle(t0, t * 1.4, .25, -.4); };
    const Q = [['海面上有一隻綠蠵龜被漁網纏住，牠還會抬頭換氣。你在岸邊，第一步要做什麼？', [['撥打 118，說明地點與海龜狀況', 1, '對。118 是海巡報案專線，他們會聯繫專業人員。'], ['跳下水，把網子扯開', 0, '海流和漁網也可能困住你，拉扯還會讓網線更深地割進傷口。'], ['先拍影片上傳，請大家來幫忙', 0, '圍觀會讓海龜更緊張，也延誤通報。']]], ['等待救援時，你可以做什麼？', [['保持距離與安靜，持續觀察並記錄位置', 1, '很好。位置和狀況的變化，是救援人員最需要的資訊。'], ['餵牠吃東西，補充體力', 0, '受傷或嗆水的海龜可能無法吞嚥，餵食反而危險。'], ['把牠推向外海', 0, '牠還纏著漁網，回到深水可能浮不上來換氣。']]], ['海龜嘴邊有一條魚線露出來，可以拉掉嗎？', [['不要拉，告訴救援人員', 1, '正確。魚線另一端可能勾著魚鉤，拉扯會割傷食道和腸道。'], ['輕輕拉出來就好', 0, '即使很輕，也可能造成嚴重的內傷。']]]]; let i = 0;
    const ask = (note) => { const [q, a] = Q[i]; app.ui.scene({ title: '118 救援決策', step: `${i + 1} / ${Q.length}`, text: note ? `${note} 再想一次：${q}` : q, col: true, btn: [...a].sort(() => Math.random() - .5).map(([s, ok, why]) => [s, () => { audio.play(ok ? 'good' : 'bad'); if (!ok) return ask(why); i++; app.ui.scene({ title: '118 救援決策', text: why, btn: [[i < Q.length ? '下一步' : '完成通報', () => (i < Q.length ? ask() : done())]] }); }]) }); };
    const done = () => { state.call = true; save(); g.remove(net); app.ui.scene({ title: '救援小組已到場', text: '海龜被送往專業機構檢查。研究顯示，受傷的海龜平均要五百天以上才能完全癒合。你的一通電話，讓牠有機會開始復原。', btn: [['完成', () => quit(app)]] }); }; ask();
  },
};

function distanceSim(app, st, g, me, chase) {
  const D = st.dive, [ox, oz] = st.out, tx = -oz, tz = ox, tu = new Turtle({ x: D.x, z: D.z, r: 4 }, 3), sw = swimmer({ id: chase ? 'bad' : 'me', kind: 'snorkel', color: chase ? 0xd64545 : 0x2aa198 }); tu.ctrl = null; g.add(tu.g, sw); const C = V(D.x + ox * 6, 0, D.z + oz * 6);
  tu.p.set(C.x, Math.max(heightAt(C.x, C.z) + .5, -3.2), C.z); let s = V(C.x + tx * 6.2, 0, C.z + tz * 6.2), stress = 0, hold = 0, air = 0, dir = 0, over = false, shots = 0, flee = 0, warned = 0, wander = 0; const dist = () => Math.hypot(tu.p.x - s.x, tu.p.z - s.z) * M; tu.state = 'x';
  app.rig.locked = true; const cp = V(C.x + ox * 7.4, 1.0, C.z + oz * 7.4), vw = app.cam.aspect < .8 ? 1.7 : 1; cp.x += ox * 7 * (vw - 1); cp.z += oz * 7 * (vw - 1); cp.y = -1.35; app.rig.fly(cp, V(C.x + tx * 1.8, -1.5, C.z + tz * 1.8), 2.4);
  const T = chase ? '太近了' : '安全賞龜檢核'; let started = false, uiT = 0;
  const txt = () => { if (chase) return shots === 0 ? '你扮演想拍照的浮潛客。海龜正在休息，要再靠近一點嗎？' : shots === 1 ? '海龜停止動作，轉頭看你。鏡頭裡還是有點小。' : '牠開始用力划水，想要離開。只差一點就能拍到特寫。'; return dir > 0 ? '正在靠近…' : dir < 0 ? '正在後退…' : '停在水面漂浮。'; };
  const draw = () => { const d = dist(); if (over) return; app.ui.scene({ title: T, text: started || chase ? txt() : '海龜正準備上浮換氣，牠有時會朝你游過來。讓距離維持在 5 到 12 公尺，直到牠完成換氣。低於 5 公尺，牠就會緊張。', live: started || chase ? [`${d.toFixed(1)} 公尺`, d < 5 ? '太近了，請退開' : d > 12 ? '有點遠，看不清楚' : '安全距離'] : null, bad: d < 5, meter: chase ? [stress, 'bad', '緊迫程度'] : started ? [hold, 'ok', '陪伴進度'] : null, btn: chase ? [['再靠近一點', nearer], ['停下來，退開', leave]] : started ? [['靠近', () => { dir = 1; draw(); }], ['停下', () => { dir = 0; draw(); }], ['後退', () => { dir = -1; draw(); }]] : [['開始', () => { started = true; draw(); }]] }); };
  const target = { d: dist() }; const nearer = () => { shots++; target.d = [10.5, 6.5, 4.2, 2.6][Math.min(3, shots)]; audio.play('click'); if (shots >= 3) flee = .01; draw(); }; const leave = () => { over = true; finish('chase'); app.ui.scene({ title: '你選擇退開', text: shots ? '海龜慢慢放鬆，浮上水面吸了一口氣。退後幾公尺，你看到的反而更多。' : '你沒有靠近，海龜繼續休息，接著從容地上浮換氣。這就是最好的觀察。', btn: [['看看追逐的後果', () => start('chase', app)], ['完成', () => quit(app)]] }); target.d = 11; stress = .1; tu.state = 'up'; };
  me.dist = () => dist();
  me.tick = (dt, t) => { const d = dist(), ux = (s.x - tu.p.x) / (d / M || 1), uz = (s.z - tu.p.z) / (d / M || 1); let v = 0;
    if (chase) { v = clamp((target.d - d) * .8, -2.2, 2.2); if (flee) { flee += dt; if (flee < 5) { tu.t.set(tu.p.x - tx * 6, tu.p.y - .2, tu.p.z - tz * 6); tu.steer(dt, 2.2); stress = 1; } if (flee > 3.6 && !over) { over = true; finish('chase'); audio.play('warn'); app.ui.scene({ title: '牠沒有換到氣就逃走了', text: '追逐讓海龜進入緊迫狀態。牠耗掉原本用來覓食和換氣的力氣，也可能因此離開熟悉的棲地。一位遊客追一次也許只有幾分鐘，但牠一天會遇到很多位遊客。', btn: [['重來，試著退開', () => start('chase', app)], ['完成', () => quit(app)]] }); } } else stress = lerp(stress, d < 5 ? .85 : d < 8 ? .45 : .1, dt); }
    else if (started && !over) { v = -dir * 1.5; wander += dt; const near = Math.sin(wander * .55) * 1.05; tu.t.set(tu.p.x + ux * near * 3, tu.p.y, tu.p.z + uz * near * 3); if (d >= 5 && d <= 12) hold += dt / 16; else if (d < 5) { stress += dt * .25; hold = Math.max(0, hold - dt / 20); if (t - warned > 2.5) { warned = t; audio.play('warn'); } } hold = clamp(hold, 0, 1); if (hold >= 1) { over = true; state.dist = true; save(); audio.play('good'); dir = 0; tu.state = 'up'; app.ui.scene({ title: '檢核通過', text: '海龜完成換氣，從容地潛回海底。記得這個感覺：看到牠靠近，就停下或慢慢退開，永遠不要擋住上方的水面。', btn: [['再練習一次', () => start('distance', app)], ['完成', () => quit(app)]] }); } }
    s.x += ux * v * dt / M * 1.2; s.z += uz * v * dt / M * 1.2; const surf = waveAt(s.x, s.z, t); sw.position.set(s.x, surf - .12, s.z); sw.rotation.y = Math.atan2(-ux, -uz); sw.rotation.x = .12; sw.userData.kick = Math.abs(v) > .1 ? 1.2 : .25; sw.userData.tick(t);
    if (tu.state === 'up') { air += dt; tu.t.set(tu.p.x + ox * .2, waveAt(tu.p.x, tu.p.z) - .05, tu.p.z + oz * .2); tu.steer(dt, .8, -.4); if (air > 2 && air < 9 && tu.p.y > -.35) { air = 9; app.snow.ripple(tu.p); audio.play('breath'); } } else if (!flee) { if (chase || !started) tu.t.set(C.x + tx * .3, -2.2 + Math.sin(t * .4) * .2, C.z + tz * .3); else tu.t.y = lerp(-2.6, -.6, hold); tu.steer(dt, chase ? .12 : .5); }
    uiT += dt; if (uiT > .2 && !over) { uiT = 0; app.ui.sceneLive(`${d.toFixed(1)} 公尺`, d < 5 ? '太近了，請退開' : d > 12 ? '有點遠，看不清楚' : '安全距離', d < 5, chase ? stress : hold, txt(), started || chase); } };
  draw();
}
export const simDistance = () => cur?.dist?.();
