// Tone.js 合成音景：高空海風、岸際海浪、水下水流與氣泡、互動提示音
const cfg = { vol: .7, mute: false };
let ready = false, master, layers = {}, bell, blip, bub, pad, duck, last = '', nextB = 0;
export const audio = {
  cfg, get ready() { return ready; },
  async start() {
    if (ready || !window.Tone) return; const T = window.Tone; try { await T.start(); } catch { return; }
    master = new T.Gain(cfg.mute ? 0 : cfg.vol).toDestination(); duck = new T.Gain(1).connect(master);
    const layer = (type, f, ft, rate, depth, extra) => { const g = new T.Gain(0).connect(duck), a = new T.Gain(1).connect(g), fl = new T.Filter(f, ft).connect(a), n = new T.Noise(type).connect(fl); n.start(); const l = new T.LFO(rate, 1 - depth, 1).connect(a.gain); a.gain.value = 0; l.start(); if (extra) new T.LFO(rate * .7, f * .6, f * 1.6).connect(fl.frequency).start(); return g; };
    layers = { wind: layer('pink', 520, 'bandpass', .11, .6, true), wave: layer('white', 900, 'lowpass', .13, .88, true), sea: layer('brown', 260, 'lowpass', .07, .4, true), night: new T.Gain(0).connect(duck) };
    const cr = new T.Oscillator(4300, 'sine').start(), cg = new T.Gain(0).connect(layers.night); cr.connect(cg); new T.LFO({ frequency: 13, min: 0, max: .05, type: 'square' }).connect(cg.gain).start();
    const rv = new T.Reverb({ decay: 4, wet: .5 }).connect(duck);
    pad = new T.PolySynth(T.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 2.5, decay: 1, sustain: .5, release: 4 }, volume: -27 }).connect(rv);
    bub = new T.Synth({ oscillator: { type: 'sine' }, envelope: { attack: .005, decay: .09, sustain: 0, release: .05 }, volume: -20 }).connect(rv);
    bell = new T.PolySynth(T.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: .005, decay: .35, sustain: 0, release: .4 }, volume: -15 }).connect(rv); blip = new T.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: .004, decay: .12, sustain: 0, release: .1 }, volume: -18 }).connect(master);
    ready = true; last = '';
  },
  scene(kind, night) { const k = kind + night; if (!ready || k === last) return; last = k; const mix = { air: [.42, .1, 0], coast: [.12, .42, 0], dive: [0, 0, .95] }[kind]; ['wind', 'wave', 'sea'].forEach((n, i) => layers[n].gain.rampTo(mix[i], 1.6)); layers.night.gain.rampTo(night && kind === 'coast' ? .5 : 0, 2); },
  tick(t, kind) { if (!ready || cfg.mute || t < nextB || document.hidden) return; nextB = t + (kind === 'dive' ? .5 + Math.random() * 2 : 9 + Math.random() * 6); try { const n = window.Tone.now() + .03; if (kind === 'dive') { const f = 380 + Math.random() * 700; bub.triggerAttackRelease(f, .06, n); bub.frequency.rampTo(f * 1.8, .08, n); if (Math.random() < .22) pad.triggerAttackRelease([['D3', 'A3', 'E4'], ['G3', 'D4', 'B4'], ['C3', 'G3', 'E4']][Math.random() * 3 | 0], 4, n + .1); } else pad.triggerAttackRelease([['D3', 'A3', 'F#4'], ['G3', 'D4', 'A4']][Math.random() * 2 | 0], 4, n); } catch { /* 忽略排程重疊 */ } },
  play(k) { if (!ready || cfg.mute) return; const n = window.Tone.now() + .02; try { if (k === 'click') blip.triggerAttackRelease('A5', .05, n); if (k === 'good') ['D5', 'F#5', 'A5'].forEach((q, i) => bell.triggerAttackRelease(q, .25, n + i * .09)); if (k === 'bad') ['E4', 'C4'].forEach((q, i) => bell.triggerAttackRelease(q, .3, n + i * .16)); if (k === 'badge') ['D5', 'A5', 'D6', 'F#6'].forEach((q, i) => bell.triggerAttackRelease(q, .4, n + i * .11)); if (k === 'warn') ['A5', 'A5'].forEach((q, i) => bell.triggerAttackRelease(q, .08, n + i * .15)); if (k === 'collect') blip.triggerAttackRelease('E6', .08, n); if (k === 'breath') bub.triggerAttackRelease(300, .15, n); } catch { /* 略 */ } },
  duck(on) { if (ready) duck.gain.rampTo(on ? .4 : 1, .4); },
  setVol(v) { cfg.vol = v; if (ready) master.gain.rampTo(cfg.mute ? 0 : v, .1); }, setMute(m) { cfg.mute = m; if (ready) master.gain.rampTo(m ? 0 : cfg.vol, .1); },
};
