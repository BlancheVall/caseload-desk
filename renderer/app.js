'use strict';
/* Caseload Desk: the page. All data lives in DB and is saved through the main process. */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function call(channel, arg) {
  const r = await window.api.call(channel, arg);
  if (!r.ok) { const e = new Error(r.message); e.code = r.code; throw e; }
  return r.value;
}

/* ---------- dates and money ---------- */
const DAY = 864e5;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mKey = d => iso(d).slice(0, 7);
const pd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const dayCache = new Map(), fmtCache = new Map();
let T0, TODAY, THIS, PREV;
function setToday() { T0 = new Date(); T0.setHours(0, 0, 0, 0); TODAY = iso(T0); THIS = mKey(T0); PREV = mKey(new Date(T0.getFullYear(), T0.getMonth() - 1, 1)); dayCache.clear(); }
setToday();
const days = s => { if (!s) return null; let v = dayCache.get(s); if (v === undefined) { const d = pd(s); dayCache.set(s, v = d ? Math.round((d - T0) / DAY) : null); } return v; };
const addDays = (s, n) => { const d = pd(s) || new Date(T0); d.setDate(d.getDate() + n); return iso(d); };
const DF = [false, true].map(y => new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}) })), MF = new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric' }), AUD = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
const fmt = (s, y = true) => { const k = (y ? 'y' : 'n') + s; let v = fmtCache.get(k); if (v === undefined) { const d = pd(s); fmtCache.set(k, v = d ? DF[+y].format(d) : 'not set'); } return v; };
const mLabel = k => { const m = /^(\d{4})-(\d{2})/.exec(k || ''); return m ? MF.format(new Date(+m[1], +m[2] - 1, 1)) : 'none yet'; };
const money = n => AUD.format(Number(n) || 0);
const hrs = m => (m / 60).toFixed(1).replace('.0', '') + ' h';
const uid = () => Math.random().toString(36).slice(2, 10);
/* Rules the person can change in Settings > General; applyPrefs sets them. */
let PREP = 183, DOCDAYS = 365, OVER = 10, UNDER = 20;
const P = () => SET.prefs || {};
function applyPrefs() {
  const p = P(), h = document.documentElement;
  if (p.theme === 'light' || p.theme === 'dark') h.dataset.theme = p.theme; else delete h.dataset.theme;
  h.classList.toggle('calm', p.motion === 'less');
  PREP = Math.round((p.reportMonths || 6) * 30.44); DOCDAYS = Math.round((p.docMonths || 12) * 30.44);
  OVER = p.overPts || 10; UNDER = p.underPts || 20;
}

const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>',
  report: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  note: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12.5h5"/>',
  wallet: '<path d="M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H3z"/><path d="M3 7V6a2 2 0 0 1 2-2h11M16.5 13.5h.01"/>',
  gear: '<g transform="translate(1.6 1.6) scale(.867)"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></g>',
  back: '<path d="m15 6-6 6 6 6"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  play: '<path d="M7 5v14l12-7z" fill="currentColor"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.200L5 10l5.2-1.800z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21c.7-4 3.7-6 7.5-6s6.8 2 7.5 6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  chev: '<path d="m7 10 5 5 5-5"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>'
};
const icCache = new Map();
const ic = (n, size) => { const k = n + '|' + (size || ''); let v = icCache.get(k); if (!v) icCache.set(k, v = icRaw(n, size).replace(/<(path|circle|rect)\b/g, '<$1 pathLength="1"')); return v; };
const icRaw = (n, size) => `<svg viewBox="0 0 24 24" ${size ? `width="${size}" height="${size}"` : ''} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

const KIND = {
  ot: { name: 'Occupational therapy', doc: 'OT Functional Capacity Assessment' },
  psych: { name: 'Psychology', doc: 'Psychologist support letter' },
  physio: { name: 'Physiotherapy', doc: 'Physiotherapy progress report' },
  speech: { name: 'Speech pathology', doc: 'Speech pathology report' },
  bsp: { name: 'Behaviour support', doc: 'Behaviour support plan review' },
  sw: { name: 'Support work', doc: 'Support worker progress summary' },
  sil: { name: 'Supported independent living', doc: 'SIL provider report' }
};
const kd = s => KIND[s.kind] || { name: s.label || 'Other support', doc: s.docName || 'Provider report' };
const TYPES = ['Phone call', 'Video call', 'Face to face', 'Email', 'Provider liaison'];

/* ---------- state ---------- */
let DB = { v: 1, clients: [] };
let SET = { rate: 100.14, rootFolder: '', hasKey: false, speech: false, trackActivity: true, asr: 'none', platform: '' };
const PAGE = 40;
const U = { noteLimit: PAGE, route: 'clients', sel: null, pane: 'detail', tab: 'summary', filter: 'all', q: '', noteClient: 'all', session: null, picking: false, capOpen: true, files: {}, listening: false, view: 'list', calMonth: THIS, showDone: false, blocked: false, locked: false };
let D = null;          // case note draft
let saveTimer = null, saving = Promise.resolve();
/* Saves run one at a time. flush() writes straight away whatever is still waiting, and resolves when it is on disk. */
function save(force) {
  clearTimeout(saveTimer); saveTimer = null;
  return saving = saving.then(() => call('store:save', { data: DB, force })).then(() => { U.unsaved = false; saveFailed = false; }, e => {
    if (e.code === 'DATA_CHANGED') return dataChanged();
    if (!saveFailed && e.code !== 'LOCKED') toast('Could not save your changes: ' + e.message + ' The app will keep trying.');
    saveFailed = true;
    if (!U.blocked && !saveTimer) saveTimer = setTimeout(save, 8000);
  });
}
let saveFailed = false;
const flush = () => (saveTimer || (U.unsaved && !U.blocked)) ? save() : saving;
/* Figures derived from the data are kept only until the current task ends, or until the data changes, whichever is first. */
let memo = new WeakMap(), lists = {}, memoLive = false;
function fresh() { memo = new WeakMap(); lists = {}; memoLive = false; }
function keep(c, k, fn) { if (!memoLive) { memoLive = true; queueMicrotask(fresh); } let m = memo.get(c); if (!m) memo.set(c, m = {}); return k in m ? m[k] : (m[k] = fn(c)); }
const keepList = (k, fn) => { if (!memoLive) { memoLive = true; queueMicrotask(fresh); } return lists[k] || (lists[k] = fn()); };
function persist() {
  fresh();
  if (U.blocked) return;
  clearTimeout(saveTimer); U.unsaved = true;
  saveTimer = setTimeout(save, 250);
}
const by = id => DB.clients.find(c => c.id === id);
const first = c => c.name.trim().split(/\s+/)[0];
const initials = c => c.name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const live = () => keepList('live', () => DB.clients.filter(c => !c.archived));
function fix(c) {
  for (const k of ['supports', 'notes', 'budgets', 'tasks', 'goals', 'contacts', 'expiries', 'hist']) c[k] = Array.isArray(c[k]) ? c[k] : [];
  c.docs = c.docs || {}; c.sc = c.sc || {}; c.name = String(c.name || 'Unnamed');
  c.notes.forEach(n => { n.date = String(n.date || ''); n.text = String(n.text || ''); n.type = String(n.type || TYPES[0]); n.mins = Number(n.mins) || 0; });
  c.tasks.forEach(t => { t.text = String(t.text || ''); });
  c.expiries.forEach(x => { x.type = String(x.type || 'Other document'); });
  return c;
}
const sorted = () => keepList('sorted', () => [...live()].sort((a, b) => endIn(a) - endIn(b)));

/* ---------- derived ---------- */
const endIn = c => days(c.planEnd) ?? 9999;
const startIn = c => days(c.planStart) ?? (endIn(c) - 365);
const elapsed = c => { const len = Math.max(1, endIn(c) - startIn(c)); return Math.min(100, Math.max(0, -startIn(c) / len * 100)); };
const stage = c => endIn(c) <= 60 ? 'due' : endIn(c) <= PREP ? 'prep' : 'later';
const age = c => { const d = pd(c.dob); if (!d) return null; let a = T0.getFullYear() - d.getFullYear(); if (T0 < new Date(T0.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
const docOf = (c, s) => c.docs[s.id] || {};
const docState = (c, s) => { const d = docOf(c, s); if (d.date && -days(d.date) <= DOCDAYS) return 'ok'; if (d.req) return 'requested'; return d.date ? 'old' : 'missing'; };
const ready = c => c.supports.length ? c.supports.filter(s => docState(c, s) === 'ok').length / c.supports.length : 1;
const rate = c => Number(c.sc.rate) || Number(SET.rate) || 100.14;
const roundUp = m => SET.round6 ? Math.ceil(m / 6) * 6 : m;
const billMin = n => n.bill === false ? 0 : n.billed != null ? Number(n.billed) || 0 : roundUp(Number(n.mins) || 0);
const noteRate = (c, n) => Number(n.rate) || rate(c);
const amount = (c, n) => Math.round(billMin(n) * noteRate(c, n) / 60 * 100 + 1e-6) / 100;      // dollars, to the cent
const inPlan = (c, n) => !c.planStart || n.date >= c.planStart;                                 // notes from an earlier plan drew on that plan's hours
const usedMin = c => (Number(c.sc.priorMin) || 0) + c.notes.reduce((t, n) => t + (inPlan(c, n) ? billMin(n) : 0), 0);
const fund = c => keep(c, 'fund', fundNow);
function fundNow(c) {
  const bud = (Number(c.sc.hours) || 0) * 60, used = usedMin(c), pct = bud ? used / bud * 100 : 0, gap = pct - elapsed(c);
  return { bud, used, left: bud - used, pct, gap, st: !bud ? 'on' : pct > 100 || gap > OVER ? 'over' : gap < -UNDER ? 'under' : 'on' };
}
const budSt = (b, c) => { const pct = b.total ? b.spent / b.total * 100 : 0, gap = pct - elapsed(c); return { pct, gap, st: !b.total ? 'on' : pct > 100 || gap > OVER ? 'over' : gap < -UNDER ? 'under' : 'on' }; };
const allBud = c => keep(c, 'bud', allBudNow);
function allBudNow(c) {
  const f = fund(c), out = c.budgets.map(b => ({ name: b.name, spent: Number(b.spent) || 0, total: Number(b.total) || 0, ...budSt(b, c) }));
  if (f.bud) out.push({ name: 'Support coordination', spent: f.used / 60 * rate(c), total: f.bud / 60 * rate(c), pct: f.pct, gap: f.gap, st: f.st });
  return out;
}
const worst = c => keep(c, 'worst', c => { const s = allBud(c).map(b => b.st); return s.includes('over') ? 'over' : s.includes('under') ? 'under' : 'on'; });
const planManaged = c => !!c.pm && !/ndia|agency|self/i.test(c.pm);
const stmtCurrent = c => !!c.stmt && c.stmt.period >= PREV;
const reviewed = c => c.reviewed === THIS;
const todo = () => sorted().filter(c => stage(c) !== 'later').flatMap(c => c.supports.filter(s => ['missing', 'old'].includes(docState(c, s))).map(s => ({ c, s })));

function reminders() {
  const R = [], cl = sorted();
  cl.filter(c => stage(c) === 'due').forEach(c => R.push({ t: `Progress report for ${c.name}`, s: `Plan ends ${fmt(c.planEnd)}`, chip: ['warn', endIn(c) < 0 ? 'Plan ended' : `${endIn(c)} days`], act: 'open', id: c.id }));
  cl.filter(c => endIn(c) > PREP && endIn(c) - PREP <= 30).forEach(c => R.push({ t: `Report prep opens for ${c.name}`, s: `Opens ${fmt(addDays(c.planEnd, -PREP))}`, chip: ['info', `in ${endIn(c) - PREP} days`], act: 'open', id: c.id }));
  const st = live().filter(c => planManaged(c) && !stmtCurrent(c)).length;
  if (st) R.push({ t: `${st} ${mLabel(PREV)} statement${st === 1 ? '' : 's'} to read`, s: 'Monthly statements from the plan manager', chip: ['info', 'New'], act: 'go', id: 'funding' });
  const rv = live().filter(reviewed).length;
  if (live().length && rv < live().length) R.push({ t: `${mLabel(THIS)} funding review`, s: `${rv} of ${live().length} participants checked`, chip: ['', 'Monthly'], act: 'go', id: 'funding' });
  live().filter(c => worst(c) !== 'on').forEach(c => R.push({ t: `Check funding for ${c.name}`, s: allBud(c).filter(b => b.st !== 'on').map(b => b.name + (b.st === 'over' ? ' running ahead' : ' under-used')).join(', '), chip: [worst(c) === 'over' ? 'crit' : 'warn', worst(c) === 'over' ? 'Over' : 'Under'], act: 'openFunding', id: c.id }));
  const od = openTasks().filter(x => days(x.t.due) != null && days(x.t.due) <= 0);
  if (od.length) R.unshift({ t: `${od.length} task${od.length === 1 ? '' : 's'} due`, s: od.slice(0, 2).map(x => x.t.text).join(' · '), chip: ['crit', 'Due'], act: 'go', id: 'tasks' });
  live().forEach(c => c.expiries.filter(x => days(x.date) != null && days(x.date) <= 30).forEach(x => R.push({ t: `${x.type} for ${c.name}`, s: `${x.name ? x.name + ' · ' : ''}${days(x.date) < 0 ? 'Expired' : 'Expires'} ${fmt(x.date)}`, chip: [days(x.date) < 0 ? 'crit' : 'warn', days(x.date) < 0 ? 'Expired' : `${days(x.date)} days`], act: 'openFiles', id: c.id })));
  return R;
}

/* ---------- small pieces ---------- */
const stageChip = c => { const st = stage(c), e = endIn(c);
  return e < 0 ? `<span class="chip crit">Plan ended ${-e} days ago</span>` : st === 'due' ? `<span class="chip warn">Report due in ${e} days</span>`
    : st === 'prep' ? `<span class="chip info">Prep open · ${e} days left</span>` : `<span class="chip">Prep opens in ${e - PREP} days</span>`; };
const docChip = (c, s) => { const d = docOf(c, s), st = docState(c, s);
  return st === 'ok' ? `<span class="chip ok">Current · ${fmt(d.date)}</span>` : st === 'requested' ? `<span class="chip info">Requested ${fmt(d.req, false)}</span>`
    : st === 'old' ? `<span class="chip crit">Out of date · ${fmt(d.date)}</span>` : '<span class="chip crit">Missing</span>'; };
const docBtn = (c, s) => { const st = docState(c, s), a = `data-id="${c.id}" data-kind="${s.id}"`;
  return st === 'ok' ? `<button class="btn sm ghost" data-act="evidence" ${a}>Update</button>`
    : st === 'requested' ? `<button class="btn sm" data-act="evidence" ${a}>Add report</button>`
    : `<button class="btn sm ghost" data-act="evidence" ${a}>Add report</button><button class="btn sm" data-act="request" ${a}>Request</button>`; };
const stChip = st => st === 'over' ? '<span class="chip crit">Running ahead</span>' : st === 'under' ? '<span class="chip warn">Under-used</span>' : '<span class="chip ok">On track</span>';
const bar = (b, c, big) => `<div class="fund ${b.st}${big ? ' big' : ''}" title="${Math.round(b.pct)}% used, ${Math.round(elapsed(c))}% of plan elapsed"><i style="width:${Math.min(100, b.pct)}%"></i><b style="left:${elapsed(c)}%"></b></div>`;
const ring = p => { const C = 2 * Math.PI * 18; return `<div class="ring${p === 1 ? ' full' : ''}"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18"/><circle class="v" cx="22" cy="22" r="18" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}"/></svg><span class="num">${Math.round(p * 100)}%</span></div>`; };
const closeX = `<button data-act="closeAll" aria-label="Close" style="color:var(--muted)">${ic('x', 20)}</button>`;
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#toasts').append(t); setTimeout(() => t.remove(), 4200); }
function layers() { for (const id of ['modal', 'drawer']) { const el = $('#' + id); el.inert = U.locked || !el.classList.contains('on'); } }
function showModal(html, wide, locked) { const m = $('#modal'); m.className = 'modal' + (wide ? ' wide' : ''); m.innerHTML = html; m.classList.add('on'); m.dataset.locked = locked ? '1' : ''; $('#scrim').classList.add('on'); layers(); }
function busy(text) { showModal(`<div class="busy"><span class="spin"></span><span>${esc(text)}</span></div>`, false, true); }
/* A case note that has been typed but not saved is not thrown away by one stray click or Esc. */
let discardAt = 0;
const noteDirty = () => !!D && $('#drawer').classList.contains('on') && !!$('#nText') && (D.timed || $('#nText').value.trim() !== (D.raw || '').trim());
function closeAll() {
  if ($('#modal').dataset.locked === '1') return;
  if ($('#modal').classList.contains('on') && $('#drawer').classList.contains('on')) return closeModal();      // a dialog over the note: close only the dialog
  if (noteDirty() && Date.now() - discardAt > 4000) { discardAt = Date.now(); return toast('This case note is not saved. Close again to discard it.'); }
  forceClose();
}
function forceClose() { $('#modal').dataset.locked = ''; ['drawer', 'modal', 'scrim'].forEach(i => $('#' + i).classList.remove('on')); D = null; layers(); if (U.conflict) setTimeout(showConflict); }
function aiFail(e) { forceClose(); toast(e.message || 'Something went wrong.'); }

/* ---------- navigation ---------- */
const ROUTES = [['overview', 'Overview', 'home'], ['clients', 'Participants', 'people'], ['tasks', 'Tasks', 'tasks'], ['reports', 'Progress reports', 'report'], ['funding', 'Funding', 'wallet'], ['notes', 'Case notes', 'note']];
/* One white block sits behind the current section and slides to the next one; the new icon then draws itself. */
let navWas = null;
function navMark() {
  const cur = $('.rail [aria-current="page"]'), ind = $('#navInd'), rail = $('.rail');
  if (!cur || !ind) return;
  let x = 0, y = 0;
  for (let e = cur; e && e !== rail; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  ind.style.transform = `translate(${x}px, ${y}px)`;
  if (navWas !== null && navWas !== cur.dataset.id) cur.classList.add('drawn');
  if (!ind.classList.contains('on')) { ind.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => ind.classList.add('ready'))); }
  navWas = cur.dataset.id;
}
window.addEventListener('resize', () => { const ind = $('#navInd'); if (!ind) return; ind.classList.remove('ready'); navMark(); requestAnimationFrame(() => ind.classList.add('ready')); });
setTimeout(() => { const r = $('.rail'); if (r) r.classList.remove('intro'); }, 1600);
function renderNav() {
  const n = todo().length, od = openTasks().some(x => days(x.t.due) != null && days(x.t.due) < 0);
  const b = ([r, l, i]) => `<button data-act="go" data-id="${r}" ${U.route === r || (r === 'settings' && U.route === 'usage') ? 'aria-current="page"' : ''} data-tip="${l}" aria-label="${l}">${ic(i)}${(r === 'reports' && n) || (r === 'tasks' && od) || (r === 'settings' && !SET.hasKey) ? '<i class="pip"></i>' : ''}</button>`;
  $('#nav').innerHTML = ROUTES.map(b).join('');
  queueMicrotask(navMark);
  $('#navFoot').innerHTML = `<button data-act="search" data-tip="Search · Ctrl K" aria-label="Search">${ic('search')}</button>${SET.hasPin ? `<button data-act="lock" data-tip="Lock now" aria-label="Lock now">${ic('lock')}</button>` : ''}` + b(['settings', 'Settings', 'gear']);
}

/* ---------- views ---------- */
function vWelcome() {
  return `<div class="welcome"><div class="eyebrow">Caseload Desk</div><h1>Start with your first participant.</h1>
    <p class="lede">Everything you add is saved on this computer. You can type a profile in, or let Claude read one from a Word document once you have set up Claude in Settings.</p>
    <div class="acts"><button class="btn" data-act="newClient">${ic('plus')}Add a participant</button><button class="btn ghost" data-act="importProfile">Import from Word</button><button class="btn ghost" data-act="sample">Load sample data</button></div>
    <p class="hint">Sample data adds eight made-up participants so you can look around. You can delete them afterwards.</p></div>`;
}
function vOverview() {
  if (!DB.clients.length) return vWelcome();
  const h = new Date().getHours(), hi = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const inPrep = live().filter(c => stage(c) !== 'later'), td = todo(), off = live().filter(c => worst(c) !== 'on'), R = reminders();
  const A = -30, B = 365, x = o => (Math.min(100, Math.max(0, (o - A) / (B - A) * 100))).toFixed(2) + '%';
  let ticks = ''; const m = new Date(T0.getFullYear(), T0.getMonth() + 1, 1);
  for (let i = 0; i < 12; i++) { const d = new Date(m.getFullYear(), m.getMonth() + i, 1), o = Math.round((d - T0) / DAY); if (o < B - 12) ticks += `<div class="hz-tick" style="left:${x(o)}"><span>${d.toLocaleDateString('en-AU', { month: 'short' })}${d.getMonth() === 0 ? ' ' + d.getFullYear() : ''}</span></div>`; }
  const rows = sorted().map((c, i) => { const st = stage(c), e = endIn(c);
    return `<button class="hz-row" data-act="open" data-id="${c.id}" title="Plan ends ${fmt(c.planEnd)}"><span class="hz-name">${esc(c.name)}</span>
      <span class="hz-track"><span class="hz-plan" style="left:${x(startIn(c))};right:calc(100% - ${x(e)})"></span>
      <span class="hz-prep ${st}" style="left:${x(e - PREP)};right:calc(100% - ${x(e)});animation-delay:${i * 45}ms"></span><span class="hz-dot" style="left:${x(e)}"></span></span>
      <span class="hz-days num">${e} d</span></button>`; }).join('');
  const recent = live().flatMap(c => c.notes.map(n => ({ c, n }))).sort(newest).slice(0, 4);
  return `<div class="view"><header class="head"><div><div class="eyebrow">${new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      <h1 class="title">${hi}.</h1><p class="lede">${inPrep.length} progress report${inPrep.length === 1 ? ' is' : 's are'} in preparation and ${td.length} provider document${td.length === 1 ? '' : 's'} still need${td.length === 1 ? 's' : ''} chasing.</p></div>
      <button class="btn" data-act="newNote">${ic('plus')}New case note</button></header>
    <div class="tiles"><button class="tile" data-act="go" data-id="clients"><b class="num">${live().length}</b><span>Participants</span></button>
      <button class="tile" data-act="go" data-id="reports"><b class="num">${inPrep.length}</b><span>Reports in preparation</span></button>
      <button class="tile ${td.length ? 'crit' : ''}" data-act="go" data-id="reports"><b class="num">${td.length}</b><span>Documents to chase</span></button>
      <button class="tile ${off.length ? 'warn' : ''}" data-act="go" data-id="funding"><b class="num">${off.length}</b><span>Budgets off track</span></button></div>
    <section class="card"><div class="card-h"><h2>Plan horizon</h2><div class="legend"><span><i class="due"></i>Report due within 60 days</span><span><i></i>Prep window open</span><span><i class="later"></i>Prep window ahead</span><span><i class="dot"></i>Plan end</span></div></div>
      <div class="hz"><div class="hz-rows">${rows}<div class="hz-overlay">${ticks}<div class="hz-today" style="left:${x(0)}"><span>Today</span></div></div></div></div></section>
    <div class="grid2"><section class="card"><div class="card-h"><h2>Reminders</h2><small>${R.length}</small></div>
        <div class="rows">${R.map(r => `<button class="row" style="width:100%;text-align:left" data-act="${r.act}" data-id="${r.id}"><span class="grow"><span class="t" style="display:block">${esc(r.t)}</span><span class="s">${esc(r.s)}</span></span><span class="chip ${r.chip[0]}">${r.chip[1]}</span></button>`).join('') || '<p class="empty">Nothing needs you right now.</p>'}</div></section>
      <div class="stack"><section class="card"><div class="card-h"><h2>To chase</h2><button class="link" data-act="go" data-id="reports">All reports</button></div>
        <div class="rows">${td.slice(0, 5).map(({ c, s }) => `<div class="row"><div class="grow"><div class="t">${esc(kd(s).doc)}</div><div class="s">${esc(c.name)} · ${esc(s.provider)}</div></div>${docChip(c, s)}<button class="btn sm" data-act="request" data-id="${c.id}" data-kind="${s.id}">Request</button></div>`).join('') || '<p class="empty">Nothing to chase. Every open report has its documents.</p>'}</div></section>
      <section class="card"><div class="card-h"><h2>Recent case notes</h2><button class="link" data-act="go" data-id="notes">All notes</button></div>
        <div class="rows">${recent.map(({ c, n }) => `<button class="row" style="text-align:left;width:100%" data-act="open" data-id="${c.id}"><span class="avatar">${esc(initials(c))}</span><span class="grow"><span class="t" style="display:block">${esc(c.name)}</span><span class="s">${esc(n.type)} · ${n.mins} min · ${n.date === TODAY ? 'Today' : fmt(n.date, false)}</span></span></button>`).join('') || '<p class="empty">No case notes yet.</p>'}</div></section></div></div></div>`;
}

function clientRows() {
  const q = U.q.trim().toLowerCase(), arch = U.filter === 'arch';
  const list = (arch ? DB.clients.filter(c => c.archived) : sorted()).filter(c => (!q || c.name.toLowerCase().includes(q) || c.supports.some(s => (s.provider || '').toLowerCase().includes(q)))
    && (U.filter === 'all' || arch || (U.filter === 'prep' && stage(c) !== 'later') || (U.filter === 'fund' && worst(c) !== 'on')));
  return list.map(c => `<button class="ci${c.id === U.sel ? ' on' : ''}" data-act="open" data-id="${c.id}"><span class="avatar">${esc(initials(c))}</span>
    <span class="grow"><span class="t">${esc(c.name)}</span><span class="s num">${c.archived ? 'Archived ' + fmt(c.archived) : 'Plan ends ' + fmt(c.planEnd)}</span></span>
    <span class="end"><span class="pips" title="Report documents">${c.supports.map(s => `<i class="${docState(c, s)}"></i>`).join('')}</span><span class="s num">${c.archived ? '' : endIn(c) + ' d'}</span></span></button>`).join('')
    || '<p class="empty" style="padding:16px 22px">No participants match.</p>';
}
function vClients() {
  if (!DB.clients.length) return vWelcome();
  const arc = DB.clients.filter(c => c.archived).length;
  if (!arc && U.filter === 'arch') U.filter = 'all';
  if (!live().length) U.filter = 'arch';
  if (!by(U.sel)) U.sel = (U.filter === 'arch' ? DB.clients.find(c => c.archived) : sorted()[0]).id;
  const n = { all: live().length, prep: live().filter(c => stage(c) !== 'later').length, fund: live().filter(c => worst(c) !== 'on').length, arch: arc };
  return `<div class="split${U.pane === 'list' ? ' showlist' : ''}"><div class="list"><header>
    <div class="spread"><h1>Participants</h1><span class="inline"><button class="btn sm ghost" data-act="importProfile" title="Read a profile from a Word document">Import</button><button class="btn sm" data-act="newClient">${ic('plus')}Add</button></span></div>
    <label class="search">${ic('search')}<input id="q" placeholder="Search by name or provider" value="${esc(U.q)}" autocomplete="off"><kbd>/</kbd></label>
    <div class="fl">${[['all', 'All'], ['prep', 'In prep'], ['fund', 'Budget'], ...(arc ? [['arch', 'Archived']] : [])].map(([k, l]) => `<button data-act="filter" data-id="${k}" aria-pressed="${U.filter === k}">${l} ${n[k]}</button>`).join('')}</div></header>
    <div id="clist">${clientRows()}</div></div>${vClient(by(U.sel))}</div>`;
}

const newest = (a, b) => (b.n || b).date.localeCompare((a.n || a).date);
const moreBtn = total => total > U.noteLimit ? `<div class="morerow"><button class="btn sm ghost" data-act="moreNotes">Show ${Math.min(PAGE * 2, total - U.noteLimit)} more</button><span class="hint">${total - U.noteLimit} older note${total - U.noteLimit === 1 ? '' : 's'} not shown</span></div>` : '';
function noteHtml(c, n, showName) {
  const bm = billMin(n), g = (n.goals || []).map(id => c.goals.find(x => x.id === id)).filter(Boolean);
  return `<article class="note"><div class="note-h">${showName ? `<b>${esc(c.name)}</b>` : ''}<span class="chip plain">${esc(n.type)}</span><span class="num">${n.date === TODAY ? 'Today' : fmt(n.date)}</span><span class="num">${n.mins} min · ${n.bill === false ? 'not billed' : (bm !== n.mins ? `billed as ${bm} min · ` : '') + money(amount(c, n))}${inPlan(c, n) ? '' : ' · earlier plan'}</span><button class="edit" data-act="editNote" data-id="${c.id}" data-kind="${n.id}">Edit</button></div><p>${esc(n.text)}</p>${g.length ? `<div class="tags">${g.map(x => `<span class="chip plain" title="${esc(x.text)}">${esc(shorten(x.text, 56))}</span>`).join('')}</div>` : ''}</article>`;
}
function vSummary(c) {
  const f = fund(c), open = c.tasks.filter(t => !t.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  return `<div class="grid2"><div class="stack">
    <section class="card"><div class="card-h"><h2>Supports and report documents</h2><span class="inline">${c.supports.length ? ring(ready(c)) : ''}<button class="btn sm ghost" data-act="newSupport" data-id="${c.id}">${ic('plus')}Support</button></span></div>
      <div class="rows">${c.supports.map(s => `<div class="row"><div class="grow"><button class="t" style="text-align:left" data-act="editSupport" data-id="${c.id}" data-kind="${s.id}" title="Edit this support">${esc(kd(s).name)}</button><div class="s">${esc([s.provider, s.freq].filter(Boolean).join(' · ') || 'No provider yet')}</div><div class="s" style="margin-top:4px">${esc(kd(s).doc)}</div></div>
        <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">${docChip(c, s)}<span class="inline">${docBtn(c, s)}</span></div></div>`).join('') || '<p class="empty">No supports yet. Add the services this participant receives so the report checklist can be built.</p>'}</div></section>
    <section class="card"><div class="card-h"><h2>Tasks</h2><button class="btn sm ghost" data-act="taskNew" data-id="${c.id}">${ic('plus')}Task</button></div>
      <div class="rows">${open.map(t => taskRow(c, t)).join('') || '<p class="empty">Nothing to follow up.</p>'}</div></section></div>
    <div class="stack"><section class="card"><div class="card-h"><h2>Support coordination budget</h2>${f.bud ? stChip(f.st) : ''}</div>
      ${f.bud ? `<div class="bigfig num">${money(f.left / 60 * rate(c))}</div><div style="color:var(--muted);font-size:13.5px;margin-top:4px">left of ${money(f.bud / 60 * rate(c))} · ${hrs(f.left)} at ${money(rate(c))}/h</div>
      ${bar({ ...f, pct: f.pct }, c, true)}<dl class="kv num"><dt>Budget used</dt><dd>${Math.round(f.pct)}% · ${hrs(f.used)}</dd><dt>Plan elapsed (marker)</dt><dd>${Math.round(elapsed(c))}%</dd>
      <dt>Pace</dt><dd>${f.st === 'on' ? 'Within range' : f.st === 'over' ? Math.round(f.gap) + ' points ahead of plan time' : Math.round(-f.gap) + ' points behind plan time'}</dd></dl>`
      : '<p class="empty">No support coordination hours set. Add them in the profile to track the budget from your case notes.</p>'}</section>
    <section class="card"><div class="card-h"><h2>Plan</h2>${stageChip(c)}</div>
      <dl class="kv num"><dt>Plan start</dt><dd>${fmt(c.planStart)}</dd><dt>Plan end</dt><dd>${fmt(c.planEnd)}</dd><dt>Report prep opens</dt><dd>${fmt(addDays(c.planEnd, -PREP))}</dd><dt>Plan manager</dt><dd>${esc(c.pm || 'not set')}</dd></dl>
      ${stage(c) !== 'later' ? `<button class="btn sm" style="margin-top:16px" data-act="draft" data-id="${c.id}">${ic('spark')}Draft progress report</button>` : ''}</section>
    ${vContacts(c)}</div></div>`;
}
function vNoteList(c) {
  return `<section class="card"><div class="card-h"><h2>Case notes</h2><small>${c.notes.length} on file</small></div>
    ${[...c.notes].sort(newest).slice(0, U.noteLimit).map(n => noteHtml(c, n)).join('') || '<p class="empty">No case notes yet. Start a check-in to record the first one.</p>'}${moreBtn(c.notes.length)}</section>`;
}
function vClient(c) {
  const meta = [age(c) != null ? 'Age ' + age(c) : '', c.ndis ? 'NDIS ' + c.ndis : '', c.pm].filter(Boolean).join(' · ');
  const tabs = [['summary', 'Summary'], ['notes', 'Notes'], ['goals', 'Goals'], ['files', 'Files'], ['funding', 'Funding']];
  if (!tabs.some(t => t[0] === U.tab)) U.tab = 'summary';
  return `<div class="det"><button class="back" data-act="showList">${ic('back')}Participants</button>
    <header class="chead"><div><div class="meta num">${esc(meta)}</div><h1>${esc(c.name)}</h1></div>${c.archived ? '<span class="chip">Archived</span>' : stageChip(c)}
      <div class="acts"><button class="btn ghost" data-act="editClient" data-id="${c.id}">${ic('edit')}Profile</button>${c.archived ? `<button class="btn" data-act="restore" data-id="${c.id}">Restore</button>`
      : `<button class="btn ghost" data-act="newNote" data-id="${c.id}">${ic('plus')}Case note</button><button class="btn" data-act="startFor" data-id="${c.id}">${ic('play')}Start check-in</button>`}</div></header>
    <div class="seg tabs">${tabs.map(([k, l]) => `<button data-act="tab" data-id="${k}" aria-pressed="${U.tab === k}">${l}</button>`).join('')}</div>
    ${({ notes: vNoteList, goals: vGoals, files: vFiles, funding: vFund }[U.tab] || vSummary)(c)}</div>`;
}

/* files: the participant's real folder */
const CATS = [['Allied health and provider reports', /report|assessment|fca|letter|review|summary/i], ['Service agreements', /agreement|\bsa\b|schedule of support/i], ['Consent forms', /consent/i], ['Plan manager statements', /statement/i], ['NDIS plan', /\bplan\b/i]];
const catOf = f => { const hay = f.rel.replace(/[\\/]/g, ' '); if (/statement/i.test(hay)) return 'Plan manager statements'; if (/consent/i.test(hay)) return 'Consent forms'; if (/agreement/i.test(hay)) return 'Service agreements'; const hit = CATS.find(([, re]) => re.test(hay)); return hit ? hit[0] : 'Other files'; };
function loadFiles(c, force) {
  const st = U.files[c.id];
  if (st && st.loading) return st.loading;
  if (!c.folder || (st && !force)) return Promise.resolve();
  const loading = call('files:list', { folder: c.folder }).then(list => { U.files[c.id] = { list }; }, e => { U.files[c.id] = { error: e.message }; }).then(() => { if (U.route === 'clients' && U.sel === c.id && U.tab === 'files') refresh(); });
  U.files[c.id] = { loading };
  return loading;
}
const vFiles = c => vExpiries(c) + vFolder(c);
function vFolder(c) {
  if (!c.folder) return `<section class="card"><div class="card-h"><h2>Files</h2></div><p class="empty">No folder is linked to ${esc(first(c))} yet. Link the OneDrive folder that holds this participant's reports, agreements and consent forms.</p>
    <div class="inline" style="margin-top:14px;justify-content:flex-start"><button class="btn" style="flex:none" data-act="linkFolder" data-id="${c.id}">${ic('folder')}Choose folder</button>${SET.rootFolder ? `<button class="btn ghost" data-act="makeFolder" data-id="${c.id}">Create a folder for ${esc(first(c))}</button>` : ''}</div></section>`;
  loadFiles(c);
  const st = U.files[c.id] || {}, list = st.list || [], groups = {};
  list.forEach(f => (groups[catOf(f)] = groups[catOf(f)] || []).push(f));
  const order = [...CATS.map(x => x[0]), 'Other files'].filter(k => groups[k]);
  return `<section class="card"><div class="card-h"><h2>Files</h2><span class="inline"><button class="btn sm ghost" data-act="reloadFiles" data-id="${c.id}">Refresh</button><button class="btn sm ghost" data-act="openFolder" data-id="${c.id}">${ic('folder')}Open folder</button><button class="btn sm" data-act="addFile" data-id="${c.id}">${ic('plus')}Add file</button></span></div>
    <p class="path">${esc(c.folder)}</p>
    ${st.loading ? '<p class="empty" style="margin-top:14px">Reading the folder…</p>' : st.error ? `<p class="empty" style="margin-top:14px">${esc(st.error)}</p><button class="btn sm ghost" style="margin-top:10px" data-act="linkFolder" data-id="${c.id}">Choose the folder again</button>`
      : !list.length ? '<p class="empty" style="margin-top:14px">This folder is empty.</p>'
      : order.map(k => `<div class="sub">${k}</div>${groups[k].map(f => `<button class="row file" data-act="openFile" data-id="${esc(f.path)}"><span class="fic">${esc((f.ext || 'file').toUpperCase().slice(0, 4))}</span><span class="grow"><span class="t" style="display:block">${esc(f.name)}</span><span class="s">${f.rel !== f.name ? esc(f.rel.slice(0, -f.name.length - 1)) + ' · ' : ''}Changed ${fmt(iso(new Date(f.mtime)))}</span></span></button>`).join('')}`).join('')}</section>`;
}
function vFund(c) {
  const B = allBud(c), pmn = planManaged(c);
  return `<section class="card"><div class="card-h"><h2>Plan funding</h2><span class="inline"><button class="btn sm ghost" data-act="editBudgets" data-id="${c.id}">${ic('edit')}Edit budgets</button>${pmn ? `<button class="btn sm" data-act="readStmt" data-id="${c.id}">${ic('spark')}Read a statement</button>` : ''}</span></div>
    <p class="path">${c.stmt && c.stmt.period ? `Figures from the ${esc(mLabel(c.stmt.period))} statement, read ${fmt(c.stmt.readOn)}.` : pmn ? 'No statement has been read yet.' : 'Figures entered by hand.'} The marker on each bar shows how much of the plan has passed: ${Math.round(elapsed(c))}%.</p>
    <div style="margin-top:14px">${B.map(b => `<div class="bud"><div><div style="font-weight:600">${esc(b.name)}</div><div class="num" style="font-size:13px;color:var(--muted)">${money(b.total - b.spent)} left of ${money(b.total)}</div></div><div>${bar(b, c)}<div class="proj">${esc(project(c, b))}</div></div>
      <div style="display:flex;gap:10px;align-items:center;justify-content:flex-end">${spark(c, b)}<span class="num" style="font-size:13px;color:var(--muted)">${Math.round(b.pct)}%</span>${stChip(b.st)}</div></div>`).join('') || '<p class="empty">No budgets yet. Read a plan manager statement or enter the budgets by hand.</p>'}</div>
    <div class="rcard-f"><span>${mLabel(THIS)} review: ${reviewed(c) ? 'done' : 'not done yet'}</span><button class="btn sm ${reviewed(c) ? 'ghost' : ''}" data-act="review" data-id="${c.id}">${reviewed(c) ? 'Undo review' : 'Mark review done'}</button></div></section>`;
}
function vFunding() {
  if (!DB.clients.length) return vWelcome();
  const rank = { over: 0, under: 1, on: 2 }, cl = [...live()].sort((a, b) => (rank[worst(a)] - rank[worst(b)]) || endIn(a) - endIn(b)),
    wait = live().filter(c => planManaged(c) && !stmtCurrent(c)).length, rv = live().filter(reviewed).length;
  return `<div class="view"><header class="head"><div><div class="eyebrow">${mLabel(THIS)} review</div><h1 class="title">Funding</h1>
    <p class="lede">${rv} of ${live().length} participants checked this month. ${wait ? `${wait} participant${wait === 1 ? ' has' : 's have'} no ${mLabel(PREV)} statement read yet. Open a participant to read one.` : 'Every statement is up to date.'}</p></div></header>
    <section class="card"><div class="card-h"><h2>All participants</h2><small>Marker on each bar = share of plan elapsed</small></div>
    ${cl.map(c => { const B = allBud(c).slice(0, 3); return `<div class="frow"><button style="text-align:left;min-width:0" data-act="openFunding" data-id="${c.id}"><span style="display:block;font-weight:600">${esc(c.name)}</span><span style="font-size:13px;color:var(--muted)">${planManaged(c) ? (c.stmt && c.stmt.period ? esc(mLabel(c.stmt.period)) + ' statement' : 'No statement read') : esc(c.pm || 'Entered by hand')}</span></button>
      ${[0, 1, 2].map(i => B[i] ? `<div><div class="lab"><span style="overflow:hidden;text-overflow:ellipsis">${esc(B[i].name)}</span><span class="num">${Math.round(B[i].pct)}%</span></div>${bar(B[i], c)}</div>` : '<div></div>').join('')}
      ${stChip(worst(c))}<button class="btn sm ${reviewed(c) ? '' : 'ghost'}" data-act="review" data-id="${c.id}" aria-pressed="${reviewed(c)}">${reviewed(c) ? 'Checked' : 'Mark checked'}</button></div>`; }).join('')}</section></div>`;
}
function vReports() {
  if (!DB.clients.length) return vWelcome();
  const open = sorted().filter(c => stage(c) !== 'later'), later = sorted().filter(c => stage(c) === 'later');
  return `<div class="view"><header><div class="eyebrow">Six months before plan end</div><h1 class="title">Progress reports</h1>
    <p class="lede">Each report needs a current document from every provider on the participant's plan. A document counts as current when it is less than 12 months old.</p></header>
    ${open.map(c => { const p = ready(c), miss = c.supports.filter(s => docState(c, s) !== 'ok').length; return `<section class="card"><div class="rcard-h">${ring(p)}<div class="grow"><h2><button data-act="open" data-id="${c.id}">${esc(c.name)}</button></h2><div style="color:var(--muted);font-size:13.5px">Plan ends ${fmt(c.planEnd)}</div></div>${stageChip(c)}</div>
      <div class="rows">${c.supports.map(s => `<div class="row"><div class="grow"><div class="t">${esc(kd(s).doc)}</div><div class="s">${esc(s.provider || 'No provider yet')}</div></div>${docChip(c, s)}<span class="inline">${docBtn(c, s)}</span></div>`).join('') || '<p class="empty">No supports recorded for this participant.</p>'}</div>
      <div class="rcard-f"><span>${miss ? miss + ' of ' + c.supports.length + ' documents still needed' : 'All documents current'}</span><button class="btn sm" data-act="draft" data-id="${c.id}">${ic('spark')}Draft report</button></div></section>`; }).join('') || '<section class="card"><p class="empty">No plan ends within the next six months.</p></section>'}
    ${later.length ? `<section class="card"><div class="card-h"><h2>Opening later</h2><small>${later.length} participants</small></div>
      <div class="rows">${later.map(c => `<button class="row" style="width:100%;text-align:left" data-act="open" data-id="${c.id}"><span class="avatar">${esc(initials(c))}</span><span class="grow"><span class="t" style="display:block">${esc(c.name)}</span><span class="s num">Prep opens ${fmt(addDays(c.planEnd, -PREP))}</span></span><span class="chip">in ${endIn(c) - PREP} days</span></button>`).join('')}</div></section>` : ''}</div>`;
}
function vNotes() {
  if (!DB.clients.length) return vWelcome();
  if (U.noteClient !== 'all' && !live().some(c => c.id === U.noteClient)) U.noteClient = 'all';
  const all = live().filter(c => U.noteClient === 'all' || c.id === U.noteClient).flatMap(c => c.notes.map(n => ({ c, n }))).sort(newest);
  const recent = all.filter(x => days(x.n.date) >= -30 && days(x.n.date) <= 0), mins = recent.reduce((t, x) => t + (Number(x.n.mins) || 0), 0), cost = recent.reduce((t, x) => t + billMin(x.n) / 60 * rate(x.c), 0);
  return `<div class="view"><header class="head"><div><div class="eyebrow">Support coordination</div><h1 class="title">Case notes</h1>
    <p class="lede num">${hrs(mins)} recorded in the last 30 days, ${money(cost)} drawn from SC budgets.</p></div><span class="inline"><button class="btn ghost" data-act="billing">Billing</button><button class="btn" data-act="newNote">${ic('plus')}New case note</button></span></header>
    <div class="toolbar"><label class="field" style="flex-direction:row;align-items:center;gap:10px">Participant
      <select id="noteClient" style="width:auto;background:var(--surface)"><option value="all">Everyone</option>${sorted().map(c => `<option value="${c.id}" ${U.noteClient === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>
    <section class="card">${all.slice(0, U.noteLimit).map(({ c, n }) => noteHtml(c, n, true)).join('') || '<p class="empty">No case notes yet.</p>'}${moreBtn(all.length)}</section></div>`;
}
const SETTABS = [['general', 'General', 'gear', 'Look, start-up, rules and data'], ['claude', 'Claude', 'spark', 'Connection, model and usage']];
const tog = (act, on, label, k) => `<button class="tog" role="switch" aria-label="${esc(label)}" aria-checked="${!!on}" data-act="${act}" ${k ? `data-id="${k}"` : ''}><i></i></button>`;
const segPref = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="pref" data-id="${k}" data-kind="${v}" aria-pressed="${String(P()[k]) === String(v)}">${l}</button>`).join('')}</div>`;
const selPref = (k, opts, label) => `<select class="prefSel" data-k="${k}" aria-label="${esc(label)}">${opts.map(([v, l]) => `<option value="${v}" ${String(P()[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const opt = (title, desc, control) => `<div class="opt"><div><b>${title}</b>${desc ? `<p>${desc}</p>` : ''}</div><div class="opt-c">${control}</div></div>`;
const months = list => list.map(m => [m, m + ' months']);
function vSettings() {
  if (U.route === 'usage') { U.route = 'settings'; U.setTab = 'claude'; }
  const tab = U.setTab || 'general';
  if (tab === 'claude' && !U.usage && !U.usageLoading) { U.usageLoading = true; call('usage:get').then(u => { U.usage = u; U.usageLoading = false; if (U.route === 'settings') refresh(); }, () => { U.usageLoading = false; }); }
  const month = U.usage ? totals(U.usage.calls.filter(x => iso(new Date(x.t)).slice(0, 7) === THIS)) : null;
  const sub = { general: P().theme === 'system' ? 'Follows Windows' : P().theme === 'dark' ? 'Dark' : 'Light', claude: `${MODELS.find(m => m[0] === SET.aiModel)?.[1] || 'Opus 5.5'}${month ? ' · ' + tok(month.in + month.out) + ' this month' : ''}` };
  return `<div class="setwrap"><nav class="subnav" aria-label="Settings sections"><div class="eyebrow">Settings</div>
    ${SETTABS.map(([k, l, i]) => `<button data-act="setTab" data-id="${k}" ${tab === k ? 'aria-current="page"' : ''}>${ic(i, 17)}<span><b>${l}</b><small>${esc(sub[k])}</small></span></button>`).join('')}
    <p class="subnav-foot">Settings are kept on this computer.</p></nav>
    <div class="setbody">${tab === 'claude' ? vClaude() : vGeneral()}</div></div>`;
}
function vGeneral() {
  const asr = SET.asr;
  return `<div class="view"><header><div class="eyebrow">Settings</div><h1 class="title">General</h1></header>
    <section class="card"><div class="card-h"><h2>Appearance</h2></div><div class="opts">
      ${opt('Theme', 'Follow Windows switches between light and dark with your Windows setting.', segPref('theme', [['system', 'Follow Windows'], ['light', 'Light'], ['dark', 'Dark']]))}
      ${opt('Text size', 'Makes everything in the window larger or smaller.', segPref('textSize', [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']]))}
      ${opt('Motion', 'Reduce turns off animations, for example if movement on screen is distracting or makes you feel unwell.', segPref('motion', [['system', 'Follow Windows'], ['less', 'Reduce']]))}
      ${opt('Pip', 'A small animated helper who stands on the check-in button and changes with what you are doing. She never shows participant details and hides during video calls.', tog('prefToggle', !!P().pip, 'Show Pip', 'pip'))}</div></section>
    <section class="card"><div class="card-h"><h2>Start-up and reminders</h2></div><div class="opts">
      ${opt('Open the app on', 'Automatic opens Participants once you have some, and Overview before that.', selPref('startPage', [['auto', 'Automatic'], ['overview', 'Overview'], ['clients', 'Participants'], ['tasks', 'Tasks'], ['reports', 'Reports'], ['funding', 'Funding'], ['notes', 'Case notes']], 'Open the app on'))}
      ${opt('Daily reminder', 'Once a day, a Windows notification says how many reminders are waiting.', tog('prefToggle', P().notify !== false, 'Daily reminder', 'notify'))}
      ${opt('Ask before ending a check-in', 'Asks you to confirm when you press End, so a check-in is not ended by accident.', tog('prefToggle', P().confirmEnd, 'Ask before ending a check-in', 'confirmEnd'))}</div></section>
    <section class="card"><div class="card-h"><h2>Reports and funding</h2></div><div class="opts">
      ${opt('Start preparing a progress report', 'How long before a plan ends the report is marked as open, and reminders start.', selPref('reportMonths', months([3, 4, 5, 6, 7, 8, 9]).map(([v, l]) => [v, l + ' before']), 'Start preparing a progress report'))}
      ${opt('Provider documents count if dated within', 'Older documents are shown as out of date in the report checklist.', selPref('docMonths', months([6, 12, 18, 24]).map(([v, l]) => [v, 'the last ' + l]), 'Provider documents count if dated within'))}
      ${opt('Running ahead', 'A budget is flagged when the share spent is this far ahead of the share of the plan that has passed.', selPref('overPts', [5, 10, 15, 20, 25].map(v => [v, v + ' points ahead']), 'Running ahead'))}
      ${opt('Under-used', 'A budget is flagged when the share spent is this far behind.', selPref('underPts', [10, 15, 20, 25, 30].map(v => [v, v + ' points behind']), 'Under-used'))}</div></section>
    <section class="card"><div class="card-h"><h2>Participants folder</h2></div>
      <div class="set"><div><p>The folder that holds one sub-folder per participant, for example your synced OneDrive folder. Files stay where they are. The app only reads inside this folder and inside folders you pick yourself.</p>
      <p class="code" style="margin-top:10px">${esc(SET.rootFolder || 'Not chosen yet')}</p></div><button class="btn ghost" data-act="pickRoot">${ic('folder')}Choose folder</button></div></section>
    <section class="card"><div class="card-h"><h2>Billing</h2></div>
      <div class="set"><p>The hourly price used to work out what each case note draws from the SC budget. You can set a different rate on a participant's profile.</p>
      <span class="inline"><input id="sRate" type="number" step="0.01" min="0" value="${esc(SET.rate)}" style="width:110px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"><button class="btn ghost" data-act="saveRate">Save</button></span>
      <p><b style="color:var(--ink)">6-minute units.</b> Billable time on a case note is rounded up to the next 6 minutes (0.1 of an hour) before it is drawn from the budget.</p>
      ${tog('toggleRound', SET.round6, 'Round to 6-minute units')}</div></section>
    <section class="card"><div class="card-h"><h2>Check-in capture</h2></div>
      <div class="set"><p><b style="color:var(--ink)">Screen activity.</b> While a check-in is running, the app notes the name of the window you have in front (for example the document or email you opened) every few seconds. It does not record the screen.${SET.platform === 'darwin' ? ' macOS will ask you to allow this the first time.' : ''}</p>
      ${tog('toggleTrack', SET.trackActivity, 'Note the window in front')}
      <p><b style="color:var(--ink)">Voice to text.</b> Turns what the microphone hears during a check-in into text, on this computer. Nothing is sent anywhere and no recording is kept. It needs a one-time download of a speech model (about 80 MB). Tell the participant before you use it.</p>
      ${asr === 'loading' ? '<span class="busy"><span class="spin"></span>Getting ready…</span>' : SET.speech && (asr === 'ready' || asr === 'downloaded') ? '<button class="btn" data-act="speechOff" aria-pressed="true">On</button>' : `<button class="btn ghost" data-act="speechOn">${asr === 'none' ? 'Download and turn on' : 'Turn on'}</button>`}</div></section>
    <section class="card"><div class="card-h"><h2>Passcode lock</h2>${SET.hasPin ? '<span class="chip ok">On</span>' : ''}</div>
      <div class="set"><p class="wide">Asks for a passcode when the app opens and after it has been left alone for a while. It stops someone at your desk from reading the screen. It does not encrypt the data file.</p>
      ${SET.hasPin ? '<label class="field">Current passcode<input id="sPinCur" type="password" autocomplete="off"></label><span></span>' : ''}
      <label class="field">${SET.hasPin ? 'New passcode (leave empty to turn the lock off)' : 'Passcode, 4 or more characters'}<input id="sPin" type="password" autocomplete="new-password"></label>
      <button class="btn ghost" data-act="savePin">${SET.hasPin ? 'Change' : 'Turn on'}</button>
      ${SET.hasPin ? `<label class="field">Lock after this many minutes without use<input id="sLockMins" type="number" min="1" max="240" value="${esc(SET.lockMins || 5)}"></label><button class="btn ghost" data-act="saveLockMins">Save</button>` : ''}</div></section>
    <section class="card"><div class="card-h"><h2>Your data</h2>${SET.dataDir ? '<span class="chip ok">In your chosen folder</span>' : '<span class="chip">This computer only</span>'}</div>
      <div class="set"><div><p>Participants, case notes and budgets are saved in one file. ${SET.dataDir ? 'It is kept in the folder below, so it syncs and backs up with that folder.' : 'Keep it in your OneDrive folder to have it backed up and available on another computer.'} A copy is also kept on this computer each day for 30 days.</p><p class="code" style="margin-top:10px">${esc(SET.dataFile || '')}</p></div>
      <span class="inline"><button class="btn ghost" data-act="revealData">Show file</button><button class="btn ghost" data-act="exportData">Save a backup</button></span>
      <p>${SET.dataDir ? 'Use the app on one computer at a time. If two computers change the file at once, OneDrive keeps two copies and one set of changes is left out.' : 'Choose a folder inside OneDrive. If a data file is already there, the app opens it instead of replacing it.'}</p>
      ${SET.dataDir ? '<button class="btn ghost" data-act="dataLocal">Move back to this computer</button>' : `<button class="btn" data-act="dataMove">${ic('folder')}Keep in OneDrive</button>`}</div></section></div>`;
}
function vClaude() {
  const eff = SET.aiEffort || 'auto';
  return `<div class="view"><header class="head"><div><div class="eyebrow">Settings</div><h1 class="title">Claude</h1></div></header>
    <section class="card"><div class="card-h"><h2>Connection</h2>${SET.aiMode === 'cli' ? '<span class="chip ok">Using your Claude plan</span>' : SET.keySaved ? '<span class="chip ok">Key saved</span>' : '<span class="chip warn">Not set up</span>'}</div>
      <div class="set"><p class="wide">Claude writes case notes from your rough notes, reads profiles from Word documents, reads plan manager statements and rewrites report drafts and emails. Choose how the app reaches Claude.</p>
      <div class="seg wide" style="justify-self:start">${[['key', 'API key'], ['cli', 'Claude plan']].map(([k, l]) => `<button data-act="aiMode" data-id="${k}" aria-pressed="${SET.aiMode === k}">${l}</button>`).join('')}</div>
      ${SET.aiMode === 'cli' ? `<p class="wide">The app asks the Claude Code program installed on this computer, which runs under your own Claude sign-in. Each request counts towards your plan's usage limits. The app never sees your sign-in, and Claude Code is told not to keep a record of these requests.</p>
      <p class="wide"><b style="color:var(--ink)">Use at your own risk.</b> Anthropic's terms expect apps to use an API key. If this stops working, or your account is warned, switch back to an API key.</p>
      <span class="inline wide" style="justify-content:flex-start"><button class="btn ghost" style="flex:none" data-act="testKey">Test it</button></span>`
      : `<p class="wide">An API key comes from the Claude Console and is billed by use. It is stored encrypted on this computer and is only sent to Anthropic.</p>
      <label class="field wide">${SET.keySaved ? 'Paste a new key to replace the saved one' : 'API key'}<input id="sKey" type="password" autocomplete="off" placeholder="sk-ant-..."></label>
      <span class="inline wide" style="justify-content:flex-start"><button class="btn" style="flex:none" data-act="saveKey">Save key</button>${SET.keySaved ? '<button class="btn ghost" data-act="testKey">Test the key</button><button class="btn danger" data-act="clearKey">Remove key</button>' : ''}</span>`}</div></section>
    <section class="card"><div class="card-h"><h2>Model and effort</h2></div><div class="opts">
      ${opt('Model', 'Used for every Claude request from this app. Prices are per million tokens in and out.', `<select id="sModel" aria-label="Model">${MODELS.map(([k, l, d]) => `<option value="${k}" ${SET.aiModel === k ? 'selected' : ''}>${l} · ${d}</option>`).join('')}</select>`)}
      ${opt('Effort', eff === 'auto' ? 'Automatic uses low effort to tidy case notes and emails, and medium to rewrite reports and read documents.' : 'Every request uses this level. Higher levels think longer, take longer and use more tokens.', `<select id="sEffort" aria-label="Effort">${EFFORTS.map(([k, l]) => `<option value="${k}" ${eff === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}</div></section>
    ${usageBlock()}</div>`;
}

const MODELS = [['claude-opus-5-5', 'Opus 5.5', 'balanced, $4 / $20'], ['claude-sonnet-5-5', 'Sonnet 5.5', 'half the price, $2 / $10'], ['claude-haiku-5-5', 'Haiku 5.5', 'cheapest, $0.10 / $0.50'], ['claude-fable-5-2', 'Fable 5.2', 'most capable, $8 / $40']];
const EFFORTS = [['auto', 'Automatic (set per task)'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'Extra high'], ['max', 'Maximum']];
function render() {
  fresh();
  renderNav();
  const m = $('#main'), split = U.route === 'clients' && DB.clients.length > 0;
  m.classList.toggle('fixed', split);
  const typed = [...m.querySelectorAll('input[type=password]')].map(i => [i.id, i.value]);
  m.innerHTML = ({ overview: vOverview, clients: vClients, tasks: vTasks, reports: vReports, funding: vFunding, notes: vNotes, settings: vSettings, usage: vSettings }[U.route] || vClients)();
  typed.forEach(([id, v]) => { const i = id && document.getElementById(id); if (i) i.value = v; });
  pipUpdate();
}
async function setSet(patch) { const r = await call('settings:set', patch); Object.assign(SET, r); applyPrefs(); if ('apiKey' in patch && $('#sKey')) $('#sKey').value = ''; render(); return r; }
function refresh() { const keep = ['#main', '#clist', '.det'].map(s => [s, $(s) && $(s).scrollTop]); render(); keep.forEach(([s, y]) => { if (y != null && $(s)) $(s).scrollTop = y; }); }
function changed() { persist(); refresh(); }
function go(r) { U.route = r; U.pane = 'list'; U.noteLimit = PAGE; render(); $('#main').scrollTop = 0; }

/* ---------- forms ---------- */
const field = (label, name, value, attrs = '') => `<label class="field">${label}<input name="${name}" value="${esc(value == null ? '' : value)}" ${attrs}></label>`;
function clientForm(c, pre) {
  const v = pre || c || { sc: {} };
  showModal(`<form data-form="client" data-id="${c ? c.id : ''}"><div class="spread"><h2>${c ? 'Edit profile' : 'New participant'}</h2>${closeX}</div>
    ${pre && pre._note ? `<div class="banner" style="margin-top:14px">${esc(pre._note)}</div>` : ''}
    <div style="display:flex;flex-direction:column;gap:12px;margin-top:16px">
    ${field('Full name', 'name', v.name, 'required autocomplete="off"')}
    <div class="f2">${field('NDIS number', 'ndis', v.ndis, 'autocomplete="off"')}${field('Date of birth', 'dob', v.dob, 'type="date"')}</div>
    <div class="f2">${field('Plan start', 'planStart', v.planStart, 'type="date" required')}${field('Plan end', 'planEnd', v.planEnd, 'type="date" required')}</div>
    <label class="field">Plan manager<input name="pm" value="${esc(v.pm || '')}" list="pms" autocomplete="off"><datalist id="pms"><option>Capital Guardians</option><option>NDIA-managed</option><option>Self-managed</option></datalist></label>
    <div class="f3">${field('SC hours in plan', 'hours', v.sc.hours, 'type="number" step="0.25" min="0"')}${field(`Hourly rate <small>(default ${money(SET.rate)})</small>`, 'rate', v.sc.rate, 'type="number" step="0.01" min="0"')}${field('Hours used before today', 'prior', v.sc.priorMin ? v.sc.priorMin / 60 : '', 'type="number" step="0.25" min="0"')}</div>
    <label class="field">Folder<span class="inline"><input name="folder" value="${esc(v.folder || '')}" readonly placeholder="No folder linked"><button type="button" class="btn sm ghost" data-act="formFolder">Choose</button></span></label>
    </div><div class="spread" style="margin-top:20px">${c ? `<span class="inline"><button type="button" class="btn sm danger" data-act="askDelete" data-id="${c.id}">Delete</button><button type="button" class="btn sm ghost" data-act="${c.archived ? 'restore' : 'archive'}" data-id="${c.id}">${c.archived ? 'Restore' : 'Archive'}</button><button type="button" class="btn sm ghost" data-act="exportPdf" data-id="${c.id}">Export PDF</button></span>` : '<span></span>'}<span class="inline"><button type="button" class="btn ghost" data-act="closeAll">Cancel</button><button class="btn">Save</button></span></div></form>`);
  $('#modal').dataset.pre = pre ? JSON.stringify(pre) : '';
}
function supportForm(c, s) {
  const v = s || { kind: 'ot' };
  showModal(`<form data-form="support" data-id="${c.id}" data-kind="${s ? s.id : ''}"><div class="spread"><h2>${s ? 'Edit support' : 'Add a support'}</h2>${closeX}</div>
    <div style="display:flex;flex-direction:column;gap:12px;margin-top:16px">
    <label class="field">Type<select name="kind" id="supKind">${Object.entries(KIND).map(([k, x]) => `<option value="${k}" ${v.kind === k ? 'selected' : ''}>${x.name}</option>`).join('')}<option value="other" ${v.kind === 'other' ? 'selected' : ''}>Other</option></select></label>
    <div class="f2" id="supOther" style="${v.kind === 'other' ? '' : 'display:none'}">${field('Name of the support', 'label', v.label)}${field('Document needed for the report', 'docName', v.docName, 'placeholder="Provider report"')}</div>
    ${field('Provider', 'provider', v.provider, 'autocomplete="off"')}
    <div class="f2">${field('How often', 'freq', v.freq, 'placeholder="Fortnightly"')}${field('Contact', 'contact', v.contact, 'placeholder="Phone or email"')}</div></div>
    <div class="spread" style="margin-top:20px">${s ? `<button type="button" class="btn danger" data-act="delSupport" data-id="${c.id}" data-kind="${s.id}">Remove</button>` : '<span></span>'}<span class="inline"><button type="button" class="btn ghost" data-act="closeAll">Cancel</button><button class="btn">Save</button></span></div></form>`);
}
const budRow = b => `<tr><td><input name="bn" value="${esc(b.name || '')}" placeholder="Core supports"></td><td><input name="bt" type="number" step="0.01" min="0" value="${esc(b.total ?? '')}"></td><td><input name="bs" type="number" step="0.01" min="0" value="${esc(b.spent ?? '')}"></td></tr>`;
function budgetForm(c, rows, note, stmt) {
  const list = rows || (c.budgets.length ? c.budgets : [{ name: 'Core supports' }, { name: 'Capacity building' }]);
  showModal(`<form data-form="budgets" data-id="${c.id}"><div class="spread"><h2>${stmt ? 'Check the statement figures' : 'Plan budgets'}</h2>${closeX}</div>
    ${note ? `<div class="banner" style="margin-top:14px">${esc(note)}</div>` : ''}
    <p class="hint" style="margin-top:12px">${stmt ? `Read from ${esc(stmt.name)}. Correct anything that looks wrong, then save.` : 'Support coordination is tracked from your case notes, so leave it out here.'}</p>
    <table class="t" style="margin-top:10px"><thead><tr><th>Budget</th><th>Plan total ($)</th><th>Spent to date ($)</th></tr></thead><tbody id="budBody">${list.map(budRow).join('')}</tbody></table>
    ${stmt ? `<label class="field" style="margin-top:12px">Statement month<input name="period" type="month" value="${esc(stmt.period)}" required></label><input type="hidden" name="file" value="${esc(stmt.path)}">` : ''}
    <div class="spread" style="margin-top:18px"><button type="button" class="btn sm ghost" data-act="addBudRow">${ic('plus')}Add a row</button><span class="inline"><button type="button" class="btn ghost" data-act="closeAll">Cancel</button><button class="btn">Save budgets</button></span></div></form>`, true);
}
function evidenceForm(c, s) {
  const d = docOf(c, s);
  showModal(`<form data-form="evidence" data-id="${c.id}" data-kind="${s.id}"><div class="spread"><h2>${esc(kd(s).doc)}</h2>${closeX}</div>
    <p class="hint" style="margin-top:8px">${esc(s.provider || '')}</p>
    <div style="display:flex;flex-direction:column;gap:12px;margin-top:14px">
    <label class="field">File <small>(optional)</small><span class="inline"><input name="file" value="${esc(d.file || '')}" readonly placeholder="No file chosen"><button type="button" class="btn sm ghost" data-act="evFile" data-id="${c.id}">Choose</button></span></label>
    <label class="field">Date on the report<span class="inline"><input name="date" type="date" value="${esc(d.date || TODAY)}" max="${TODAY}" required><button type="button" class="btn sm ghost" data-act="evDate" title="Let Claude read the date from the file">${ic('spark')}Read from file</button></span></label>
    ${c.folder ? `<label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" name="copy" checked> Copy the file into ${esc(first(c))}'s folder if it is somewhere else</label>` : ''}</div>
    <div class="spread" style="margin-top:20px">${d.date || d.req ? `<button type="button" class="btn danger" data-act="clearEvidence" data-id="${c.id}" data-kind="${s.id}">Clear</button>` : '<span></span>'}<span class="inline"><button type="button" class="btn ghost" data-act="closeAll">Cancel</button><button class="btn">Save</button></span></div></form>`);
}

const FORMS = {
  async client(f, fd) {
    const id = f.dataset.id, pre = $('#modal').dataset.pre ? JSON.parse($('#modal').dataset.pre) : null;
    if (fd.get('planEnd') <= fd.get('planStart')) return toast('The plan end date must be after the plan start date.');
    const c = id ? by(id) : fix({ id: uid(), stmt: null, reviewed: '' });
    Object.assign(c, { name: fd.get('name').trim(), ndis: fd.get('ndis').trim(), dob: fd.get('dob'), planStart: fd.get('planStart'), planEnd: fd.get('planEnd'), pm: fd.get('pm').trim(), folder: fd.get('folder') });
    c.sc = { hours: Number(fd.get('hours')) || 0, rate: Number(fd.get('rate')) || 0, priorMin: Math.round((Number(fd.get('prior')) || 0) * 60) };
    if (!id) { if (pre) { c.supports = pre.supports || []; c.budgets = pre.budgets || []; } DB.clients.push(c); }
    delete U.files[c.id];
    forceClose(); U.route = 'clients'; U.sel = c.id; U.pane = 'detail'; changed(); toast(id ? 'Profile saved' : `${c.name} added`);
  },
  support(f, fd) {
    const c = by(f.dataset.id), sid = f.dataset.kind, v = { kind: fd.get('kind'), label: fd.get('label').trim(), docName: fd.get('docName').trim(), provider: fd.get('provider').trim(), freq: fd.get('freq').trim(), contact: fd.get('contact').trim() };
    if (v.kind === 'other' && !v.label) return toast('Give the support a name.');
    if (sid) Object.assign(c.supports.find(x => x.id === sid), v); else c.supports.push({ id: uid(), ...v });
    forceClose(); changed();
  },
  budgets(f, fd) {
    const c = by(f.dataset.id), n = fd.getAll('bn'), t = fd.getAll('bt'), s = fd.getAll('bs');
    c.budgets = n.map((name, i) => ({ id: uid(), name: name.trim(), total: Number(t[i]) || 0, spent: Number(s[i]) || 0 })).filter(b => b.name);
    if (fd.get('period')) c.stmt = { period: fd.get('period'), file: fd.get('file') || '', readOn: TODAY };
    snap(c, fd.get('period'));
    forceClose(); changed(); toast('Budgets saved');
  },
  async evidence(f, fd) {
    const c = by(f.dataset.id), s = c.supports.find(x => x.id === f.dataset.kind);
    let file = fd.get('file');
    try { if (file && c.folder && fd.get('copy')) file = await call('files:copyIn', { src: file, folder: c.folder }); }
    catch (e) { return toast('The file could not be copied: ' + e.message); }
    c.docs[s.id] = { date: fd.get('date'), file };
    delete U.files[c.id];
    forceClose(); changed(); toast(`${kd(s).doc} filed for ${first(c)}`);
  }
};

/* ---------- reports ---------- */
function buildReport(c) {
  const f = fund(c), ok = c.supports.filter(s => docState(c, s) === 'ok'), miss = c.supports.filter(s => docState(c, s) !== 'ok'),
    notes = [...c.notes].sort((a, b) => b.date.localeCompare(a.date)), L = [];
  let k = 0; const H = t => `${++k}. ${t}`, gist = n => n.text.split('\n').filter(x => x.startsWith('- ')).map(x => x.slice(2)).join(' ') || n.text.split('\n')[0];
  L.push('PROGRESS REPORT: SUPPORT COORDINATION', '', `Participant: ${c.name}`, `NDIS number: ${c.ndis || 'not recorded'}`, `Plan period: ${fmt(c.planStart)} to ${fmt(c.planEnd)}`, `Plan manager: ${c.pm || 'not recorded'}`, `Report date: ${fmt(TODAY)}`, '',
    H('CURRENT SUPPORTS'), ...(c.supports.length ? c.supports.map(s => `- ${kd(s).name}: ${[s.provider, (s.freq || '').toLowerCase()].filter(Boolean).join(', ') || 'provider not recorded'}`) : ['- None recorded']), '',
    H('EVIDENCE ON FILE'), ...(ok.length ? ok.map(s => `- ${kd(s).doc} (${s.provider || 'provider not recorded'}), dated ${fmt(docOf(c, s).date)}`) : ['- None yet']));
  if (miss.length) L.push('', 'Outstanding at the time of writing:', ...miss.map(s => { const d = docOf(c, s);
    return `- ${kd(s).doc} (${s.provider || 'provider not recorded'}): ${d.date ? 'last report dated ' + fmt(d.date) + ', older than 12 months' : 'not on file'}${d.req ? ', requested ' + fmt(d.req) : ''}`; }));
  if (c.goals.length) { L.push('', H('PROGRESS TOWARDS GOALS'));
    c.goals.forEach(g => { const ns = notes.filter(n => (n.goals || []).includes(g.id)); L.push('', `Goal: ${g.text}`, ...(ns.length ? ns.slice(0, 4).map(n => `- ${fmt(n.date)}: ${gist(n)}`) : ['- No case notes are linked to this goal yet.'])); }); }
  L.push('', H('SUPPORT COORDINATION ACTIVITY'), `${notes.length} case note${notes.length === 1 ? '' : 's'} recorded.${f.bud ? ` ${hrs(f.used)} of ${hrs(f.bud)} support coordination hours used (${Math.round(f.pct)}%).` : ''}`,
    ...notes.slice(0, 5).map(n => `- ${fmt(n.date)}, ${n.type.toLowerCase()}, ${n.mins} min: ${gist(n)}`), '',
    H('FUNDING UTILISATION'), `${c.stmt && c.stmt.period ? `Figures from the ${mLabel(c.stmt.period)} statement` : 'Figures as recorded'}, with ${Math.round(elapsed(c))}% of the plan elapsed.`,
    ...(allBud(c).map(b => `- ${b.name}: ${money(b.spent)} of ${money(b.total)} used (${Math.round(b.pct)}%), ${b.st === 'on' ? 'on track' : b.st === 'over' ? 'running ahead of plan time' : 'under-used'}`)), '',
    H('RECOMMENDATIONS FOR THE NEXT PLAN'), '[To be completed by the support coordinator]');
  return L.join('\n');
}
function openDraft(id) {
  const c = by(id), miss = c.supports.filter(s => docState(c, s) !== 'ok');
  showModal(`<div class="spread"><h2>Progress report draft</h2>${closeX}</div>
    ${miss.length ? `<div class="banner" style="margin-top:14px">${miss.length === 1 ? '1 document is' : miss.length + ' documents are'} not on file: ${miss.map(s => esc(kd(s).doc)).join(', ')}. The draft lists ${miss.length === 1 ? 'it' : 'them'} as outstanding.</div>` : ''}
    <textarea class="rep" id="rep" spellcheck="false" aria-label="Report draft" style="margin-top:14px">${esc(buildReport(c))}</textarea>
    <div class="spread" style="margin-top:12px"><span class="hint">Built from ${esc(first(c))}'s profile, documents, case notes and funding. Edit it before you send it.</span>
    <span class="inline"><button class="btn sm ghost" data-act="polish">${ic('spark')}Rewrite with Claude</button><button class="btn sm ghost" data-act="saveDocx" data-id="${c.id}">Save as Word</button><button class="btn sm" data-act="copyRep">Copy report</button></span></div>`, true);
}

/* ---------- check-in: timer, screen activity, voice ---------- */
let tick = null, mic = null;
const elapsedSec = () => Math.floor((Date.now() - U.session.t) / 1000);
const clock = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const calm = () => document.documentElement.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
let dockWas = '';
function renderDock() {
  const state = !live().length ? 'none' : U.session ? 'live' : U.picking ? 'pick' : 'idle';
  if (dockWas && dockWas !== state && state !== 'none' && dockWas !== 'none' && document.startViewTransition && !calm() && !document.hidden) { dockWas = state; const vt = document.startViewTransition(drawDock); [vt.ready, vt.finished, vt.updateCallbackDone].forEach(p => p.catch(() => {})); }
  else { dockWas = state; drawDock(); }
  pipUpdate();
}
function drawDock() {
  clearInterval(tick);
  const d = $('#dock');
  d.dataset.state = !live().length ? 'none' : U.session ? 'live' : U.picking ? 'pick' : 'idle';
  if (!live().length) { d.innerHTML = ''; d.style.display = 'none'; renderCap(); return; }
  d.style.display = '';
  if (U.session) {
    const c = by(U.session.id);
    d.innerHTML = `<span class="live"></span><span class="who">${esc(first(c))} · ${esc(U.session.type)}</span><span class="time" id="time">${clock(elapsedSec())}</span><button class="x" data-act="capToggle" title="Show or hide live capture" aria-label="Live capture">${ic('mic')}</button><button class="btn" data-act="stop">${ic('stop')}End and write note</button>`;
    tick = setInterval(() => { const t = $('#time'); if (t && U.session) t.textContent = clock(elapsedSec()); }, 1000);
  } else if (U.picking) {
    const cs = sorted(), cur = cs.some(c => c.id === U.sel) ? U.sel : cs[0].id;
    d.innerHTML = `${dsel('pkC', 'Participant', cs.map(c => [c.id, c.name]), cur, 'user')}${dsel('pkT', 'Contact type', TYPES.map(t => [t, t]), TYPES[0], 'phone')}
      <button class="btn" data-act="startPicked">${ic('play')}Start</button><button class="x" data-act="cancelPick" aria-label="Cancel">${ic('x', 16)}</button>`;
  } else d.innerHTML = `<button class="btn" data-act="pick"><span class="go">${ic('play')}</span><span class="lbl">Start check-in</span></button>`;
  renderCap();
}
/* A drop-down drawn by the app, so it matches the dark dock instead of the system's white list. The chosen value sits in a hidden input with the given id. */
function dsel(id, label, opts, cur, icon) {
  const now = opts.find(o => o[0] === cur) || opts[0];
  return `<div class="dsel" data-for="${id}"><input type="hidden" id="${id}" value="${esc(now[0])}">
    <button type="button" class="dsel-b" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(label)}">${icon ? ic(icon, 16) : ''}<span class="dsel-v">${esc(now[1])}</span>${ic('chev', 16)}</button>
    <ul class="dsel-m" role="listbox" aria-label="${esc(label)}">${opts.map(([v, l]) => `<li role="option" tabindex="-1" data-v="${esc(v)}" aria-selected="${v === now[0]}"><span>${esc(l)}</span>${ic('check', 15)}</li>`).join('')}</ul></div>`;
}
const dselShut = keep => document.querySelectorAll('.dsel.open').forEach(s => { if (s !== keep) { s.classList.remove('open'); s.querySelector('.dsel-b').setAttribute('aria-expanded', 'false'); } });
function dselOpen(s) {
  dselShut(s); s.classList.add('open'); s.querySelector('.dsel-b').setAttribute('aria-expanded', 'true');
  const li = s.querySelector('li[aria-selected="true"]') || s.querySelector('li');
  li.focus(); li.scrollIntoView({ block: 'nearest' });
}
function dselPick(li) {
  const s = li.closest('.dsel');
  s.querySelector('input').value = li.dataset.v;
  s.querySelector('.dsel-v').textContent = li.textContent;
  s.querySelectorAll('li').forEach(x => x.setAttribute('aria-selected', x === li));
  dselShut(); s.querySelector('.dsel-b').focus();
}
document.addEventListener('click', e => {
  const li = e.target.closest('.dsel li'); if (li) return dselPick(li);
  const b = e.target.closest('.dsel-b'); if (b) { const s = b.parentElement; return s.classList.contains('open') ? dselShut() : dselOpen(s); }
  dselShut();
}, true);
document.addEventListener('keydown', e => {
  const s = e.target.closest && e.target.closest('.dsel'); if (!s) return;
  const open = s.classList.contains('open'), items = [...s.querySelectorAll('li')], i = items.indexOf(document.activeElement);
  if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); dselOpen(s); } return; }
  const go = n => { e.preventDefault(); items[Math.max(0, Math.min(items.length - 1, n))].focus(); };
  if (e.key === 'ArrowDown') go(i + 1); else if (e.key === 'ArrowUp') go(i - 1); else if (e.key === 'Home') go(0); else if (e.key === 'End') go(items.length - 1);
  else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) { e.preventDefault(); dselPick(items[i]); }
  else if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); dselShut(); if (e.key === 'Escape') s.querySelector('.dsel-b').focus(); }
  else if (e.key.length === 1 && /\S/.test(e.key)) { const k = e.key.toLowerCase(), n = items.findIndex((x, j) => j > i && x.textContent.trim().toLowerCase().startsWith(k)); const m = n >= 0 ? n : items.findIndex(x => x.textContent.trim().toLowerCase().startsWith(k)); if (m >= 0) go(m); }
  else return;
  e.stopImmediatePropagation();
}, true);
function renderCap() {
  const el = $('#cap'), s = U.session;
  el.classList.toggle('on', !!s && U.capOpen);
  pipUpdate();
  if (!s) return;
  const canHear = SET.speech && SET.asr !== 'none';
  el.innerHTML = `<header><div class="spread"><h3>Live capture</h3><button data-act="capToggle" aria-label="Hide live capture" style="color:var(--muted)">${ic('x', 18)}</button></div>
    <div class="spread"><span class="k">Voice to text</span>${canHear ? `<button class="btn sm ${U.listening ? '' : 'ghost'}" data-act="mic">${ic('mic')}${U.listening ? 'Listening · stop' : 'Start listening'}</button>` : '<button class="link" data-act="go" data-id="settings">Turn on in Settings</button>'}</div>
    <div class="spread"><span class="k">Screen activity</span><span class="chip ${SET.trackActivity ? 'ok' : ''}">${SET.trackActivity ? 'On' : 'Off'}</span></div></header>
    <div class="feed" id="feed">${s.feed.map(lineHtml).join('') || '<p class="empty">Captured lines appear here.</p>'}</div>`;
  const f = $('#feed'); f.scrollTop = f.scrollHeight;
}
const lineHtml = l => `<div class="ln"><time>${clock(l.at)}</time><i>${l.k === 'voice' ? 'voice' : 'screen'}</i><span>${esc(l.text)}</span></div>`;
function pushLine(k, text) {
  const s = U.session; if (!s || !text) return;
  const last = s.feed[s.feed.length - 1];
  if (k === 'screen' && last && last.k === 'screen' && last.text === text) return;
  const l = { k, text, at: elapsedSec() }, f = $('#feed'); s.feed.push(l);
  if (s.feed.length === 1 || !f) return renderCap();
  f.insertAdjacentHTML('beforeend', lineHtml(l)); f.scrollTop = f.scrollHeight;
}
window.api.onActivity(line => pushLine('screen', line.title ? `${line.app}: ${line.title}` : line.app));
function start(id, type) {
  U.session = { id, type, t: Date.now(), feed: [] }; U.picking = false; U.capOpen = true; renderDock();
  call('activity:start').catch(() => {});
  toast(`Check-in started with ${first(by(id))}`);
}
async function startMic() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    if (!U.session) return stream.getTracks().forEach(t => t.stop());          // the check-in ended while the microphone was being opened
    const ctx = new AudioContext({ sampleRate: 16000 }), src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1), mute = ctx.createGain();
    mute.gain.value = 0;
    let chunks = [], len = 0, queue = Promise.resolve();
    const flush = () => {
      if (len < 16000) return;
      const all = new Float32Array(len); let o = 0; chunks.forEach(c => { all.set(c, o); o += c.length; }); chunks = []; len = 0;
      let sum = 0; for (let i = 0; i < all.length; i += 8) sum += all[i] * all[i];
      if (Math.sqrt(sum / (all.length / 8)) < 0.006) return;      // silence: nothing to transcribe
      queue = queue.then(() => call('asr:transcribe', { audio: all.buffer })).then(text => pushLine('voice', text)).catch(e => toast('Voice to text stopped: ' + e.message));
    };
    node.onaudioprocess = e => { chunks.push(new Float32Array(e.inputBuffer.getChannelData(0))); len += 4096; if (len >= 16000 * 14) flush(); };
    src.connect(node); node.connect(mute); mute.connect(ctx.destination);
    mic = { stop: async () => { node.onaudioprocess = null; stream.getTracks().forEach(t => t.stop()); flush(); await queue; await ctx.close().catch(() => {}); } };
    U.listening = true; renderCap();
  } catch (e) { toast('The microphone could not be used. Check that this app is allowed to use it.'); }
}
async function stopMic() { if (!mic) return; const m = mic; mic = null; U.listening = false; renderCap(); await m.stop(); }

/* ---------- case notes ---------- */
function openDrawer(init) {
  D = Object.assign({ id: (by(U.sel) && !by(U.sel).archived ? U.sel : '') || (sorted()[0] || {}).id, type: TYPES[0], mins: 15, raw: '', timed: false, date: TODAY, noteId: '', bill: true, goals: [], consent: false }, init);
  $('#drawer').innerHTML = `<div class="spread"><h2>${D.noteId ? 'Edit case note' : 'Case note'}</h2>${closeX}</div>
    ${D.timed ? `<p class="hint">Check-in timed at ${D.mins} min. ${D.raw ? 'The captured lines are below. Tidy them into a case note, or edit them yourself.' : 'Adjust it if you need to.'}</p>` : ''}
    <label class="field">Participant<select id="nClient" ${D.noteId ? 'disabled' : ''}>${(D.noteId ? [by(D.id)] : sorted()).map(c => `<option value="${c.id}" ${c.id === D.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <div class="f3"><label class="field">Contact type<select id="nType">${TYPES.map(t => `<option ${t === D.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field">Date<input id="nDate" type="date" value="${esc(D.date)}" max="${TODAY}"></label><label class="field">Minutes<input id="nMins" type="number" min="1" max="600" value="${D.mins}"></label></div>
    <label class="field">What happened<textarea id="nText" placeholder="Type rough notes, one thought per line. For example: Spoke with the participant about the TAFE course. Will email the OT for the updated report.">${esc(D.raw)}</textarea></label>
    <div class="spread"><button class="btn ghost" data-act="tidy">${ic('spark')}Tidy into case note</button><span class="hint">${SET.hasKey ? 'Written by Claude' : 'Sorted by simple rules until you add an API key'}</span></div>
    <div id="nGoals"></div>
    <label class="check"><input type="checkbox" id="nBill" ${D.bill === false ? '' : 'checked'}> Billable to the support coordination budget</label>
    <div class="cost num" id="nCost"></div>
    <div class="spread" style="margin-top:auto">${D.noteId ? '<button class="btn danger" data-act="delNote">Delete note</button>' : '<button class="btn ghost" data-act="closeAll">Cancel</button>'}<button class="btn" data-act="saveNote">Save case note</button></div>`;
  drawGoals(); updCost(); $('#drawer').classList.add('on'); $('#scrim').classList.add('on'); layers();
  setTimeout(() => $('#nText') && $('#nText').focus(), 320);
}
function updCost() {
  const c = by($('#nClient').value), m = Math.max(0, +$('#nMins').value || 0), f = fund(c), bill = $('#nBill').checked, bm = bill ? roundUp(m) : 0;
  const was = D && D.noteId ? billMin(c.notes.find(n => n.id === D.noteId) || {}) : 0;      // when editing, only the difference is new spending
  $('#nCost').innerHTML = bill ? `<b>${money(bm / 60 * rate(c))}</b> from ${esc(first(c))}'s SC budget<br><span style="color:var(--muted)">${bm} min${bm !== m ? ` (rounded up from ${m})` : ''} × ${money(rate(c))}/h${f.bud ? ` · ${hrs(Math.max(0, f.left + was - bm))} left after this note` : ''}</span>`
    : '<b>Not billed</b><br><span style="color:var(--muted)">This note is kept on file and draws nothing from the budget.</span>';
}
function tidyRules(raw, type, mins, c) {
  const [main, actv] = raw.split(/\n*Activity during session:\n/);
  const parts = (main || '').split(/\n+|(?<=[.!?])\s+/).map(s => s.trim().replace(/^[-•*]\s*/, '')).filter(Boolean).map(s => s[0].toUpperCase() + s.slice(1)).map(s => /[.!?]$/.test(s) ? s : s + '.');
  const act = /\b(will|need to|needs to|follow up|to send|to call|to email|chase|book|arrange|request|remind)\b/i;
  const a = parts.filter(s => act.test(s)), d = parts.filter(s => !act.test(s));
  return `${type} with ${first(c)} (${mins} min).` + (d.length ? `\n\nDiscussed:\n${d.map(s => '- ' + s).join('\n')}` : '') + (a.length ? `\n\nNext steps:\n${a.map(s => '- ' + s).join('\n')}` : '') + (actv ? '\n\nActivity during session:\n' + actv.trim() : '');
}

async function rewrite(ta, { system, effort, fallback, task }) {
  const src = ta.value; ta.classList.add('tidying');
  try {
    if (!SET.hasKey) throw Object.assign(new Error('Set up Claude in Settings to use this.'), { code: 'NO_KEY' });
    const t = await call('ai:text', { task, effort, system, prompt: src });
    if (t && ta.isConnected) ta.value = t;
  } catch (e) {
    if (fallback && ta.isConnected) ta.value = fallback(src);
    if (!(fallback && e.code === 'NO_KEY')) toast(e.message + (fallback ? ' Simple rules were used instead.' : ''));
  }
  ta.classList.remove('tidying');
}

/* ---------- sample data ---------- */
function sampleData() {
  const C = (name, ageY, ndis, end, hours, usedMin, sup, notes, pm = 'Capital Guardians') => {
    const c = { id: uid(), name, dob: iso(new Date(T0.getFullYear() - ageY, 2, 14)), ndis, planStart: addDays(TODAY, end - 365), planEnd: addDays(TODAY, end), pm, folder: '', sc: { hours, rate: 0, priorMin: usedMin },
      supports: [], docs: {}, notes: notes.map(([ago, type, mins, text]) => ({ id: uid(), date: addDays(TODAY, -ago), type, mins, text })), budgets: [], stmt: null, reviewed: '' };
    sup.forEach(([kind, provider, freq, ageD, req]) => { const s = { id: uid(), kind, provider, freq, contact: '', label: '', docName: '' }; c.supports.push(s);
      if (ageD != null || req != null) c.docs[s.id] = { date: ageD != null ? addDays(TODAY, -ageD) : '', file: '', ...(req != null ? { req: addDays(TODAY, -req) } : {}) }; });
    return c;
  };
  const list = [
    C('Dawit Tesfaye', 45, '430 118 264', 20, 40, 2265, [['ot', 'Harbour Allied Health', 'Fortnightly', 102], ['psych', 'Dr Imogen Castellanos', 'Monthly', 44], ['sw', 'Kindred Community Care', '3 × weekly', null, 6]],
      [[2, 'Phone call', 25, 'Phone call with Dawit (25 min).\n\nDiscussed:\n- Dawit is happy with his current support workers and wants to keep the same roster.\n- He would like more hours for community access next plan.\n\nNext steps:\n- Chase Kindred Community Care for the progress summary.'], [9, 'Provider liaison', 20, 'Call with Harbour Allied Health about the updated FCA. Report confirmed as final and saved to file.']]),
    C('Amara Okafor', 34, '431 772 905', 48, 60, 2910, [['ot', 'Northside OT Group', 'Monthly', 412], ['psych', 'Clear Mind Psychology', 'Fortnightly', null], ['sw', 'Kindred Community Care', 'Daily', 58]],
      [[4, 'Video call', 40, 'Video call with Amara and her mother (40 min).\n\nDiscussed:\n- Sleep has improved since the routine change in October.\n- Amara wants to start a TAFE short course in Term 1.\n\nNext steps:\n- Ask Northside OT for an updated Functional Capacity Assessment.\n- Request a support letter from Clear Mind Psychology.']]),
    C('Tomasz Wieczorek', 52, '430 556 318', 112, 96, 5265, [['physio', 'MoveWell Physiotherapy', 'Weekly', 88], ['sil', 'Larkspur Living', '24/7', null], ['bsp', 'Steady Ground Behaviour Support', 'Monthly', 201]],
      [[1, 'Provider liaison', 35, 'Call with Larkspur Living house manager (35 min).\n\nDiscussed:\n- Two incidents this month, both resolved on shift.\n- Roster change from January.\n\nNext steps:\n- Larkspur to send the incident summaries and the SIL provider report.']]),
    C('Lani Kealoha', 27, '432 090 441', 160, 48, 1260, [['speech', 'Clear Voice Speech Pathology', 'Weekly', 31], ['ot', 'Northside OT Group', 'Fortnightly', 148], ['sw', 'Open Door Supports', '2 × weekly', 19]],
      [[6, 'Face to face', 60, 'Home visit with Lani (60 min). Reviewed goals for the next plan. Lani wants to keep speech therapy weekly and add a social group.']]),
    C('Priya Raman', 41, '431 204 687', 205, 36, 865, [['psych', 'Dr Imogen Castellanos', 'Fortnightly', 240], ['sw', 'Open Door Supports', 'Weekly', null]], [[12, 'Phone call', 15, 'Check-in call with Priya (15 min). No changes to supports. Next check-in booked for January.']]),
    C('Jack Nguyen-Hart', 19, '433 615 072', 262, 72, 480, [['ot', 'Harbour Allied Health', 'Monthly', 70], ['speech', 'Clear Voice Speech Pathology', 'Fortnightly', null], ['psych', 'Clear Mind Psychology', 'Monthly', null]], []),
    C('Elsie Marlow', 68, '430 873 529', 310, 30, 270, [['physio', 'MoveWell Physiotherapy', 'Fortnightly', 20], ['sw', 'Kindred Community Care', 'Daily', 35], ['ot', 'Northside OT Group', 'Quarterly', 300]], [], 'NDIA-managed'),
    C('Sofia Marchetti', 30, '432 448 196', 340, 54, 150, [['bsp', 'Steady Ground Behaviour Support', 'Monthly', 12], ['psych', 'Clear Mind Psychology', 'Fortnightly', 25]], [])
  ].map(fix);
  const B = [[38000, .93, 14500, 1.03], [52000, .80, 18000, .90], [124000, .68, 22000, .50], [41000, .55, 16000, .28], [26000, .44, 9000, .38], [34000, .12, 21000, .27], [47000, .15, 6000, .11], [19000, .06, 24000, .08]];
  list.forEach((c, i) => { c.budgets = [{ id: uid(), name: 'Core supports', total: B[i][0], spent: Math.round(B[i][0] * B[i][1]) }, { id: uid(), name: 'Capacity building', total: B[i][2], spent: Math.round(B[i][2] * B[i][3]) }]; });
  list.forEach(c => { const gone = -startIn(c); c.hist = [.35, .7].map(p => ({ date: addDays(TODAY, -Math.round(gone * (1 - p))), rows: c.budgets.map(b => ({ name: b.name, total: b.total, spent: Math.round(b.spent * p * (p < .5 ? .8 : 1.06)) })) })); });
  const G = [['Live more independently at home', 'Build confidence using public transport'], ['Start a TAFE short course', 'Keep a steady sleep routine']];
  list.slice(0, 2).forEach((c, i) => { c.goals = G[i].map(text => ({ id: uid(), text })); if (c.notes[0]) c.notes[0].goals = [c.goals[0].id]; });
  list[0].tasks = [{ id: uid(), text: 'Chase Kindred Community Care for the progress summary', due: addDays(TODAY, -1), done: false }, { id: uid(), text: 'Book the plan reassessment meeting', due: addDays(TODAY, 5), done: false }];
  list[1].tasks = [{ id: uid(), text: 'Ask Northside OT for an updated Functional Capacity Assessment', due: addDays(TODAY, 3), done: false }];
  list[0].contacts = [{ id: uid(), name: 'Selam Tesfaye', role: 'Sister', phone: '0400 000 000', email: '' }];
  list[1].expiries = [{ id: uid(), type: 'Consent form', name: 'Consent to share information', date: addDays(TODAY, 21), file: '' }];
  list[2].expiries = [{ id: uid(), type: 'Service agreement', name: 'Larkspur Living', date: addDays(TODAY, 140), file: '' }];
  return list;
}

/* ---------- actions ---------- */
async function importProfile() {
  if (!SET.hasKey) { toast('Add a Claude API key in Settings so the document can be read. You can still add the participant by hand.'); return clientForm(null); }
  const file = await call('dialog:file', { title: 'Choose a support summary', extensions: ['docx', 'pdf', 'txt'] });
  if (!file) return;
  busy('Reading ' + file.name + '…');
  try {
    const p = await call('ai:extract', { kind: 'profile', text: await call('doc:text', { file: file.path }) });
    forceClose();
    clientForm(null, { name: p.name, ndis: p.ndis_number, dob: p.date_of_birth, planStart: p.plan_start, planEnd: p.plan_end, pm: p.plan_manager, folder: '', sc: { hours: p.support_coordination_hours || '' },
      supports: (p.supports || []).map(s => ({ id: uid(), kind: s.kind, label: s.kind === 'other' ? s.service_name : '', docName: '', provider: s.provider, freq: s.frequency, contact: s.contact })),
      budgets: (p.budgets || []).filter(b => !/coordinat/i.test(b.name)).map(b => ({ id: uid(), name: b.name, total: b.total, spent: 0 })),
      _note: `Read from ${file.name}: ${(p.supports || []).length} supports found. Check every field before you save.` });
  } catch (e) { aiFail(e); }
}
async function readStatement(c) {
  if (!SET.hasKey) { toast('Add a Claude API key in Settings so the statement can be read. Until then, use Edit budgets.'); return; }
  const file = await call('dialog:file', { title: 'Choose the plan manager statement', defaultPath: c.folder || undefined, extensions: ['pdf', 'docx', 'txt', 'csv'] });
  if (!file) return;
  busy('Reading ' + file.name + '…');
  try {
    const s = await call('ai:extract', { kind: 'statement', text: await call('doc:text', { file: file.path }) });
    forceClose();
    const num = v => Math.round((Number(v) || 0) * 100) / 100;
    const rows = (s.categories || []).filter(x => !/coordinat/i.test(x.name)).map(x => ({ name: x.name, total: num(x.budget) || num(num(x.spent) + num(x.remaining)), spent: num(x.spent) || Math.max(0, num(num(x.budget) - num(x.remaining))) }));
    if (!rows.length) return toast('No budget figures were found in that file.');
    const mismatch = s.participant_name && !s.participant_name.toLowerCase().includes(first(c).toLowerCase());
    budgetForm(c, rows, mismatch ? `This statement is addressed to ${s.participant_name}, not ${c.name}. Make sure it is the right file.` : '', { name: file.name, path: file.path, period: (s.period_end || '').slice(0, 7) || PREV });
  } catch (e) { aiFail(e); }
}
const ACT = {
  go: id => go(id),
  moreNotes: () => { U.noteLimit += PAGE * 2; refresh(); },
  open: id => { const y = $('#clist') && $('#clist').scrollTop; U.route = 'clients'; U.sel = id; U.pane = 'detail'; U.noteLimit = PAGE; render(); if (y != null && $('#clist')) $('#clist').scrollTop = y; const d = $('.det'); if (d) d.classList.add('in'); },
  showList: () => { U.pane = 'list'; render(); },
  filter: id => { U.filter = id; const cur = by(U.sel); if (cur && !!cur.archived !== (id === 'arch')) U.sel = null; render(); },
  tab: id => { U.tab = id; U.noteLimit = PAGE; refresh(); },
  openFunding: id => { U.tab = 'funding'; ACT.open(id); },
  newClient: () => clientForm(null),
  editClient: id => clientForm(by(id)),
  importProfile: () => importProfile().catch(aiFail),
  sample: () => { DB.clients.push(...sampleData()); U.sel = null; changed(); renderDock(); toast('Eight sample participants added'); },
  formFolder: async () => { const f = await call('dialog:folder', { title: 'Choose this participant\'s folder' }); if (f) $('#modal [name=folder]').value = f; },
  askDelete: id => { const c = by(id); if (U.session && U.session.id === id) return toast('End the check-in with this participant first.'); showModal(`<div class="spread"><h2>Delete ${esc(c.name)}?</h2>${closeX}</div><p style="margin-top:12px">This removes the profile, ${c.notes.length} case note${c.notes.length === 1 ? '' : 's'} and the budgets from this app. It cannot be undone. Files in the participant's folder are not touched.</p>
    <div class="spread" style="margin-top:20px"><button class="btn ghost" data-act="closeAll">Keep</button><button class="btn danger" data-act="doDelete" data-id="${id}">Delete participant</button></div>`); },
  doDelete: id => { if (U.session && U.session.id === id) return; DB.clients = DB.clients.filter(c => c.id !== id); delete U.files[id]; if (U.noteClient === id) U.noteClient = 'all'; U.sel = null; forceClose(); changed(); renderDock(); toast('Participant deleted'); },
  newSupport: id => supportForm(by(id)),
  editSupport: (id, sid) => supportForm(by(id), by(id).supports.find(s => s.id === sid)),
  delSupport: (id, sid) => { const c = by(id); c.supports = c.supports.filter(s => s.id !== sid); delete c.docs[sid]; forceClose(); changed(); },
  request: (id, sid) => requestEmail(by(id), sid),
  evidence: (id, sid) => evidenceForm(by(id), by(id).supports.find(s => s.id === sid)),
  clearEvidence: (id, sid) => { delete by(id).docs[sid]; forceClose(); changed(); },
  evFile: async id => { const c = by(id), f = await call('dialog:file', { title: 'Choose the report', defaultPath: c.folder || undefined }); if (!f) return; $('#modal [name=file]').value = f.path; const d = iso(new Date(f.mtime)); $('#modal [name=date]').value = d > TODAY ? TODAY : d; toast('Date set from the file. Check it matches the date on the report.'); },
  evDate: async () => { const file = $('#modal [name=file]').value; if (!file) return toast('Choose the file first.'); if (!SET.hasKey) return toast('Add a Claude API key in Settings to read the date from the file.');
    const btn = $('#modal [data-act=evDate]'); btn.disabled = true;
    const box = $('#modal [name=date]');
    try { const r = await call('ai:extract', { kind: 'docdate', text: (await call('doc:text', { file })).slice(0, 12000) }); if (!box.isConnected) return; if (r.document_date && r.document_date <= TODAY) { box.value = r.document_date; toast(`Dated ${fmt(r.document_date)}${r.document_type ? ' · ' + r.document_type : ''}`); } else toast('No date was found in the file. Enter it by hand.'); }
    catch (e) { toast(e.message); } finally { btn.disabled = false; } },
  linkFolder: async id => { const f = await call('dialog:folder', { title: 'Choose this participant\'s folder' }); if (!f) return; by(id).folder = f; delete U.files[id]; changed(); },
  makeFolder: async id => { try { by(id).folder = await call('files:makeFolder', { name: by(id).name }); delete U.files[id]; changed(); } catch (e) { toast(e.message); } },
  reloadFiles: id => { loadFiles(by(id), true); refresh(); },
  openFolder: id => call('files:reveal', { file: by(id).folder }).catch(e => toast(e.message)),
  openFile: file => call('files:open', { file }).catch(e => toast(e.message)),
  addFile: async id => { const c = by(id), f = await call('dialog:file', { title: 'Choose a file to add' }); if (!f) return;
    try { await call('files:copyIn', { src: f.path, folder: c.folder }); loadFiles(c, true); refresh(); toast(`${f.name} added to ${first(c)}'s folder`); } catch (e) { toast(e.message); } },
  editBudgets: id => budgetForm(by(id)),
  addBudRow: () => $('#budBody').insertAdjacentHTML('beforeend', budRow({})),
  readStmt: id => readStatement(by(id)).catch(aiFail),
  review: id => { const c = by(id); c.reviewed = reviewed(c) ? '' : THIS; changed(); },
  draft: id => openDraft(id),
  copyRep: () => navigator.clipboard.writeText($('#rep').value).then(() => toast('Report copied'), () => toast('Copy was blocked. Select the text and copy it yourself.')),
  polish: () => rewrite($('#rep'), { task: 'report', effort: 'medium', system: 'You edit progress reports for NDIS support coordinators in Australia. Rewrite the draft in clear, professional Australian English. Keep every heading, name, date and figure exactly as given. Keep the outstanding documents listed. Do not add facts or recommendations. Leave the final recommendations section as the placeholder. Reply with the report only, in plain text with no markdown.' }),
  pick: () => { U.picking = true; renderDock(); },
  cancelPick: () => { U.picking = false; renderDock(); },
  startPicked: () => start($('#pkC').value, $('#pkT').value),
  startFor: id => { if (U.session) return toast('A check-in is already running'); start(id, TYPES[0]); },
  capToggle: () => { U.capOpen = !U.capOpen; renderCap(); },
  mic: () => { if (U.listening) stopMic(); else if (U.session.consent) startMic(); else askConsent(); },
  stop: async () => { const s = U.session; if (!s) return; const mins = Math.max(1, Math.round(elapsedSec() / 60));
    await stopMic(); call('activity:stop').catch(() => {}); U.session = null; renderDock();
    const v = s.feed.filter(l => l.k === 'voice').map(l => l.text), a = [...new Set(s.feed.filter(l => l.k === 'screen').map(l => l.text))];
    openDrawer({ id: s.id, type: s.type, mins, timed: true, consent: !!s.consent, raw: v.join('\n') + (a.length ? (v.length ? '\n\n' : '') + 'Activity during session:\n' + a.map(x => '- ' + x).join('\n') : '') }); },
  newNote: id => { if (!live().length) return; openDrawer(id ? { id } : {}); },
  editNote: (id, nid) => { const n = by(id).notes.find(x => x.id === nid); openDrawer({ id, type: n.type, mins: n.mins, raw: n.text, date: n.date, noteId: nid, bill: n.bill !== false, goals: [...(n.goals || [])] }); },
  delNote: () => { const c = by(D.id); c.notes = c.notes.filter(n => n.id !== D.noteId); forceClose(); changed(); toast('Case note deleted'); },
  tidy: () => { const ta = $('#nText'); if (!ta.value.trim()) return toast('Type a few rough notes first');
    const c = by($('#nClient').value), type = $('#nType').value, mins = +$('#nMins').value || 1;
    return rewrite(ta, { task: 'note', effort: 'low', fallback: raw => tidyRules(raw, type, mins, c), system: `You help an NDIS support coordinator in Australia write brief case notes. Rewrite the rough notes as a concise, factual case note in plain English. Format: first line "${type} with ${first(c)} (${mins} min).", then a blank line, "Discussed:" with dash bullets, a blank line, "Next steps:" with dash bullets. Leave out a section that would be empty. Voice-to-text lines may contain small errors; fix obvious ones without changing the meaning. If the notes contain an "Activity during session:" list of window titles, keep only the lines that relate to this participant's work, tidy them, and put them last under "Activity during session:". Do not invent facts. Reply with the note only, in plain text with no markdown.` }); },
  saveNote: () => { const c = by($('#nClient').value), mins = Math.round(+$('#nMins').value), date = $('#nDate').value || TODAY, bill = $('#nBill').checked, goals = [...D.goals], editing = D.noteId;
    let text = $('#nText').value.trim();
    if (!text) return toast('Write what happened before saving'); if (!(mins >= 1)) return toast('Enter the minutes spent');
    if (D.consent && !/consent|agreed to voice/i.test(text)) text += `\n\n${first(c)} agreed to voice-to-text being used during this check-in.`;
    if (mins > 600) return toast('A case note can cover at most 600 minutes.'); if (date > TODAY) return toast('The date cannot be in the future.');
    const rec = { type: $('#nType').value, mins, text, date, bill, goals, billed: bill ? roundUp(mins) : 0, rate: rate(c) };
    if (editing) Object.assign(c.notes.find(n => n.id === editing), rec); else c.notes.push({ id: uid(), ...rec });
    const steps = editing ? [] : nextSteps(text);
    forceClose(); changed(); pipSaved(); toast(bill ? `Case note saved · ${money(roundUp(mins) / 60 * rate(c))} from ${first(c)}'s SC budget` : 'Case note saved · not billed');
    if (steps.length) followups(c, steps); },
  closeAll,
  saveKey: async () => { const k = $('#sKey').value.trim(); if (!k) return toast('Paste the key first.'); const r = await setSet({ apiKey: k }); toast(r.keyKeptForSessionOnly ? 'This computer cannot encrypt the key, so it is kept only until you close the app.' : 'Key saved'); },
  clearKey: async () => { await setSet({ apiKey: '' }); toast('Key removed'); },
  testKey: async () => { toast('Asking Claude…'); try { await call('ai:text', { task: 'test', effort: 'low', system: 'Reply with the single word: ready', prompt: 'Are you there?' }); toast(SET.aiMode === 'cli' ? 'Claude answered through your plan.' : 'The key works.'); } catch (e) { toast(e.message); } },
  pickRoot: async () => { const f = await call('dialog:folder', { title: 'Choose the participants folder' }); if (!f) return; await setSet({ rootFolder: f }); },
  saveRate: async () => { const v = Number($('#sRate').value); if (!(v > 0)) return toast('Enter the hourly rate.'); await setSet({ rate: v }); toast('Rate saved'); },
  toggleTrack: () => setSet({ trackActivity: !SET.trackActivity }).then(renderCap),
  speechOn: async () => { SET.asr = 'loading'; render(); try { await call('asr:load'); await setSet({ speech: true }); toast('Voice to text is on'); } catch (e) { SET.asr = 'none'; toast('The speech model could not be set up: ' + e.message); } render(); renderCap(); },
  speechOff: () => setSet({ speech: false }),
  revealData: () => call('data:reveal'),
  exportData: async () => { const p = await call('data:export', { data: DB }); if (p) toast('Backup saved'); }
};

/* an action runs straight away; whether it fails at once or later, the user is told */
function run(fn) { const oops = err => toast((err && err.message) || 'Something went wrong.'); try { Promise.resolve(fn()).catch(oops); } catch (err) { oops(err); } }
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act]; if (!fn) return;
  if (el.type !== 'submit') e.preventDefault();
  run(() => fn(el.dataset.id, el.dataset.kind));
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  run(() => FORMS[f.dataset.form](f, new FormData(f)));
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { U.q = e.target.value; $('#clist').innerHTML = clientRows(); }
  if (e.target.id === 'nClient') drawGoals();
  if (['nMins', 'nClient', 'nBill'].includes(e.target.id)) updCost();
  if (e.target.id === 'gq') drawSearch();
  if (e.target.id === 'billMonth' && e.target.value) { U.billMonth = e.target.value; $('#billBody').innerHTML = billingBody(U.billMonth); }
  if (e.target.id === 'noteClient') { U.noteClient = e.target.value; U.noteLimit = PAGE; refresh(); }
  if (e.target.id === 'sModel') run(() => setSet({ aiModel: e.target.value }).then(() => toast(`Claude requests now use ${MODELS.find(m => m[0] === SET.aiModel)[1]}`)));
  if (e.target.id === 'sEffort') run(() => setSet({ aiEffort: e.target.value }));
  if (e.target.id === 'usageRange') { U.usageDays = +e.target.value; refresh(); }
  if (e.target.classList.contains('prefSel')) run(() => setSet({ prefs: { [e.target.dataset.k]: /^\d+$/.test(e.target.value) ? +e.target.value : e.target.value } }));
  if (e.target.id === 'supKind') $('#supOther').style.display = e.target.value === 'other' ? '' : 'none';
});
document.addEventListener('keydown', e => {
  if (U.locked) return;
  if (e.key === 'Escape') closeAll();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ACT.search(); }
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const q = $('#q'); if (q) { e.preventDefault(); q.focus(); } }
});

