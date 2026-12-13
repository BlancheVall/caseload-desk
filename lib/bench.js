// Development timing run: `electron . --bench`. Uses a throwaway data folder (CASELOAD_TEST_DIR), never the real one.
const fs = require('fs'), path = require('path');

module.exports = async function bench({ win, app, t0 }) {
  const dir = process.env.CASELOAD_TEST_DIR, js = code => win.webContents.executeJavaScript(code, true);
  const out = { startupMs: Math.round(Date.now() - t0), sizes: {} };
  setTimeout(() => { out.error = 'timed out'; fs.writeFileSync(path.join(dir, 'bench.json'), JSON.stringify(out, null, 1)); app.exit(2); }, 300000);
  try {
    await js(`new Promise(r => setTimeout(r, 500))`);
    for (const [label, nc, nn] of [['typical: 40 participants, 800 notes', 40, 20], ['heavy: 300 participants, 6000 notes', 300, 20]]) {
      out.sizes[label] = await js(`(async () => {
        const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
        const words = 'call with participant about support roster provider report review plan goals transport therapy funding meeting follow up email assessment progress family'.split(' ');
        const text = () => Array.from({ length: 60 }, () => words[Math.floor(rnd() * words.length)]).join(' ');
        const kinds = Object.keys(KIND);
        DB = { v: 1, clients: Array.from({ length: ${nc} }, (_, i) => {
          const end = Math.floor(rnd() * 400) - 10, goals = [0, 1].map(g => ({ id: 'g' + i + '_' + g, text: 'Goal ' + g + ' ' + text().slice(0, 50) }));
          const supports = [0, 1, 2].map(k => ({ id: 's' + i + '_' + k, kind: kinds[(i + k) % kinds.length], provider: 'Provider ' + ((i * 3 + k) % 25), freq: 'Weekly', contact: 'p' + k + '@example.com', label: '', docName: '' }));
          return fix({ id: 'c' + i, name: 'Person ' + String(i).padStart(3, '0') + ' ' + words[i % words.length], ndis: '43' + String(1000000 + i), dob: '1980-03-14', planStart: addDays(TODAY, end - 365), planEnd: addDays(TODAY, end), pm: i % 4 ? 'Capital Guardians' : 'NDIA-managed', folder: '',
            sc: { hours: 60, rate: 0, priorMin: 0 }, supports, docs: Object.fromEntries(supports.filter((s, k) => (i + k) % 3).map((s, k) => [s.id, { date: addDays(TODAY, -Math.floor(rnd() * 500)), file: '' }])),
            notes: Array.from({ length: ${nn} }, (_, k) => ({ id: 'n' + i + '_' + k, date: addDays(TODAY, -Math.floor(rnd() * 300)), type: TYPES[k % TYPES.length], mins: 5 + Math.floor(rnd() * 55), text: text(), bill: k % 9 !== 0, goals: k % 3 ? [] : [goals[k % 2].id] })),
            budgets: [{ id: 'b1', name: 'Core supports', total: 40000, spent: Math.round(rnd() * 40000) }, { id: 'b2', name: 'Capacity building', total: 15000, spent: Math.round(rnd() * 15000) }],
            hist: [], goals, tasks: [0, 1, 2].map(k => ({ id: 't' + i + '_' + k, text: 'Task ' + text().slice(0, 40), due: addDays(TODAY, Math.floor(rnd() * 40) - 10), done: k === 2 })),
            contacts: [{ id: 'p' + i, name: 'Relative ' + i, role: 'Parent', phone: '0400 000 000', email: '' }], expiries: [{ id: 'x' + i, type: 'Consent form', name: 'Consent', date: addDays(TODAY, Math.floor(rnd() * 300)), file: '' }], stmt: null, reviewed: '' });
        }) };
        const time = (fn, n = 7) => { const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); fn(); void document.body.offsetHeight; a.push(performance.now() - t); } a.sort((x, y) => x - y); return +a[n >> 1].toFixed(2); };
        const R = {};
        U.blocked = true;                                   // timing only: nothing is written while views are measured
        U.sel = 'c5'; U.tab = 'summary';
        for (const r of ['overview', 'clients', 'tasks', 'reports', 'funding', 'notes']) { U.route = r; R['open ' + r] = time(() => render()); }
        U.route = 'tasks'; U.view = 'cal'; R['open calendar'] = time(() => render()); U.view = 'list';
        U.route = 'clients'; render();
        R['type in participant search'] = time(() => { U.q = 'person 1'; document.querySelector('#clist').innerHTML = clientRows(); }); U.q = '';
        R['tick a task (re-render)'] = time(() => refresh());
        R['search everything'] = time(() => searchHits('roster'));
        R['billing table'] = time(() => billingBody(THIS));
        R['reminders'] = time(() => reminders());
        U.blocked = false;
        const t = performance.now(); await call('store:save', { data: DB }); R['save to disk'] = +(performance.now() - t).toFixed(2);
        R['dom nodes on notes page'] = (() => { U.route = 'notes'; render(); return document.querySelectorAll('#main *').length; })();
        U.route = 'clients'; render();
        return R;
      })()`);
    }
    out.dataFileBytes = fs.statSync(path.join(dir, 'userData', 'data.json')).size;
  } catch (e) { out.error = String(e && e.stack || e); }
  fs.writeFileSync(path.join(dir, 'bench.json'), JSON.stringify(out, null, 1));
  app.exit(out.error ? 1 : 0);
};
