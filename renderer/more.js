'use strict';
/* Caseload Desk: tasks, calendar, contacts, goals, expiry dates, search, exports and the lock screen. Loaded after app.js. */
Object.assign(ICON, {
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  tasks: '<path d="m4 7 2 2 3.5-3.5M4 16l2 2 3.5-3.5M13.5 7.5H20M13.5 16.5H20"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.500 6 8.5-6"/>'
});
const shorten = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t;
const baseName = p => String(p).split(/[\\/]/).pop();
function closeModal() { const m = $('#modal'); m.dataset.locked = ''; m.classList.remove('on'); if (!$('#drawer').classList.contains('on')) $('#scrim').classList.remove('on'); layers(); if (U.conflict) setTimeout(showConflict); }

/* ---------- tasks ---------- */
const allTasks = () => live().flatMap(c => c.tasks.map(t => ({ c, t })));
const openTasks = () => allTasks().filter(x => !x.t.done).sort((a, b) => (a.t.due || '9999').localeCompare(b.t.due || '9999'));
function taskChip(t) {
  if (t.done) return '<span class="chip ok">Done</span>';
  const d = days(t.due);
  return d == null ? '<span class="chip">No date</span>' : d < 0 ? `<span class="chip crit">${-d} day${d === -1 ? '' : 's'} overdue</span>` : d === 0 ? '<span class="chip warn">Today</span>'
    : `<span class="chip ${d <= 7 ? 'info' : ''}">${fmt(t.due, false)}</span>`;
}
const taskRow = (c, t, showName) => `<div class="row task${t.done ? ' done' : ''}"><button class="tick" data-act="taskToggle" data-id="${c.id}" data-kind="${t.id}" aria-pressed="${!!t.done}" aria-label="${t.done ? 'Mark as not done' : 'Mark as done'}">${t.done ? ic('check', 14) : ''}</button>
  <button class="grow" style="text-align:left" data-act="taskEdit" data-id="${c.id}" data-kind="${t.id}"><span class="t" style="display:block">${esc(t.text)}</span>${showName ? `<span class="s">${esc(c.name)}</span>` : ''}</button>${taskChip(t)}</div>`;
function taskForm(c, t) {
  showModal(`<form data-form="task" data-kind="${t ? t.id : ''}"><div class="spread"><h2>${t ? 'Edit task' : 'New task'}</h2>${closeX}</div>
    <div style="display:flex;flex-direction:column;gap:12px;margin-top:16px">
    <label class="field">Participant<select name="client" ${t ? 'disabled' : ''}>${(t || (c && c.archived) ? [c] : sorted()).map(x => `<option value="${x.id}" ${c && x.id === c.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    ${t ? `<input type="hidden" name="client" value="${c.id}">` : ''}
    ${field('What needs doing', 'text', t ? t.text : '', 'required autocomplete="off"')}
    ${field('Due', 'due', t ? t.due : addDays(TODAY, 7), 'type="date"')}</div>
    <div class="spread" style="margin-top:20px">${t ? `<button type="button" class="btn danger" data-act="taskDel" data-id="${c.id}" data-kind="${t.id}">Delete</button>` : '<span></span>'}<span class="inline"><button type="button" class="btn ghost" data-act="closeAll">Cancel</button><button class="btn">Save</button></span></div></form>`);
  setTimeout(() => $('#modal [name=text]') && $('#modal [name=text]').focus(), 60);
}
function nextSteps(text) {
  const m = /Next steps:\n((?:- .*(?:\n|$))+)/.exec(text);
  return m ? m[1].split('\n').map(l => l.replace(/^- /, '').trim()).filter(Boolean) : [];
}
function followups(c, steps) {
  showModal(`<form data-form="followups" data-id="${c.id}"><div class="spread"><h2>Add follow-up tasks?</h2>${closeX}</div>
    <p class="hint" style="margin-top:8px">These are the next steps in the case note you just saved. Untick any you do not want as a task.</p>
    <div class="fu">${steps.map((s, i) => `<div class="fu-r"><input type="checkbox" name="on${i}" checked aria-label="Add this task"><input name="tx${i}" value="${esc(s)}" aria-label="Task"><input type="date" name="du${i}" value="${addDays(TODAY, 7)}" aria-label="Due date"></div>`).join('')}</div>
    <input type="hidden" name="n" value="${steps.length}">
    <div class="spread" style="margin-top:18px"><span></span><span class="inline"><button type="button" class="btn ghost" data-act="closeAll">Skip</button><button class="btn">Add tasks</button></span></div></form>`, true);
}
function vTasks() {
  if (!DB.clients.length) return vWelcome();
  const open = openTasks(), d = x => days(x.t.due), od = open.filter(x => d(x) != null && d(x) < 0),
    done = allTasks().filter(x => x.t.done).sort((a, b) => (b.t.doneOn || '').localeCompare(a.t.doneOn || ''));
  const groups = [['Overdue', od], ['Next 7 days', open.filter(x => d(x) != null && d(x) >= 0 && d(x) <= 7)], ['Later', open.filter(x => d(x) != null && d(x) > 7)], ['No date', open.filter(x => d(x) == null)]].filter(g => g[1].length);
  return `<div class="view"><header class="head"><div><div class="eyebrow">Follow-ups</div><h1 class="title">Tasks</h1>
    <p class="lede">${open.length} open${od.length ? `, ${od.length} overdue` : ''}. Next steps in a case note can be turned into tasks when you save it.</p></div>
    <span class="inline"><div class="seg">${[['list', 'To do'], ['cal', 'Calendar']].map(([k, l]) => `<button data-act="tasksView" data-id="${k}" aria-pressed="${U.view === k}">${l}</button>`).join('')}</div><button class="btn" data-act="taskNew">${ic('plus')}New task</button></span></header>
    ${U.view === 'cal' ? vCalendar() : `<section class="card">${groups.map(([name, list]) => `<div class="sub">${name}</div><div class="rows">${list.map(x => taskRow(x.c, x.t, true)).join('')}</div>`).join('') || '<p class="empty">No open tasks.</p>'}</section>
    ${done.length ? `<section class="card"><div class="card-h"><h2>Done</h2><button class="link" data-act="showDone">${U.showDone ? 'Hide' : `Show ${done.length}`}</button></div>${U.showDone ? `<div class="rows">${done.slice(0, 60).map(x => taskRow(x.c, x.t, true)).join('')}</div>` : ''}</section>` : ''}`}</div>`;
}

/* ---------- calendar ---------- */
function calEvents() {
  const E = [];
  live().forEach(c => {
    if (c.planEnd) { E.push({ d: c.planEnd, t: `${first(c)}: plan ends`, k: 'crit', id: c.id }); E.push({ d: addDays(c.planEnd, -PREP), t: `${first(c)}: report prep opens`, k: 'info', id: c.id }); }
    c.tasks.filter(t => !t.done && t.due).forEach(t => E.push({ d: t.due, t: `${first(c)}: ${t.text}`, k: '', id: c.id }));
    c.expiries.filter(x => x.date).forEach(x => E.push({ d: x.date, t: `${first(c)}: ${x.type.toLowerCase()} expires`, k: 'warn', id: c.id, files: true }));
  });
  return E;
}
function vCalendar() {
  const [y, m] = U.calMonth.split('-').map(Number), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = new Date(y, m, 0).getDate(), E = calEvents();
  let cells = '<div class="cd off"></div>'.repeat(lead);
  for (let d = 1; d <= n; d++) {
    const key = `${U.calMonth}-${String(d).padStart(2, '0')}`, ev = E.filter(e => e.d === key);
    cells += `<div class="cd${key === TODAY ? ' today' : ''}"><span class="dn num">${d}</span>${ev.slice(0, 3).map(e => `<button class="ev ${e.k}" data-act="${e.files ? 'openFiles' : 'open'}" data-id="${e.id}" title="${esc(e.t)}">${esc(e.t)}</button>`).join('')}${ev.length > 3 ? `<span class="more">+${ev.length - 3} more</span>` : ''}</div>`;
  }
  cells += '<div class="cd off"></div>'.repeat((7 - (lead + n) % 7) % 7);
  return `<section class="card"><div class="card-h"><h2>${mLabel(U.calMonth)}</h2><span class="inline"><button class="btn sm ghost" data-act="calMove" data-id="-1" aria-label="Previous month">${ic('back')}</button><button class="btn sm ghost" data-act="calMove" data-id="0">Today</button><button class="btn sm ghost" data-act="calMove" data-id="1" aria-label="Next month"><span style="display:flex;transform:scaleX(-1)">${ic('back')}</span></button></span></div>
    <div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<div class="ch">${x}</div>`).join('')}${cells}</div>
    <div class="legend" style="margin-top:14px"><span><i class="due"></i>Plan ends</span><span><i></i>Report prep opens</span><span><i class="later"></i>Task</span><span><i class="exp"></i>Consent or agreement expires</span></div></section>`;
}

/* ---------- contacts and email ---------- */
const splitContact = s => { const e = /[^\s,;<>]+@[^\s,;<>]+\.[^\s,;<>]+/.exec(s || ''); return { email: e ? e[0] : '', phone: (s || '').replace(e ? e[0] : '', '').replace(/^[\s,;·-]+|[\s,;·-]+$/g, '') }; };
const people = c => [...c.supports.filter(s => s.provider).map(s => ({ name: s.provider, role: kd(s).name, ...splitContact(s.contact), sid: s.id })), ...c.contacts.map(p => ({ ...p, pid: p.id }))];
function vContacts(c) {
  const P = people(c);
  return `<section class="card"><div class="card-h"><h2>Contacts</h2><button class="btn sm ghost" data-act="contactNew" data-id="${c.id}">${ic('plus')}Contact</button></div>
    <div class="rows">${P.map(p => `<div class="row"><button class="grow" style="text-align:left" data-act="${p.sid ? 'editSupport' : 'contactEdit'}" data-id="${c.id}" data-kind="${p.sid || p.pid}" title="Edit"><span class="t" style="display:block">${esc(p.name)}</span><span class="s">${esc(p.role || '')}</span></button>
      <span class="reach">${p.phone ? `<button class="link" data-act="copy" data-id="${esc(p.phone)}" title="Copy the number">${esc(p.phone)}</button>` : ''}${p.email ? `<button class="link" data-act="mailTo" data-id="${c.id}" data-kind="${esc(p.email)}" title="Write an email">${esc(p.email)}</button>` : ''}${!p.phone && !p.email ? '<span class="s">No details yet</span>' : ''}</span></div>`).join('')
      || '<p class="empty">No contacts yet. Providers appear here once you add supports. Add family members and others by hand.</p>'}</div></section>`;
}
function contactForm(c, p) {
  const v = p || {};
  showModal(`<form data-form="contact" data-id="${c.id}" data-kind="${p ? p.id : ''}"><div class="spread"><h2>${p ? 'Edit contact' : 'New contact'}</h2>${closeX}</div>
    <div style="display:flex;flex-direction:column;gap:12px;margin-top:16px">
    <div class="f2">${field('Name', 'name', v.name, 'required autocomplete="off"')}${field('Role', 'role', v.role, 'placeholder="Mother, plan manager, GP" autocomplete="off"')}</div>
    <div class="f2">${field('Phone', 'phone', v.phone, 'autocomplete="off"')}${field('Email', 'email', v.email, 'type="email" autocomplete="off"')}</div></div>
    <div class="spread" style="margin-top:20px">${p ? `<button type="button" class="btn danger" data-act="contactDel" data-id="${c.id}" data-kind="${p.id}">Remove</button>` : '<span></span>'}<span class="inline"><button type="button" class="btn ghost" data-act="closeAll">Cancel</button><button class="btn">Save</button></span></div></form>`);
}
function emailModal({ c, to, subject, body, sid }) {
  showModal(`<div class="spread"><h2>${sid ? 'Request the document' : 'Email'}</h2>${closeX}</div>
    <div style="display:flex;flex-direction:column;gap:12px">
    <label class="field">To<input id="mTo" type="email" value="${esc(to || '')}" placeholder="name@example.com" autocomplete="off"></label>
    <label class="field">Subject<input id="mSub" value="${esc(subject || '')}" autocomplete="off"></label>
    <label class="field">Message<textarea id="mBody" style="min-height:240px">${esc(body || '')}</textarea></label></div>
    <div class="spread">${sid ? `<button class="link" data-act="markRequested" data-id="${c.id}" data-kind="${sid}">Only mark as requested</button>` : '<span></span>'}
    <span class="inline">${SET.hasKey ? `<button class="btn sm ghost" data-act="mailPolish">${ic('spark')}Rewrite</button>` : ''}<button class="btn sm ghost" data-act="mailCopy" data-id="${c.id}" data-kind="${sid || ''}">Copy</button><button class="btn sm" data-act="mailOpen" data-id="${c.id}" data-kind="${sid || ''}">${ic('mail')}Open in email app</button></span></div>`, true);
}
function requestText(c, s) {
  const d = docOf(c, s), doc = kd(s).doc;
  return { subject: `Report request: ${c.name}`,
    body: `Hello${s.provider ? ' ' + s.provider : ''},\n\nI am the support coordinator for ${c.name}${c.ndis ? ` (NDIS number ${c.ndis})` : ''}. ${first(c)}'s plan ends on ${fmt(c.planEnd)} and I am preparing the progress report for the plan reassessment.\n\nCould you please send me the latest ${doc} for ${first(c)}?${d.date ? ` The most recent one I have on file is dated ${fmt(d.date)}, so an updated one is needed.` : ''} It would help to have it by ${fmt(addDays(TODAY, 14))}.\n\nThank you,\n` };
}
function requestEmail(c, sid) {
  const s = c.supports.find(x => x.id === sid);
  emailModal({ c, sid, to: splitContact(s.contact).email, ...requestText(c, s) });
}
function markRequested(c, sid) {
  const s = c.supports.find(x => x.id === sid);
  c.docs[sid] = { ...docOf(c, s), req: TODAY }; closeModal(); changed(); toast(`Marked as requested from ${s.provider || 'the provider'}`);
}

/* ---------- consents and agreements with an end date ---------- */
function expChip(x) {
  const d = days(x.date);
  return d == null ? '<span class="chip">No end date</span>' : d < 0 ? `<span class="chip crit">Expired ${fmt(x.date)}</span>` : d <= 30 ? `<span class="chip warn">Expires in ${d} day${d === 1 ? '' : 's'}</span>` : `<span class="chip ok">Valid to ${fmt(x.date)}</span>`;
}
function vExpiries(c) {
  const list = [...c.expiries].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  return `<section class="card"><div class="card-h"><h2>Consents and agreements</h2><button class="btn sm ghost" data-act="expNew" data-id="${c.id}">${ic('plus')}Add</button></div>
    <div class="rows">${list.map(x => `<div class="row"><button class="grow" style="text-align:left" data-act="expEdit" data-id="${c.id}" data-kind="${x.id}" title="Edit"><span class="t" style="display:block">${esc(x.name || x.type)}</span><span class="s">${esc(x.type)}</span></button>${expChip(x)}${x.file ? `<button class="btn sm ghost" data-act="openFile" data-id="${esc(x.file)}">Open</button>` : ''}</div>`).join('')
      || '<p class="empty">Record the end date of each consent form and service agreement here to be reminded 30 days before it runs out.</p>'}</div></section>`;
}
function expiryForm(c, x) {
  const v = x || { type: 'Consent form' };
  showModal(`<form data-form="expiry" data-id="${c.id}" data-kind="${x ? x.id : ''}"><div class="spread"><h2>${x ? 'Edit' : 'Consent or agreement'}</h2>${closeX}</div>
    <div style="display:flex;flex-direction:column;gap:12px;margin-top:16px">
    <div class="f2"><label class="field">Type<select name="type">${['Consent form', 'Service agreement', 'Other document'].map(t => `<option ${v.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${field('Ends on', 'date', v.date, 'type="date" required')}</div>
    ${field('Name', 'name', v.name, 'placeholder="Consent to share information, or the provider name" autocomplete="off"')}
    <label class="field">File <small>(optional)</small><span class="inline"><input name="file" value="${esc(v.file || '')}" readonly placeholder="No file chosen"><button type="button" class="btn sm ghost" data-act="expFile" data-id="${c.id}">Choose</button></span></label></div>
    <div class="spread" style="margin-top:20px">${x ? `<button type="button" class="btn danger" data-act="expDel" data-id="${c.id}" data-kind="${x.id}">Remove</button>` : '<span></span>'}<span class="inline"><button type="button" class="btn ghost" data-act="closeAll">Cancel</button><button class="btn">Save</button></span></div></form>`);
}

/* ---------- goals ---------- */
function vGoals(c) {
  return `<section class="card"><div class="card-h"><h2>Plan goals</h2><button class="btn sm ghost" data-act="goalNew" data-id="${c.id}">${ic('plus')}Goal</button></div>
    <div class="rows">${c.goals.map(g => { const ns = c.notes.filter(n => (n.goals || []).includes(g.id)).sort((a, b) => b.date.localeCompare(a.date));
      return `<button class="row" style="width:100%;text-align:left" data-act="goalEdit" data-id="${c.id}" data-kind="${g.id}" title="Edit"><span class="grow"><span class="t" style="display:block">${esc(g.text)}</span><span class="s">${ns.length ? `${ns.length} case note${ns.length === 1 ? '' : 's'} · latest ${fmt(ns[0].date)}` : 'No case notes linked yet'}</span></span></button>`; }).join('')
      || '<p class="empty">Add the goals from the NDIS plan. You can then tick them on each case note, and the progress report groups your notes under each goal.</p>'}</div></section>`;
}
function goalForm(c, g) {
  showModal(`<form data-form="goal" data-id="${c.id}" data-kind="${g ? g.id : ''}"><div class="spread"><h2>${g ? 'Edit goal' : 'New goal'}</h2>${closeX}</div>
    <label class="field" style="margin-top:16px">Goal, as written in the plan<textarea name="text" style="min-height:110px" required>${esc(g ? g.text : '')}</textarea></label>
    <div class="spread" style="margin-top:20px">${g ? `<button type="button" class="btn danger" data-act="goalDel" data-id="${c.id}" data-kind="${g.id}">Remove</button>` : '<span></span>'}<span class="inline"><button type="button" class="btn ghost" data-act="closeAll">Cancel</button><button class="btn">Save</button></span></div></form>`);
}
function drawGoals() {
  const el = $('#nGoals'), c = by($('#nClient').value); if (!el || !D) return;
  D.goals = D.goals.filter(id => c.goals.some(g => g.id === id));
  el.innerHTML = c.goals.length ? `<div class="hint" style="font-weight:600;margin-bottom:6px">Goals this note relates to</div><div class="fl">${c.goals.map(g => `<button data-act="noteGoal" data-id="${g.id}" aria-pressed="${D.goals.includes(g.id)}" title="${esc(g.text)}">${esc(shorten(g.text, 44))}</button>`).join('')}</div>` : '';
}

/* ---------- billing ---------- */
const billLines = month => DB.clients.flatMap(c => c.notes.filter(n => n.date.slice(0, 7) === month && n.bill !== false).map(n => ({ c, n })))
  .sort((a, b) => a.c.name.localeCompare(b.c.name) || a.n.date.localeCompare(b.n.date));
function billingBody(month) {
  const L = billLines(month), per = {};
  L.forEach(({ c, n }) => { const p = per[c.id] = per[c.id] || { c, notes: 0, min: 0, amt: 0, rates: new Set() }; p.notes++; p.min += billMin(n); p.amt += amount(c, n); p.rates.add(noteRate(c, n)); });
  const rows = Object.values(per), tm = rows.reduce((t, r) => t + r.min, 0), ta = rows.reduce((t, r) => t + r.amt, 0);
  return rows.length ? `<table class="t"><thead><tr><th>Participant</th><th class="n">Notes</th><th class="n">Hours</th><th class="n">Rate</th><th class="n">Amount</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${esc(r.c.name)}</td><td class="n">${r.notes}</td><td class="n">${(r.min / 60).toFixed(1)}</td><td class="n">${r.rates.size === 1 ? money([...r.rates][0]) : 'mixed'}</td><td class="n">${money(r.amt)}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td class="n"></td><td class="n"><b>${(tm / 60).toFixed(1)}</b></td><td></td><td class="n"><b>${money(ta)}</b></td></tr></tbody></table>` : `<p class="empty">No billable case notes in ${mLabel(month)}.</p>`;
}
function billCsv(month) {
  const q = v => { let t = String(v == null ? '' : v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = "'" + t;      // a spreadsheet must not read a note as a formula
    return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const rows = [['Date', 'Participant', 'NDIS number', 'Contact type', 'Minutes recorded', 'Minutes billed', 'Hours billed', 'Hourly rate', 'Amount', 'Case note']];
  billLines(month).forEach(({ c, n }) => rows.push([n.date, c.name, c.ndis || '', n.type, n.mins, billMin(n), (billMin(n) / 60).toFixed(2), noteRate(c, n).toFixed(2), amount(c, n).toFixed(2), n.text.split('\n')[0]]));
  return rows.map(r => r.map(q).join(',')).join('\r\n');
}
function billingModal() {
  U.billMonth = U.billMonth || THIS;
  showModal(`<div class="spread"><h2>Billing</h2>${closeX}</div>
    <label class="field" style="max-width:220px">Month<input type="month" id="billMonth" value="${U.billMonth}" max="${THIS}"></label>
    <div id="billBody">${billingBody(U.billMonth)}</div>
    <div class="spread"><span class="hint">Billable case notes only${SET.round6 ? ', each rounded up to 6-minute units' : ''}. The file lists every note on its own line.</span><button class="btn sm" data-act="billSave">Save as CSV</button></div>`, true);
}

/* ---------- funding: spending over time and where it is heading ---------- */
function snap(c, period) {
  let d = TODAY;
  if (period) { const [y, m] = period.split('-').map(Number), end = iso(new Date(y, m, 0)); if (end < TODAY) d = end; }
  c.hist = c.hist.filter(h => h.date !== d);
  c.hist.push({ date: d, rows: c.budgets.map(b => ({ name: b.name, total: b.total, spent: b.spent })) });
  c.hist.sort((a, b) => a.date.localeCompare(b.date));
}
function series(c, b) {
  const len = Math.max(1, endIn(c) - startIn(c)), x = d => Math.min(1, Math.max(0, (days(d) - startIn(c)) / len)), P = [[0, 0]];
  if (b.name === 'Support coordination') {
    const bud = fund(c).bud || 1, ns = c.notes.filter(n => billMin(n) && inPlan(c, n)).sort((p, q) => p.date.localeCompare(q.date));
    let cum = Number(c.sc.priorMin) || 0;
    if (cum) P.push([x(ns[0] ? ns[0].date : TODAY), cum / bud]);
    ns.forEach(n => { cum += billMin(n); P.push([x(n.date), cum / bud]); });
  } else c.hist.forEach(h => { const r = h.rows.find(r => r.name === b.name); if (r && b.total && h.date < TODAY) P.push([x(h.date), r.spent / b.total]); });
  P.push([x(TODAY), b.total ? b.spent / b.total : 0]);
  return P.sort((p, q) => p[0] - q[0]);
}
function spark(c, b) {
  const W = 96, H = 28, P = series(c, b), top = Math.max(1, ...P.map(p => p[1])), pt = p => `${(p[0] * W).toFixed(1)},${(H - p[1] / top * H).toFixed(1)}`;
  return `<svg class="spark ${b.st}" viewBox="-2 -3 ${W + 4} ${H + 6}" width="${W}" height="${H + 6}" role="img" aria-label="Spending so far, against an even pace across the plan"><title>Spending so far (line) against an even pace across the plan (dashes)</title><path class="pace" d="M0,${H} L${W},${(H - H / top).toFixed(1)}"/><polyline points="${P.map(pt).join(' ')}"/></svg>`;
}
function project(c, b) {
  const gone = -startIn(c), left = endIn(c);
  if (!b.total || gone < 14 || left <= 0 || b.spent <= 0) return '';
  if (b.spent >= b.total) return 'Fully spent';
  const perDay = b.spent / gone, runOut = Math.round((b.total - b.spent) / perDay);
  return runOut < left ? `At this pace it runs out around ${fmt(addDays(TODAY, runOut))}, ${left - runOut} days before the plan ends`
    : `At this pace about ${money(Math.max(0, b.total - perDay * (gone + left)))} is unspent when the plan ends`;
}

/* ---------- one participant's whole record, as a PDF ---------- */
function recordHtml(c) {
  const h = esc, sec = (t, body) => body ? `<h2>${t}</h2>${body}` : '', table = (head, rows) => rows.length ? `<table><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${h(x)}</td>`).join('')}</tr>`).join('')}</table>` : '';
  const notes = [...c.notes].sort((a, b) => b.date.localeCompare(a.date));
  return `<!doctype html><html><head><meta charset="utf-8"><title>${h(c.name)}</title><style>
    body{font:10.5pt/1.45 Calibri,"Segoe UI",Arial,sans-serif;color:#111;margin:0}h1{font-size:20pt;margin:0 0 2pt}h2{font-size:12pt;margin:18pt 0 6pt;padding-bottom:3pt;border-bottom:1px solid #999}
    table{width:100%;border-collapse:collapse;font-size:9.5pt}th,td{text-align:left;padding:4pt 6pt;border-bottom:1px solid #ddd;vertical-align:top}th{color:#555;font-weight:600}
    .m{color:#555;font-size:9.5pt}.n{margin:0 0 10pt;page-break-inside:avoid}.n p{white-space:pre-wrap;margin:2pt 0 0}</style></head><body>
    <h1>${h(c.name)}</h1><div class="m">Participant record · printed ${fmt(TODAY)}${c.archived ? ' · archived ' + fmt(c.archived) : ''}</div>
    ${sec('Profile', table(['NDIS number', 'Date of birth', 'Plan', 'Plan manager'], [[c.ndis || 'not recorded', c.dob ? fmt(c.dob) : 'not recorded', `${fmt(c.planStart)} to ${fmt(c.planEnd)}`, c.pm || 'not recorded']]))}
    ${sec('Supports', table(['Support', 'Provider', 'How often', 'Report on file'], c.supports.map(s => [kd(s).name, s.provider || '', s.freq || '', docOf(c, s).date ? `${kd(s).doc}, ${fmt(docOf(c, s).date)}` : 'None'])))}
    ${sec('Goals', c.goals.length ? `<ul>${c.goals.map(g => `<li>${h(g.text)}</li>`).join('')}</ul>` : '')}
    ${sec('Contacts', table(['Name', 'Role', 'Phone', 'Email'], people(c).map(p => [p.name, p.role || '', p.phone || '', p.email || ''])))}
    ${sec('Funding', table(['Budget', 'Plan total', 'Spent', 'Used'], allBud(c).map(b => [b.name, money(b.total), money(b.spent), Math.round(b.pct) + '%'])))}
    ${sec('Consents and agreements', table(['Type', 'Name', 'Ends on'], c.expiries.map(x => [x.type, x.name || '', x.date ? fmt(x.date) : ''])))}
    ${sec('Tasks', table(['Task', 'Due', 'Status'], c.tasks.map(t => [t.text, t.due ? fmt(t.due) : '', t.done ? 'Done' + (t.doneOn ? ' ' + fmt(t.doneOn) : '') : 'Open'])))}
    ${sec(`Case notes (${notes.length})`, notes.map(n => `<div class="n"><div class="m">${fmt(n.date)} · ${h(n.type)} · ${n.mins} min · ${n.bill === false ? 'not billed' : money(amount(c, n))}</div><p>${h(n.text)}</p></div>`).join(''))}
    </body></html>`;
}

/* ---------- search everything ---------- */
/* Every match is counted, but only the ones that will be shown (SHOWN per group) are built. */
const SHOWN = 6, GROUPS = ['Participants', 'Contacts and providers', 'Case notes', 'Tasks', 'Goals', 'Files'];
function searchHits(q) {
  q = q.trim().toLowerCase(); if (q.length < 2) return [];
  const G = new Map(GROUPS.map(g => [g, { g, total: 0, list: [] }])), has = s => !!s && String(s).toLowerCase().includes(q);
  const cut = t => { const i = t.toLowerCase().indexOf(q); return (i > 40 ? '…' : '') + t.slice(Math.max(0, i - 40), i + 90).replace(/\s+/g, ' '); };
  const add = (g, make) => { const x = G.get(g); if (x.total++ < SHOWN) x.list.push({ g, ...make() }); };
  DB.clients.forEach(c => {
    if (has(c.name) || has(c.ndis)) add('Participants', () => ({ t: c.name, s: c.archived ? 'Archived' : 'Plan ends ' + fmt(c.planEnd), act: 'open', id: c.id }));
    people(c).forEach(p => { if (has(p.name) || has(p.email) || has(p.phone) || has(p.role)) add('Contacts and providers', () => ({ t: p.name, s: [p.role, c.name].filter(Boolean).join(' · '), act: 'open', id: c.id })); });
    c.notes.forEach(n => { if (has(n.text)) add('Case notes', () => ({ t: cut(n.text), s: `${c.name} · ${fmt(n.date)}`, act: 'openNotes', id: c.id })); });
    c.tasks.forEach(t => { if (has(t.text)) add('Tasks', () => ({ t: t.text, s: c.name + (t.done ? ' · done' : ''), act: 'taskEdit', id: c.id, kind: t.id })); });
    c.goals.forEach(g => { if (has(g.text)) add('Goals', () => ({ t: g.text, s: c.name, act: 'openGoals', id: c.id })); });
    ((U.files[c.id] || {}).list || []).forEach(f => { if (has(f.name)) add('Files', () => ({ t: f.name, s: c.name, act: 'openFile', id: f.path })); });
  });
  return [...G.values()].filter(x => x.total);
}
function drawSearch() {
  const el = $('#gres'), inp = $('#gq'); if (!el || !inp) return;
  const groups = searchHits(inp.value), H = U.hits = groups.flatMap(x => x.list); let i = 0;
  el.innerHTML = inp.value.trim().length < 2 ? '<p class="empty">Type at least two letters.</p>' : !H.length ? '<p class="empty">Nothing found.</p>'
    : groups.map(x => `<div class="sub">${x.g}</div><div class="rows">${x.list.map(h => `<button class="row" style="width:100%;text-align:left" data-act="hit" data-id="${i++}"><span class="grow"><span class="t" style="display:block">${esc(h.t)}</span><span class="s">${esc(h.s)}</span></span></button>`).join('')}</div>${x.total > SHOWN ? `<p class="hint" style="margin-top:6px">${x.total - SHOWN} more. Keep typing to narrow it down.</p>` : ''}`).join('');
}
function searchModal() {
  showModal(`<div class="spread"><h2>Search</h2>${closeX}</div><label class="search">${ic('search')}<input id="gq" placeholder="Participants, case notes, tasks, contacts, files" autocomplete="off"></label><div id="gres"><p class="empty">Type at least two letters.</p></div>`, true);
  setTimeout(() => $('#gq') && $('#gq').focus(), 60);
  let chain = Promise.resolve();                                 // folders are read one after another, and only while the search box is open
  live().filter(c => c.folder && !U.files[c.id]).forEach(c => { chain = chain.then(() => $('#gq') && $('#modal').classList.contains('on') ? loadFiles(c).then(drawSearch) : null); });
}

/* ---------- Claude usage ---------- */
const TASKS = { note: 'Tidy case notes', email: 'Rewrite emails', report: 'Rewrite progress reports', profile: 'Read profiles', statement: 'Read statements', docdate: 'Read report dates', test: 'Connection tests', other: 'Other' };
const modelName = id => (MODELS.find(m => m[0] === id) || [, String(id || 'unknown').replace(/^claude-/, '')])[1];
const tok = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(n);
const usd = n => n == null ? '–' : n < 0.01 && n > 0 ? '< $0.01' : '$' + n.toFixed(2);
const callTokens = x => x.in + x.out + x.cr + x.cw;
function totals(list) {
  return list.reduce((t, x) => { t.calls++; t.in += x.in + x.cr + x.cw; t.out += x.out; t.usd += x.usd || 0; t.unknown += x.usd == null ? 1 : 0; return t; }, { calls: 0, in: 0, out: 0, usd: 0, unknown: 0 });
}
function groupBy(list, key) {
  const m = new Map(); list.forEach(x => { const k = key(x); m.set(k, [...(m.get(k) || []), x]); });
  return [...m].map(([k, l]) => ({ k, ...totals(l) })).sort((a, b) => (b.in + b.out) - (a.in + a.out));
}
/* One bar per day. The whole column is the hover target, so a short bar is as easy to point at as a tall one. */
function usageBars(calls, n) {
  const byDay = new Map(); calls.forEach(x => { const d = iso(new Date(x.t)); byDay.set(d, [...(byDay.get(d) || []), x]); });
  const D = Array.from({ length: n }, (_, i) => { const d = addDays(TODAY, i - n + 1), t = totals(byDay.get(d) || []); return { d, ...t, tokens: t.in + t.out }; });
  const top = Math.max(1, ...D.map(x => x.tokens));
  return `<div class="ubars" role="img" aria-label="Tokens used per day over the last ${n} days">${D.map(x => `<div class="ubar${x.d === TODAY ? ' today' : ''}" data-tip="${esc(fmt(x.d, false))}: ${x.calls ? `${tok(x.tokens)} tokens · ${x.calls} request${x.calls === 1 ? '' : 's'} · ${usd(x.usd)}` : 'no requests'}"><i style="height:${x.tokens ? Math.max(2, x.tokens / top * 100) : 0}%"></i></div>`).join('')}</div>
    <div class="uaxis"><span>${fmt(D[0].d, false)}</span><span>Peak ${tok(top)} tokens a day</span><span>Today</span></div>`;
}
const usageTable = (rows, label) => rows.length ? `<table class="t"><thead><tr><th>${label}</th><th class="n">Requests</th><th class="n">Tokens in</th><th class="n">Tokens out</th><th class="n">Estimated cost</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td>${esc(r.label)}</td><td class="n">${r.calls}</td><td class="n">${tok(r.in)}</td><td class="n">${tok(r.out)}</td><td class="n">${usd(r.usd)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">No requests in this period.</p>';
function usageBlock() {
  if (!U.usage) return '<section class="card"><div class="card-h"><h2>Usage</h2></div><span class="busy"><span class="spin"></span>Loading…</span></section>';
  const all = U.usage.calls || [], n = U.usageDays || 30, from = addDays(TODAY, -n + 1);
  const inRange = all.filter(x => iso(new Date(x.t)) >= from), today = totals(all.filter(x => iso(new Date(x.t)) === TODAY)), month = totals(all.filter(x => iso(new Date(x.t)).slice(0, 7) === THIS)), range = totals(inRange);
  return `<div class="spread usage-h"><div><h2 class="h2">Usage</h2><p class="hint">Every request this app sends to Claude, counted on this computer. Only the numbers are kept, never what was sent.</p></div>
    <select id="usageRange" aria-label="Period">${[[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']].map(([k, l]) => `<option value="${k}" ${n === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${SET.aiMode === 'cli' ? '<div class="banner plain">You are using your Claude plan. Anthropic does not show apps how much of the plan is left, so this shows what this app used. Dollar figures are what the same requests would cost on the API; your plan is not charged by the request.</div>' : ''}
    <div class="tiles"><div class="tile"><b class="num">${tok(today.in + today.out)}</b><span>Tokens today · ${today.calls} request${today.calls === 1 ? '' : 's'}</span></div>
      <div class="tile"><b class="num">${usd(today.usd)}</b><span>Estimated cost today</span></div>
      <div class="tile"><b class="num">${tok(month.in + month.out)}</b><span>Tokens in ${esc(mLabel(THIS))}</span></div>
      <div class="tile"><b class="num">${usd(month.usd)}</b><span>Estimated cost in ${esc(mLabel(THIS))}</span></div></div>
    <section class="card"><div class="card-h"><h2>Tokens per day</h2><small>${tok(range.in + range.out)} in ${n} days</small></div>${usageBars(all, n)}</section>
    <div class="grid2"><section class="card"><div class="card-h"><h2>By task</h2><small>${n} days</small></div>${usageTable(groupBy(inRange, x => TASKS[x.task] ? x.task : 'other').map(r => ({ ...r, label: TASKS[r.k] })), 'Task')}</section>
      <section class="card"><div class="card-h"><h2>By model</h2><small>${n} days</small></div>${usageTable(groupBy(inRange, x => x.model).map(r => ({ ...r, label: modelName(r.k) })), 'Model')}</section></div>
    <div class="spread usage-f"><span class="hint">Costs are estimates from Anthropic's list prices, in US dollars. "Tokens in" includes text Claude re-read from its cache, which costs much less.${range.unknown ? ` ${range.unknown} request${range.unknown === 1 ? '' : 's'} went to a model without a known price.` : ''}</span>
      ${all.length ? '<button class="btn sm ghost" data-act="usageClear">Clear the record</button>' : ''}</div>`;
}

/* ---------- voice consent ---------- */
function askConsent() {
  const c = by(U.session.id);
  showModal(`<div class="spread"><h2>Before you listen</h2>${closeX}</div><p>Has ${esc(first(c))} agreed to voice-to-text for this check-in? Speech is turned into text on this computer and no recording is kept.</p>
    <p class="hint">Their agreement is written into the case note.</p>
    <div class="spread" style="margin-top:8px"><button class="btn ghost" data-act="closeAll">Not yet</button><button class="btn" data-act="consentYes">Yes, they agreed</button></div>`);
}

/* ---------- lock screen ---------- */
const lockEl = document.createElement('div'); lockEl.id = 'lock'; lockEl.className = 'lock'; document.body.append(lockEl);
const behind = ['.app', '#dock', '#cap', '#drawer', '#modal', '#scrim', '#toasts'];
let lastActive = Date.now();
function lockNow() {
  if (!SET.hasPin || U.locked) return;
  U.locked = true; behind.forEach(s => { $(s).inert = true; });
  flush().then(() => call('lock:now')).catch(() => {});       // save first: the main process answers nothing but the passcode check while locked
  lockEl.innerHTML = `<form data-form="unlock"><div class="logo">C</div><h2>Caseload Desk is locked</h2><label class="field">Passcode<input name="pin" type="password" autocomplete="off"></label><button class="btn">Unlock</button><p class="hint" id="lockMsg" role="status"></p></form>`;
  lockEl.classList.add('on'); pipUpdate(); setTimeout(() => { const i = lockEl.querySelector('input'); if (i) i.focus(); }, 60);
}
function unlock() { U.locked = false; behind.forEach(s => { $(s).inert = false; }); layers(); lockEl.classList.remove('on'); lockEl.innerHTML = ''; lastActive = Date.now(); pipUpdate(); }
['mousemove', 'mousedown', 'keydown', 'wheel'].forEach(ev => document.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }));
setInterval(() => {
  if (SET.hasPin && SET.lockMins > 0 && Date.now() - lastActive > SET.lockMins * 60000) lockNow();      // a running check-in keeps timing behind the lock
  if (iso(new Date()) !== TODAY) { setToday(); render(); }       // the app was left open past midnight: every "days left" figure moves on
}, 15000);

/* ---------- forms ---------- */
Object.assign(FORMS, {
  task(f, fd) {
    const c = by(fd.get('client')), tid = f.dataset.kind, text = fd.get('text').trim(); if (!c || !text) return toast('Say what needs doing.');
    if (tid) Object.assign(c.tasks.find(t => t.id === tid), { text, due: fd.get('due') }); else c.tasks.push({ id: uid(), text, due: fd.get('due'), done: false });
    forceClose(); changed();
  },
  followups(f, fd) {
    const c = by(f.dataset.id); let n = 0;
    for (let i = 0; i < +fd.get('n'); i++) { const text = (fd.get('tx' + i) || '').trim(); if (fd.get('on' + i) && text) { c.tasks.push({ id: uid(), text, due: fd.get('du' + i), done: false }); n++; } }
    forceClose(); changed(); if (n) toast(`${n} task${n === 1 ? '' : 's'} added for ${first(c)}`);
  },
  contact(f, fd) {
    const c = by(f.dataset.id), pid = f.dataset.kind, v = { name: fd.get('name').trim(), role: fd.get('role').trim(), phone: fd.get('phone').trim(), email: fd.get('email').trim() };
    if (pid) Object.assign(c.contacts.find(p => p.id === pid), v); else c.contacts.push({ id: uid(), ...v });
    forceClose(); changed();
  },
  async expiry(f, fd) {
    const c = by(f.dataset.id), xid = f.dataset.kind; let file = fd.get('file');
    try { if (file && c.folder) file = await call('files:copyIn', { src: file, folder: c.folder }); } catch (e) { return toast('The file could not be copied: ' + e.message); }
    const v = { type: fd.get('type'), name: fd.get('name').trim(), date: fd.get('date'), file };
    if (xid) Object.assign(c.expiries.find(x => x.id === xid), v); else c.expiries.push({ id: uid(), ...v });
    delete U.files[c.id]; forceClose(); changed();
  },
  goal(f, fd) {
    const c = by(f.dataset.id), gid = f.dataset.kind, text = fd.get('text').trim(); if (!text) return;
    if (gid) c.goals.find(g => g.id === gid).text = text; else c.goals.push({ id: uid(), text });
    forceClose(); changed();
  },
  async unlock(f, fd) {
    if (await call('lock:check', { pin: fd.get('pin') })) { unlock(); if (!U.loaded) return boot(); }
    else { f.querySelector('[name=pin]').value = ''; $('#lockMsg').textContent = 'That passcode is not right.'; }
  }
});

/* ---------- actions ---------- */
async function reload(data, note) {
  DB = data && Array.isArray(data.clients) ? data : { v: 1, clients: [] };
  DB.clients.forEach(fix); U.blocked = false; U.sel = null; U.files = {}; forceClose(); render(); renderDock(); if (note) toast(note);
}
Object.assign(ACT, {
  search: () => searchModal(),
  openUsage: async () => { U.usage = await call('usage:get'); U.setTab = 'claude'; go('settings'); },
  setTab: async k => { U.setTab = k; if (k === 'claude') { U.usage = await call('usage:get'); } entering(); render(); $('#main').scrollTop = 0; },
  pref: (k, v) => setSet({ prefs: { [k]: /^\d+$/.test(v) ? +v : v } }),
  prefToggle: k => setSet({ prefs: { [k]: !P()[k] } }),
  usageClear: () => showModal(`<div class="spread"><h2>Clear the usage record?</h2>${closeX}</div><p style="margin-top:12px">This removes the count of every Claude request so far. It does not change anything else.</p>
    <div class="spread" style="margin-top:20px"><button class="btn ghost" data-act="closeAll">Keep</button><button class="btn danger" data-act="usageClearYes">Clear</button></div>`),
  usageClearYes: async () => { await call('usage:clear'); U.usage = await call('usage:get'); forceClose(); refresh(); toast('Usage record cleared'); },
  hit: i => { const h = U.hits[+i]; if (!h) return; closeModal(); return ACT[h.act](h.id, h.kind); },
  lock: () => lockNow(),
  openFiles: id => { U.tab = 'files'; ACT.open(id); },
  openNotes: id => { U.tab = 'notes'; ACT.open(id); },
  openGoals: id => { U.tab = 'goals'; ACT.open(id); },
  copy: text => navigator.clipboard.writeText(text).then(() => toast('Copied'), () => toast('Copy was blocked.')),
  /* tasks */
  taskNew: id => { if (!live().length) return; taskForm(by(id) || by(U.sel) || null); },
  taskEdit: (id, tid) => taskForm(by(id), by(id).tasks.find(t => t.id === tid)),
  taskToggle: (id, tid) => { const t = by(id).tasks.find(x => x.id === tid); t.done = !t.done; t.doneOn = t.done ? TODAY : ''; changed(); },
  taskDel: (id, tid) => { const c = by(id); c.tasks = c.tasks.filter(t => t.id !== tid); forceClose(); changed(); },
  tasksView: id => { U.view = id; render(); },
  showDone: () => { U.showDone = !U.showDone; refresh(); },
  calMove: n => { if (n === '0') U.calMonth = THIS; else { const [y, m] = U.calMonth.split('-').map(Number); U.calMonth = mKey(new Date(y, m - 1 + Number(n), 1)); } refresh(); },
  /* contacts and email */
  contactNew: id => contactForm(by(id)),
  contactEdit: (id, pid) => contactForm(by(id), by(id).contacts.find(p => p.id === pid)),
  contactDel: (id, pid) => { const c = by(id); c.contacts = c.contacts.filter(p => p.id !== pid); forceClose(); changed(); },
  mailTo: (id, email) => emailModal({ c: by(id), to: email, subject: `Regarding ${by(id).name}`, body: 'Hello,\n\n\n\nThank you,\n' }),
  markRequested: (id, sid) => markRequested(by(id), sid),
  mailCopy: (id, sid) => navigator.clipboard.writeText($('#mBody').value).then(() => { if (sid) markRequested(by(id), sid); else { closeModal(); toast('Message copied'); } }, () => toast('Copy was blocked. Select the text and copy it yourself.')),
  mailOpen: async (id, sid) => { try { await call('mail:open', { to: $('#mTo').value, subject: $('#mSub').value, body: $('#mBody').value }); if (sid) markRequested(by(id), sid); else closeModal(); } catch (e) { toast(e.message); } },
  mailPolish: () => rewrite($('#mBody'), { effort: 'low', system: 'You help an NDIS support coordinator in Australia write short, polite, plain-English emails to providers and families. Rewrite the draft. Keep every name, date and request. Do not add facts. Reply with the email body only, in plain text.' }),
  /* consents and agreements */
  expNew: id => expiryForm(by(id)),
  expEdit: (id, xid) => expiryForm(by(id), by(id).expiries.find(x => x.id === xid)),
  expDel: (id, xid) => { const c = by(id); c.expiries = c.expiries.filter(x => x.id !== xid); forceClose(); changed(); },
  expFile: async id => { const f = await call('dialog:file', { title: 'Choose the signed document', defaultPath: by(id).folder || undefined }); if (f) $('#modal [name=file]').value = f.path; },
  /* goals */
  goalNew: id => goalForm(by(id)),
  goalEdit: (id, gid) => goalForm(by(id), by(id).goals.find(g => g.id === gid)),
  goalDel: (id, gid) => { const c = by(id); c.goals = c.goals.filter(g => g.id !== gid); c.notes.forEach(n => { if (n.goals) n.goals = n.goals.filter(x => x !== gid); }); forceClose(); changed(); },
  noteGoal: gid => { if (!D) return; D.goals = D.goals.includes(gid) ? D.goals.filter(x => x !== gid) : [...D.goals, gid]; drawGoals(); },
  /* billing and exports */
  billing: () => billingModal(),
  billSave: async () => { const p = await call('file:save', { name: `SC billing ${U.billMonth}.csv`, kind: 'csv', text: billCsv(U.billMonth) }); if (p) toast('Saved as ' + baseName(p)); },
  saveDocx: async id => { const c = by(id); try { const p = await call('file:save', { name: `Progress report - ${c.name} - ${TODAY}.docx`, kind: 'docx', text: $('#rep').value, folder: c.folder || undefined }); if (p) { delete U.files[id]; toast('Saved as ' + baseName(p)); } } catch (e) { toast(e.message); } },
  exportPdf: async id => { const c = by(id); busy('Building the PDF…');
    try { const p = await call('file:save', { name: `${c.name} - record - ${TODAY}.pdf`, kind: 'pdf', text: recordHtml(c), folder: c.folder || undefined }); forceClose(); if (p) { delete U.files[id]; toast('Saved as ' + baseName(p) + (c.folder ? ` in ${first(c)}'s folder` : '')); } }
    catch (e) { aiFail(e); } },
  /* archive */
  archive: id => { const c = by(id); if (U.session && U.session.id === id) return toast('End the check-in with this participant first.'); c.archived = TODAY; U.sel = null; forceClose(); changed(); renderDock(); toast(`${c.name} archived. Find them under Archived in the participants list.`); },
  restore: id => { const c = by(id); delete c.archived; U.filter = 'all'; U.sel = id; forceClose(); changed(); renderDock(); toast(`${c.name} restored`); },
  consentYes: () => { if (!U.session) return closeModal(); U.session.consent = true; closeModal(); startMic(); },
  /* settings */
  aiMode: async mode => {
    if (mode === SET.aiMode) return;
    if (mode === 'cli') { const r = await call('cc:check'); if (!r.found) return toast('Claude Code was not found on this computer. Install it, sign in with your Claude account, then choose this again.'); }
    await setSet({ aiMode: mode });
    if (mode === 'cli') toast('Now using your Claude plan through Claude Code. Use Test it to check that it is signed in.');
  },
  toggleRound: async () => { await setSet({ round6: !SET.round6 }); toast(SET.round6 ? 'New case notes are rounded up to 6-minute units' : 'New case notes are counted to the minute'); },
  savePin: async () => { const pin = $('#sPin').value, cur = $('#sPinCur') ? $('#sPinCur').value : '';
    try { Object.assign(SET, await call('lock:set', { pin, current: cur })); $('#sPin').value = ''; if ($('#sPinCur')) $('#sPinCur').value = ''; render(); toast(SET.hasPin ? 'Passcode lock is on' : 'Passcode lock is off'); } catch (e) { toast(e.message); } },
  saveLockMins: async () => { const v = Math.round(Number($('#sLockMins').value)); if (!(v >= 1)) return toast('Enter a number of minutes.'); await setSet({ lockMins: v }); toast(`Locks after ${v} minute${v === 1 ? '' : 's'} without use`); },
  dataMove: async () => { clearTimeout(saveTimer); saveTimer = null; await saving;
    try { const r = await call('data:move', { data: U.blocked ? null : DB }); if (!r) return; Object.assign(SET, r.settings);
      if (r.adopted) await reload(r.adopted, 'A data file was already in that folder, so the app has opened it. What was on this computer is still in its old file.');
      else { U.blocked = false; forceClose(); render(); toast('The data file is now kept in that folder.'); } }
    catch (e) { toast(e.message); } },
  dataLocal: async () => { clearTimeout(saveTimer); saveTimer = null; await saving;
    try { const r = await call('data:local', { data: U.blocked ? null : DB }); Object.assign(SET, r.settings); await reload(r.data, 'The data file is on this computer again.'); } catch (e) { toast(e.message); } },
  dataRetry: () => { clearTimeout(saveTimer); saveTimer = null; U.conflict = false; forceClose(); return boot(); },
  dataKeep: () => { U.blocked = false; U.conflict = false; closeModal(); return save(true).then(() => toast('Saved. The other version is still in your daily backups.')); }
});

/* The data file changed underneath the app. Nothing is written until the user says which version to keep. */
function dataChanged() { U.blocked = true; U.conflict = true; clearTimeout(saveTimer); saveTimer = null; showConflict(); }
function showConflict() {
  if (!U.conflict) return;
  if ($('#drawer').classList.contains('on') || ($('#modal').classList.contains('on') && !/data file has changed/.test($('#modal').textContent)))       // never on top of work in progress
    return toast('The data file was changed by another computer. Finish what you are doing: you will be asked which version to keep.');
  showModal(`<h2>The data file has changed</h2><p>Another computer, or another copy of this app, saved the data file while this window was open. To avoid losing either set of changes, nothing has been saved since.</p>
    <p class="hint">Opening the newer file discards what you changed in this window since your last save. Keeping this window's version replaces the file.</p>
    <div class="spread" style="margin-top:8px"><button class="btn ghost" data-act="dataKeep">Keep this window's version</button><button class="btn" data-act="dataRetry">Open the newer file</button></div>`, false, true);
}
window.api.onClosing(() => flush());
window.addEventListener('blur', () => { flush(); });

/* ---------- entrance motion: only when moving to another page or tab ---------- */
let enterTimer = null;
function entering() { const m = $('#main'); m.classList.add('enter'); clearTimeout(enterTimer); enterTimer = setTimeout(() => m.classList.remove('enter'), 1300); }
for (const k of ['open', 'tab', 'filter', 'tasksView', 'calMove']) { const f = ACT[k]; ACT[k] = (...args) => { entering(); return f(...args); }; }
const goPlain = go;
window.go = r => { entering(); return goPlain(r); };

/* ---------- start ---------- */
async function boot() {
  let problem = null, locked = false;
  try { const r = await call('store:load'); SET = { ...SET, ...r.settings }; locked = !!r.locked; problem = r.problem; if (!problem && !locked) DB = r.data; }
  catch (e) { problem = { message: e.message }; }
  DB.clients.forEach(fix); fresh();
  U.blocked = !!problem || locked; U.loaded = !problem && !locked; U.unsaved = false;
  applyPrefs();
  U.route = P().startPage && P().startPage !== 'auto' ? P().startPage : live().length ? 'clients' : 'overview';
  entering(); render(); renderDock();
  if (locked) return lockNow();                                // the data is only handed over after the passcode
  if (problem) return showModal(`<h2>Your data could not be opened</h2><p>${esc(problem.message)}</p><p class="hint">Nothing is saved until this is sorted out, so nothing can be overwritten.</p>
    <div class="spread" style="margin-top:8px"><button class="btn ghost" data-act="dataLocal">Use the file on this computer</button><span class="inline"><button class="btn ghost" data-act="dataRetry">Try again</button><button class="btn" data-act="dataMove">Choose the folder</button></span></div>`, false, true);
  const R = reminders();
  try { if (R.length && P().notify !== false && localStorage.getItem('notified') !== TODAY) { localStorage.setItem('notified', TODAY); call('notify', { title: 'Caseload Desk', body: `${R.length} reminder${R.length === 1 ? '' : 's'} today. Open the app to see them.` }); } } catch (e) { /* no notification is fine */ }
}
/* Ask before ending a check-in, when that is chosen in Settings */
{ const stopNow = ACT.stop;
  ACT.stop = () => P().confirmEnd ? showModal(`<div class="spread"><h2>End this check-in?</h2>${closeX}</div><p style="margin-top:12px">The timer stops and a case note opens with the time filled in.</p>
    <div class="spread" style="margin-top:20px"><button class="btn ghost" data-act="closeAll">Keep going</button><button class="btn" data-act="stopYes">End check-in</button></div>`) : stopNow();
  ACT.stopYes = () => { forceClose(); return stopNow(); }; }
boot();
