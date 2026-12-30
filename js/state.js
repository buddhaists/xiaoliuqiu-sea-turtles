// 學習進度：存在本機 localStorage，不會傳送到任何伺服器
import { STATIONS, BADGES } from './data/content.js';
const KEY = 'liuqiu-turtle-v1';
const blank = () => ({ visited: [], face: false, scen: [], clean: {}, dist: false, call: false, pledges: [], met: [], badges: [] });
export const state = blank();
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* 私密模式等情況：僅保存在記憶體 */ }
const subs = new Set();
export const onChange = (f) => subs.add(f);
export const cleaned = () => Object.values(state.clean).reduce((a, b) => a + b, 0);
const SITES = STATIONS.length - 1;
export function progress() {
  const v = state.visited.filter((x) => x !== 'island').length;
  return { know: (v / SITES * .85 + (state.face ? .15 : 0)), believe: ['eye', 'chase', 'light'].filter((s) => state.scen.includes(s)).length / 3, act: (Math.min(1, cleaned() / 12) + (state.dist ? 1 : 0) + (state.call ? 1 : 0) + Math.min(1, state.pledges.length / 3)) / 4 };
}
export function save() {
  const ok = { tour: state.visited.filter((x) => x !== 'island').length >= SITES, face: state.face, empathy: progress().believe >= 1, clean: cleaned() >= 12, dist: state.dist, call: state.call, pledge: state.pledges.length >= 3 };
  const fresh = Object.keys(BADGES).filter((k) => ok[k] && !state.badges.includes(k)); state.badges.push(...fresh);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 略 */ }
  subs.forEach((f) => f(fresh));
}
export function reset() { Object.assign(state, blank()); save(); }
