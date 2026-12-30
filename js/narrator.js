// 語音導覽：優先使用 zh-TW 語音；沒有語音時以字幕計時播放
import { audio } from './audio.js';
const syn = window.speechSynthesis;
let voices = []; const load = () => { voices = syn?.getVoices() || []; }; load(); syn?.addEventListener?.('voiceschanged', () => { load(); narr.onVoices?.(); });
const pickVoice = () => { const tw = voices.filter((v) => /zh[-_]TW|Hant[-_]TW/i.test(v.lang)); return tw.find((v) => /HsiaoChen|Natural|Online/i.test(v.name)) || tw.find((v) => /Google|HanHan|Yating|Mei-?Jia|美佳/i.test(v.name)) || tw[0] || null; };
export const narr = {
  rate: 1, voiceOn: true, playing: false, st: null, i: 0, tok: 0,
  voice() { return pickVoice(); },
  play(st, i = 0) { this.st = st; this.i = i; this.playing = true; this._say(); },
  pause() { this.playing = false; this.tok++; clearTimeout(this.tm); clearTimeout(this.wd); syn?.cancel(); audio.duck(false); this.onState?.(); },
  resume() { if (this.st) { this.playing = true; this._say(); } },
  toggle() { this.playing ? this.pause() : this.resume(); },
  setRate(r) { this.rate = r; if (this.playing) this._say(true); },
  setVoice(on) { this.voiceOn = on; if (this.playing) this._say(true); },
  _say(again) {
    const tok = ++this.tok; clearTimeout(this.tm); clearTimeout(this.wd); syn?.cancel(); const line = this.st.say[this.i]; if (!line) return; const [shot, text] = line; this.onLine?.(this.st, this.i, again ? '' : shot, text); this.onState?.();
    const done = () => { if (tok !== this.tok) return; this.tok++; clearTimeout(this.tm); clearTimeout(this.wd); audio.duck(false); this.tm = setTimeout(() => { if (!this.playing) return; if (++this.i < this.st.say.length) this._say(); else { this.playing = false; this.onState?.(); this.onEnd?.(this.st); } }, 420 / this.rate); };
    const timed = () => { this.tm = setTimeout(done, (900 + text.length * 215) / this.rate); };
    const v = pickVoice(); if (!syn || !this.voiceOn || audio.cfg.mute || !v) { timed(); return; }
    const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-TW'; u.voice = v; u.rate = this.rate; u.volume = Math.min(1, audio.cfg.vol + .25); let started = false, t0 = performance.now(); u.onstart = () => { started = true; t0 = performance.now(); clearTimeout(this.wd); this.wd = setTimeout(done, (6000 + text.length * 420) / this.rate); audio.duck(true); }; u.onend = () => { if (tok !== this.tok) return; const el = (performance.now() - t0) * this.rate; // 部分裝置會立刻回報結束：改用字幕時間補足
      if (el < text.length * 70) { clearTimeout(this.wd); this.quick = (this.quick || 0) + 1; this.tm = setTimeout(done, (900 + text.length * 215 - el) / this.rate); } else done(); }; u.onerror = (e) => { if (tok === this.tok && e.error !== 'canceled' && e.error !== 'interrupted') { clearTimeout(this.wd); timed(); } };
    this.u = u; setTimeout(() => { if (tok === this.tok) syn.speak(u); }, 60); this.wd = setTimeout(() => { if (!started && tok === this.tok) { this.tok++; const t2 = this.tok; syn.cancel(); this.tm = setTimeout(() => { if (t2 === this.tok) { this.tok = tok; done(); } }, text.length * 200 / this.rate); } }, 3500);
  },
};
