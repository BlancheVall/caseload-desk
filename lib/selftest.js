// Development check, run with `npm run selftest`. Uses a throwaway data folder (CASELOAD_TEST_DIR), never the real one.
const fs = require('fs'), path = require('path');

module.exports = async function selftest({ win, app, handlers }) {
  const dir = process.env.CASELOAD_TEST_DIR;
  const out = { checks: [], errors: [] };
  const check = (name, pass, detail) => out.checks.push({ name, pass: !!pass, detail: detail === undefined ? '' : detail });
  const js = code => win.webContents.executeJavaScript(code, true);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  win.webContents.on('console-message', (e, level, message) => { const lv = typeof level === 'number' ? level : (e && e.level === 'error' ? 3 : 0); const msg = message || (e && e.message) || ''; if (lv >= 3 && !/fonts\.g/.test(msg)) out.errors.push(msg); });
  setTimeout(() => { out.errors.push('selftest timed out after ' + out.checks.length + ' checks'); fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(out, null, 1)); app.exit(2); }, 240000);
  const shot = async name => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(dir, name), img.toPNG()); return img.getSize(); };

  try {
    /* test files: a Word profile, a PDF statement */
    const files = path.join(dir, 'Participants', 'Mei Lin Zhou');
    fs.mkdirSync(path.join(files, 'Reports'), { recursive: true });
    const JSZip = require('jszip'), zip = new JSZip();
    const paras = ['Support summary: Mei Lin Zhou', 'NDIS number 430 000 111. Plan 01/07/2026 to 30/06/2027. Plan managed by Capital Guardians.', 'Occupational therapy: Northside OT Group, fortnightly.'];
    zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    zip.file('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zip.file('word/document.xml', `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paras.map(p => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`);
    const docx = path.join(files, 'Support summary - Mei Lin Zhou.docx');
    fs.writeFileSync(docx, await zip.generateAsync({ type: 'nodebuffer' }));
    const { BrowserWindow } = require('electron');
    const pw = new BrowserWindow({ show: false });
    await pw.loadURL('data:text/html,' + encodeURIComponent('<h1>Capital Guardians Monthly Statement November 2026</h1><table><tr><td>Core Supports</td><td>Budget 38000.00</td><td>Spent 12500.00</td><td>Remaining 25500.00</td></tr></table>'));
    const pdf = await pw.webContents.printToPDF({}); pw.destroy();
    const pdfFile = path.join(files, 'Statement Nov 2026.pdf');
    fs.writeFileSync(pdfFile, pdf);
    fs.writeFileSync(path.join(files, 'Reports', 'OT FCA 2026.txt'), 'Functional Capacity Assessment, 3 August 2026');
    handlers.granted.add(path.resolve(dir, 'Participants'));

    check('Word document text is read', /Northside OT Group/.test(await handlers.docText(docx)));
    check('PDF statement text is read', /Remaining 25500/.test(await handlers.docText(pdfFile)));
    const listed = await handlers.listFiles(files);
    check('Folder listing finds files in sub-folders', listed.length === 3 && listed.some(f => /Reports/.test(f.rel)), listed.map(f => f.rel));

    /* page */
    await wait(600);
    check('Empty app shows the welcome screen', await js(`!!document.querySelector('.welcome')`));
    await js(`ACT.sample()`);
    check('Sample data loads eight participants', await js(`DB.clients.length`) === 8);
    const routes = {};
    for (const r of ['overview', 'clients', 'tasks', 'reports', 'funding', 'notes', 'settings']) { await js(`go('${r}')`); routes[r] = await js(`document.querySelector('#main').innerText.length`); }
    check('Every section renders', Object.values(routes).every(n => n > 150), routes);

    /* add a participant through the form */
    await js(`ACT.newClient(); (() => { const f = document.querySelector('form[data-form=client]'); const set = (n, v) => f.querySelector('[name=' + n + ']').value = v;
      set('name', 'Mei Lin Zhou'); set('ndis', '430 000 111'); set('planStart', addDays(TODAY, -265)); set('planEnd', addDays(TODAY, 100)); set('pm', 'Capital Guardians'); set('hours', '40');
      set('folder', ${JSON.stringify(files)}); f.requestSubmit(); })()`);
    await wait(300);
    check('A participant can be added from the form', await js(`DB.clients.length === 9 && by(U.sel).name === 'Mei Lin Zhou' && stage(by(U.sel)) === 'prep'`));
    await js(`ACT.newSupport(U.sel); (() => { const f = document.querySelector('form[data-form=support]'); f.querySelector('[name=provider]').value = 'Northside OT Group'; f.requestSubmit(); })()`);
    check('A support can be added and shows as missing its report', await js(`(() => { const c = by(U.sel); return c.supports.length === 1 && docState(c, c.supports[0]) === 'missing' && todo().some(t => t.c.id === c.id); })()`));
    await js(`(() => { const c = by(U.sel); ACT.request(c.id, c.supports[0].id); })()`);
    check('Requesting a report drafts an email to the provider', await js(`/Northside OT Group/.test(document.querySelector('#mBody').value) && /Mei Lin Zhou/.test(document.querySelector('#mBody').value)`));
    await js(`document.querySelector('[data-act=markRequested]').click()`); await wait(100);
    check('Requesting a report marks it requested', await js(`(() => { const c = by(U.sel); return docState(c, c.supports[0]) === 'requested'; })()`));
    await js(`(() => { const c = by(U.sel); ACT.evidence(c.id, c.supports[0].id); const f = document.querySelector('form[data-form=evidence]'); f.querySelector('[name=date]').value = addDays(TODAY, -30); f.requestSubmit(); })()`);
    await wait(200);
    check('Filing a report makes the document current', await js(`(() => { const c = by(U.sel); return docState(c, c.supports[0]) === 'ok' && ready(c) === 1; })()`));

    /* files tab reads the real folder */
    await js(`ACT.tab('files')`); await wait(700);
    check('Files tab lists the real folder', await js(`document.querySelectorAll('.row.file').length`) === 3, await js(`[...document.querySelectorAll('.det .sub')].map(e => e.textContent)`));
    check('Reading outside the chosen folders is refused', await js(`call('files:list', { folder: ${JSON.stringify(app.getPath('home'))} }).then(() => 'allowed', e => e.code)`) === 'NOT_ALLOWED');

    /* budgets */
    await js(`ACT.editBudgets(U.sel); (() => { const f = document.querySelector('form[data-form=budgets]'); const r = f.querySelectorAll('tbody tr')[0]; r.querySelector('[name=bt]').value = '38000'; r.querySelector('[name=bs]').value = '36000'; f.requestSubmit(); })()`);
    check('Budgets save and an overspend is flagged', await js(`(() => { const c = by(U.sel); return c.budgets.length === 2 && worst(c) === 'over'; })()`));

    /* Pip, the desk companion */
    const pip = await js(`(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms)), el = document.querySelector('#pip');
      const st = () => el.classList.contains('on') ? el.dataset.state : 'off';
      const o = { def: st(), saved: SET.prefs.pip };
      await ACT.prefToggle('pip'); o.on = st(); o.shown = getComputedStyle(el).display; o.src = el.querySelector('img').getAttribute('src');
      o.toggle = /data-act="prefToggle" data-id="pip"/.test(vGeneral());
      ACT.pick(); await w(250); o.pick = st(); ACT.cancelPick(); await w(250);
      go('reports'); o.reports = st(); go('funding'); o.funding = st(); go('clients');
      pipBusy = 1; pipUpdate(); o.busy = st(); pipBusy = 0; pipUpdate();
      pipSaved(); o.savedNow = st(); await w(1750); o.after = st();
      U.session = { id: U.sel, type: 'Video call', t: Date.now(), feed: [] }; pipUpdate(); o.video = st();
      U.session.type = 'Phone call'; pipUpdate(); o.phone = st(); U.session = null; pipUpdate();
      U.locked = true; pipUpdate(); o.locked = st() + (el.classList.contains('asleep') ? '+top' : ''); U.locked = false; pipUpdate();
      await ACT.pref('motion', 'less'); o.still = el.querySelector('img').getAttribute('src'); await ACT.pref('motion', 'system');
      const img = el.querySelector('img'), pe = (t, x, y) => img.dispatchEvent(new PointerEvent(t, { pointerId: 7, button: 0, clientX: x, clientY: y, bubbles: true }));
      let r = img.getBoundingClientRect(); pe('pointerdown', r.left + 40, r.top + 30); pe('pointerup', r.left + 40, r.top + 30); o.say = el.querySelector('.pip-say').textContent;
      pe('pointerdown', r.left + 40, r.top + 30); pe('pointermove', r.left - 300, r.top - 200);
      o.lifted = el.classList.contains('held') && /pip\\/drag\\//.test(img.getAttribute('src'));
      const quakes = () => document.getAnimations().filter(a => a.effect && a.effect.composite === 'add').length;
      pe('pointerup', r.left - 300, r.top - 200); await w(650); o.quakeHigh = quakes(); await w(2650);
      o.dropped = st() + (pipHome ? '+floor' : '+bar') + (/pip\\/drag\\//.test(img.getAttribute('src')) ? '+stuck' : '') + ':' + el.style.bottom;
      const d = document.querySelector('#dock').getBoundingClientRect(); r = img.getBoundingClientRect();
      pe('pointerdown', r.left + 40, r.top + 30); pe('pointermove', d.right - 60, d.top - 150); pe('pointerup', d.right - 60, d.top - 150); await w(500); o.quakeLow = quakes(); await w(2800);
      o.back = st() + (pipHome ? '+floor' : '+bar') + ':' + Math.round(el.getBoundingClientRect().bottom - d.top);
      r = img.getBoundingClientRect(); pe('pointerdown', r.left + 40, r.top + 30); pe('pointermove', d.right - 60, 120); pe('pointerup', d.right - 60, 120); await w(1100);
      o.gettingUp = /pip\\/drag\\//.test(img.getAttribute('src')); r = img.getBoundingClientRect();
      pe('pointerdown', r.left + 60, r.top + 60); pe('pointermove', d.right - 60, d.top - 150); o.regrab = el.classList.contains('held');
      pe('pointerup', d.right - 60, d.top - 150); await w(3300); o.back2 = st() + (pipHome ? '+floor' : '+bar');
      const dot = document.querySelector('#nav .pip'); o.dots = !!dot && getComputedStyle(dot).position === 'absolute' && dot.offsetWidth < 20;
      await ACT.prefToggle('pip'); o.off = st();
      return o;
    })()`);
    check('Pip is off by default, follows what the app is doing, and can be carried and dropped', pip.def === 'off' && pip.saved === false && pip.on === 'idle' && pip.shown === 'block' && pip.src === 'pip/idle.webp' && pip.toggle
      && pip.pick === 'select' && pip.reports === 'report' && pip.funding === 'funding' && pip.busy === 'processing' && pip.savedNow === 'saved' && pip.after === 'idle'
      && pip.video === 'off' && pip.phone === 'check-in' && pip.locked === 'sleep+top' && pip.still === 'pip/still/idle.webp' && /reminder|clear/.test(pip.say) && pip.lifted && pip.dropped === 'idle+floor:4px' && /^idle\+bar:-?[0-9]$/.test(pip.back) && pip.dots && pip.quakeHigh > 3 && pip.quakeLow === 0 && pip.gettingUp && pip.regrab && pip.back2 === 'idle+bar' && pip.off === 'off', pip);

    /* the check-in picker's own drop-downs */
    const picked = await js(`(async () => {
      ACT.pick();
      for (let n = 0; n < 40 && !document.querySelector('.dsel[data-for=pkT]'); n++) await new Promise(r => setTimeout(r, 50));
      const s = document.querySelector('.dsel[data-for=pkT]'); if (!s || document.querySelector('#dock select')) return 'no custom drop-down: ' + document.querySelector('#dock').dataset.state + ' ' + document.querySelector('#dock').innerHTML.slice(0, 120);
      s.querySelector('.dsel-b').click(); if (!s.classList.contains('open')) return 'did not open';
      [...s.querySelectorAll('li')].find(l => l.dataset.v === 'Video call').click();
      if (s.classList.contains('open') || document.querySelector('#pkT').value !== 'Video call' || s.querySelector('.dsel-v').textContent !== 'Video call') return 'click pick failed';
      const c = document.querySelector('.dsel[data-for=pkC]'), b = c.querySelector('.dsel-b');
      b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      if (!c.classList.contains('open')) return 'keyboard did not open';
      const k = key => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      k('End'); k('Enter');
      const last = [...c.querySelectorAll('li')].pop().dataset.v;
      if (document.querySelector('#pkC').value !== last) return 'keyboard pick failed';
      c.querySelector('.dsel-b').click(); k('Escape');
      if (c.classList.contains('open') || !U.picking) return 'escape should close only the list';
      ACT.cancelPick(); return 'ok';
    })()`);
    check('The check-in picker uses its own drop-downs, by mouse and keyboard', picked === 'ok', picked);

    /* check-in with real screen activity */
    await js(`ACT.tab('summary'); ACT.startFor(U.sel)`);
    await wait(7000);
    const feed = await js(`U.session ? U.session.feed : null`);
    check('Check-in captures the window in front', feed && feed.length >= 1 && feed[0].k === 'screen', feed);
    await js(`U.session.t -= 17 * 60000; ACT.stop()`); await wait(500);
    check('Ending a check-in opens a timed case note', await js(`D && D.timed && D.mins === 17 && /Activity during session/.test(document.querySelector('#nText').value)`));
    await js(`document.querySelector('#nText').value = 'spoke with mei about the tafe course\\nwill email the OT for the updated report'; ACT.tidy()`); await wait(400);
    const tidied = await js(`document.querySelector('#nText').value`);
    check('Without a key, notes are sorted by simple rules', /Discussed:/.test(tidied) && /Next steps:\n- Will email/.test(tidied), tidied);
    await js(`ACT.saveNote()`); await wait(150);
    check('Saving a note draws from the SC budget in 6-minute units', await js(`(() => { const c = by(U.sel), f = fund(c); return c.notes.length === 1 && f.used === 18 && f.bud === 2400; })()`));
    check('Next steps are offered as follow-up tasks', await js(`!!document.querySelector('form[data-form=followups]') && document.querySelector('[name=tx0]').value`) === 'Will email the OT for the updated report.');
    await js(`document.querySelector('form[data-form=followups]').requestSubmit()`); await wait(150);
    check('Follow-up task is saved with a due date', await js(`(() => { const t = by(U.sel).tasks; return t.length === 1 && t[0].due === addDays(TODAY, 7) && openTasks().some(x => x.t.id === t[0].id); })()`));
    await js(`(() => { const c = by(U.sel); ACT.taskToggle(c.id, c.tasks[0].id); })()`);
    check('A task can be ticked off', await js(`by(U.sel).tasks[0].done === true && by(U.sel).tasks[0].doneOn === TODAY`));

    /* non-billable note, goals, contacts, expiry dates */
    await js(`ACT.goalNew(U.sel); (() => { const f = document.querySelector('form[data-form=goal]'); f.querySelector('[name=text]').value = 'Start a TAFE short course'; f.requestSubmit(); })()`);
    await js(`ACT.newNote(U.sel); document.querySelector('#nText').value = 'Left a voicemail.'; document.querySelector('#nMins').value = 5; document.querySelector('#nBill').checked = false; document.querySelector('[data-act=noteGoal]').click(); ACT.saveNote()`); await wait(150);
    check('A non-billable note draws nothing and links to a goal', await js(`(() => { const c = by(U.sel), n = c.notes[1]; return fund(c).used === 18 && n.bill === false && n.goals[0] === c.goals[0].id; })()`));
    check('Report groups notes under the goal', await js(`/PROGRESS TOWARDS GOALS[\\s\\S]*Goal: Start a TAFE short course\\n- .*Left a voicemail/.test(buildReport(by(U.sel)))`));
    await js(`ACT.contactNew(U.sel); (() => { const f = document.querySelector('form[data-form=contact]'); f.querySelector('[name=name]').value = 'Wei Zhou'; f.querySelector('[name=role]').value = 'Father'; f.querySelector('[name=phone]').value = '0400 000 111'; f.requestSubmit(); })()`);
    check('Contacts list providers and added people', await js(`people(by(U.sel)).map(p => p.name).join('|')`) === 'Northside OT Group|Wei Zhou');
    await js(`ACT.expNew(U.sel); (() => { const f = document.querySelector('form[data-form=expiry]'); f.querySelector('[name=date]').value = addDays(TODAY, 12); f.querySelector('[name=name]').value = 'Consent to share information'; f.requestSubmit(); })()`); await wait(150);
    check('An expiring consent form raises a reminder', await js(`reminders().some(r => /Consent form for Mei Lin Zhou/.test(r.t) && r.chip[1] === '12 days')`));

    /* search, calendar, trend */
    await js(`ACT.search(); document.querySelector('#gq').value = 'tafe'; drawSearch()`);
    await wait(800);
    const groups = await js(`[...new Set(U.hits.map(h => h.g))]`);
    check('Search finds notes, goals and files', ['Case notes', 'Goals'].every(g => groups.includes(g)) && await js(`(document.querySelector('#gq').value = 'statement', drawSearch(), U.hits.some(h => h.g === 'Files'))`), groups);
    await js(`closeModal(); go('tasks'); ACT.tasksView('cal'); U.calMonth = by(DB.clients.find(c => c.name === 'Mei Lin Zhou').id).planEnd.slice(0, 7); refresh()`);
    check('Calendar shows the plan end date', await js(`[...document.querySelectorAll('.cal .ev')].some(e => /Mei: plan ends/.test(e.textContent))`));
    await js(`ACT.tasksView('list'); ACT.openFunding(DB.clients.find(c => c.name === 'Mei Lin Zhou').id)`);
    check('Funding tab draws a trend and a projection', await js(`document.querySelectorAll('.det .spark').length === 3 && /At this pace/.test(document.querySelector('.det .proj').textContent)`), await js(`[...document.querySelectorAll('.det .proj')].map(e => e.textContent)`));

    /* exports */
    const mei = await js(`DB.clients.find(c => c.name === 'Mei Lin Zhou').id`);
    const docxOut = await js(`call('file:save', { name: 'Progress report test.docx', kind: 'docx', text: buildReport(by('${mei}')), folder: by('${mei}').folder })`);
    const docxText = (await require('mammoth').extractRawText({ path: docxOut })).value;
    check('Progress report saves as a Word file that opens', /PROGRESS REPORT: SUPPORT COORDINATION/.test(docxText) && /Mei Lin Zhou/.test(docxText) && /RECOMMENDATIONS FOR THE NEXT PLAN/.test(docxText), docxText.slice(0, 80));
    await js(`ACT.exportPdf('${mei}')`); await wait(2500);
    const pdfs = fs.readdirSync(files).filter(f => /record.*\.pdf$/.test(f));
    check('Participant record exports as a PDF', pdfs.length === 1 && /Left a voicemail/.test(await handlers.docText(path.join(files, pdfs[0]))), pdfs);
    const csvOut = await js(`call('file:save', { name: 'billing test.csv', kind: 'csv', text: billCsv(THIS), folder: by('${mei}').folder })`);
    const csv = fs.readFileSync(csvOut, 'utf8');
    check('Billing export lists billable notes only, in 6-minute units', csv.split('\r\n').filter(l => /Mei Lin Zhou/.test(l)).length === 1 && /Mei Lin Zhou,430 000 111,Phone call,17,18,0\.30,/.test(csv), csv);

    /* archive and restore */
    await js(`ACT.archive('${mei}')`);
    check('Archiving hides a participant from the working lists', await js(`live().length === 8 && DB.clients.length === 9 && !sorted().some(c => c.id === '${mei}')`));
    await js(`go('clients'); ACT.filter('arch')`);
    check('Archived participants can be found again', await js(`document.querySelectorAll('#clist .ci').length === 1 && /Mei Lin Zhou/.test(document.querySelector('.det h1').textContent)`));
    await js(`ACT.restore('${mei}')`);
    check('Restoring brings them back', await js(`live().length === 9 && U.sel === '${mei}'`));

    /* voice consent */
    await js(`ACT.startFor('${mei}'); ACT.mic()`);
    check('Voice to text asks for consent first', await js(`/Has Mei agreed/.test(document.querySelector('#modal').textContent) && !U.listening`));
    await js(`closeModal(); U.session.consent = true; ACT.stop()`); await wait(300);
    await js(`document.querySelector('#nText').value = 'Short call.'; ACT.saveNote()`); await wait(150);
    check('Consent is written into the case note', await js(`/agreed to voice-to-text/.test(by('${mei}').notes.slice(-1)[0].text)`));
    check('Report draft includes the new participant data', await js(`/Mei Lin Zhou/.test(buildReport(by(U.sel))) && /17 min/.test(buildReport(by(U.sel)))`));
    check('AI without a key gives a clear message', await js(`call('ai:text', { system: 'x', prompt: 'y' }).then(() => 'ran', e => e.code)`) === 'NO_KEY');
    const { z } = require('zod'); const { zodOutputFormat } = require('@anthropic-ai/sdk/helpers/zod');
    let fmtOk = false; try { fmtOk = !!zodOutputFormat(z.object({ a: z.string() })); } catch (e) { out.errors.push('zodOutputFormat: ' + e.message); }
    check('Structured-output schema builds', fmtOk);

    /* Claude through the Claude Code program (only when asked for, because it uses the signed-in plan) */
    if (process.env.CASELOAD_TEST_CLI) {
      const cc = await js(`call('cc:check')`);
      check('Claude Code is found on this computer', cc.found && /Claude Code/.test(cc.version), cc);
      await js(`ACT.aiMode('cli')`); await wait(1500);
      check('Switching to the Claude plan needs no API key', await js(`SET.aiMode === 'cli' && SET.hasKey && !SET.keySaved`));
      const said = await js(`call('ai:text', { effort: 'low', system: 'Reply with the single word: ready', prompt: 'Are you there?' }).catch(e => 'ERR ' + e.code + ' ' + e.message)`);
      check('Text request is answered through Claude Code', /^ready\.?$/i.test(said), said);
      const last = await js(`call('usage:get').then(u => u.calls[u.calls.length - 1])`);
      check('A Claude plan request is counted with its tokens', last && last.mode === 'cli' && last.task === 'other' && last.in + last.cr + last.cw > 0 && last.out > 0 && typeof last.usd === 'number', last);
      const got = await js(`call('ai:extract', { kind: 'docdate', text: 'Northside OT Group\\nFunctional Capacity Assessment\\nDate of report: 3 August 2026\\nClient date of birth: 14/03/1992' }).catch(e => ({ error: e.code + ' ' + e.message }))`);
      check('Structured reading works through Claude Code', got.document_date === '2026-08-03', got);
      await js(`ACT.aiMode('key')`); await wait(300);
      check('Switching back to an API key works', await js(`SET.aiMode === 'key' && !SET.hasKey`));
    }

    /* settings */
    check('Rate setting saves', await js(`call('settings:set', { rate: 105.5 }).then(r => r.rate)`) === 105.5);
    check('Key field stores a key without showing it back', await js(`call('settings:set', { apiKey: 'test-key-not-real' }).then(r => r.hasKey && !JSON.stringify(r).includes('test-key'))`));
    const stored = fs.readFileSync(path.join(app.getPath('userData'), 'settings.json'), 'utf8');
    check('Key is not written to disk in plain text', !stored.includes('test-key-not-real'));
    await js(`call('settings:set', { apiKey: '' })`);

    /* passcode lock */
    await js(`call('lock:set', { pin: 'selftest-pin' }).then(r => Object.assign(SET, r))`);
    check('Passcode is stored hashed, not in plain text', !fs.readFileSync(path.join(app.getPath('userData'), 'settings.json'), 'utf8').includes('selftest-pin') && await js(`SET.hasPin`));
    await js(`lockNow()`);
    check('Lock screen covers the app', await js(`U.locked && document.querySelector('.app').inert && document.querySelector('#lock').classList.contains('on')`));
    await js(`(() => { const f = document.querySelector('form[data-form=unlock]'); f.querySelector('[name=pin]').value = 'wrong'; f.requestSubmit(); })()`); await wait(900);
    check('A wrong passcode keeps it locked', await js(`U.locked`));
    await js(`(() => { const f = document.querySelector('form[data-form=unlock]'); f.querySelector('[name=pin]').value = 'selftest-pin'; f.requestSubmit(); })()`); await wait(300);
    check('The right passcode unlocks it', await js(`!U.locked && !document.querySelector('.app').inert`));
    await js(`call('lock:set', { pin: '', current: 'selftest-pin' }).then(r => Object.assign(SET, r))`);

    /* data file in a synced folder */
    const cloud = path.join(dir, 'OneDrive', 'Caseload');
    fs.mkdirSync(cloud, { recursive: true });
    await wait(400);
    const moved = await js(`call('data:move', { data: DB, folder: ${JSON.stringify(cloud)} }).then(r => (Object.assign(SET, r.settings), r.adopted === null))`);
    await js(`by('${mei}').tasks.push({ id: 'cloud-task', text: 'Saved to the synced folder', due: TODAY, done: false }); changed()`); await wait(600);
    const cloudFile = path.join(cloud, 'Caseload Desk data.json');
    check('Data file can be kept in a synced folder', moved && fs.existsSync(cloudFile) && /Saved to the synced folder/.test(fs.readFileSync(cloudFile, 'utf8')) && handlers.dataFile() === cloudFile);
    fs.renameSync(cloudFile, cloudFile + '.away');
    const blocked = await js(`call('store:load').then(r => r.problem && r.problem.code)`);
    const refused = await js(`call('store:save', { data: DB }).then(() => 'saved', e => e.code)`);
    check('A missing data file is reported and never overwritten', blocked === 'DATA_MISSING' && refused === 'DATA_BLOCKED' && !fs.existsSync(cloudFile), [blocked, refused]);
    fs.renameSync(cloudFile + '.away', cloudFile);
    await js(`call('store:load')`);
    await js(`call('data:local', { data: DB }).then(r => Object.assign(SET, r.settings))`);
    check('Data file can be moved back to this computer', await js(`!SET.dataDir`) && /Saved to the synced folder/.test(fs.readFileSync(handlers.dataFile(), 'utf8')));

    /* persistence */
    await wait(600);
    const saved = JSON.parse(fs.readFileSync(handlers.dataFile(), 'utf8'));
    check('Data is saved to disk', saved.clients.length === 9 && saved.clients.some(c => c.name === 'Mei Lin Zhou' && c.notes.length === 3 && c.goals.length === 1));

    /* safety nets */
    const many = await js(`Promise.all(Array.from({ length: 25 }, () => call('store:save', { data: DB }))).then(() => 'ok', e => e.code)`);
    let parsed = null; try { parsed = JSON.parse(fs.readFileSync(handlers.dataFile(), 'utf8')); } catch (e) { /* reported below */ }
    check('Many saves at once leave a readable file and no stray temporary files', many === 'ok' && parsed && parsed.clients.length === 9 && !fs.readdirSync(path.dirname(handlers.dataFile())).some(f => /\.tmp$/.test(f)), many);
    fs.writeFileSync(handlers.dataFile(), JSON.stringify({ ...saved, fromOtherComputer: true }));
    await js(`by('${mei}').tasks.push({ id: 'late-task', text: 'Typed after the file changed', due: TODAY, done: false }); changed()`); await wait(700);
    check('A data file changed by another computer is not overwritten', /fromOtherComputer/.test(fs.readFileSync(handlers.dataFile(), 'utf8')) && await js(`U.blocked && /data file has changed/i.test(document.querySelector('#modal').textContent)`));
    await js(`ACT.dataKeep()`); await wait(500);
    const kept = fs.readFileSync(handlers.dataFile(), 'utf8');
    check('Keeping this window\'s version saves it and resumes saving', !/fromOtherComputer/.test(kept) && /Typed after the file changed/.test(kept) && await js(`!U.blocked`));
    await js(`call('lock:set', { pin: 'selftest-pin' }).then(r => Object.assign(SET, r)).then(() => call('lock:now'))`);
    const gated = await js(`Promise.all([call('store:load').then(r => r.locked === true && r.data === null), call('data:export', { data: DB }).then(() => 'open', e => e.code), call('store:save', { data: DB }).then(() => 'open', e => e.code)])`);
    await js(`call('lock:check', { pin: 'selftest-pin' }).then(() => call('lock:set', { pin: '', current: 'selftest-pin' })).then(r => Object.assign(SET, r))`);
    check('While locked, the main process hands over no data and accepts no saves', gated[0] === true && gated[1] === 'LOCKED' && gated[2] === 'LOCKED' && await js(`call('store:load').then(r => !r.locked && r.data.clients.length === 9)`), gated);
    check('The page cannot widen its own file access', await js(`call('settings:set', { rootFolder: 'C:\\\\' }).then(() => 'set', e => e.code)`) === 'NOT_ALLOWED');
    await js(`ACT.newNote('${mei}'); document.querySelector('#nText').value = 'Half-written note'; closeAll()`);
    const stillOpen = await js(`document.querySelector('#drawer').classList.contains('on')`);
    await js(`closeAll()`);
    check('An unsaved case note needs a second close to discard', stillOpen && await js(`!document.querySelector('#drawer').classList.contains('on')`));
    await js(`(() => { const c = by('${mei}'); for (let i = 0; i < 100; i++) c.notes.push({ id: 'bulk' + i, date: addDays(TODAY, -i - 40), type: 'Email', mins: 6, text: 'Bulk note ' + i, bill: true, goals: [] }); U.tab = 'notes'; ACT.open(c.id); })()`);
    const page1 = await js(`document.querySelectorAll('.det .note').length`);
    await js(`ACT.moreNotes()`);
    const page2 = await js(`document.querySelectorAll('.det .note').length`);
    await js(`(() => { const c = by('${mei}'); c.notes = c.notes.filter(n => !n.id.startsWith('bulk')); c.tasks = c.tasks.filter(t => t.id !== 'late-task'); U.tab = 'summary'; changed(); })()`); await wait(500);
    check('Long note lists are shown a page at a time', page1 === 40 && page2 === 103 && await js(`by('${mei}').notes.length === 3`), [page1, page2]);

    /* money and records */
    check('A saved note keeps its price when the hourly rate changes later', await js(`(async () => { const c = by('${mei}'), n = c.notes.find(x => x.rate && x.bill !== false), before = amount(c, n), old = SET.rate; await setSet({ rate: 250 }); const same = amount(c, n) === before; await setSet({ rate: old }); return same && before > 0; })()`));
    check('Notes from an earlier plan do not draw on this plan\'s hours', await js(`(() => { const c = by('${mei}'), u = usedMin(c); c.notes.push({ id: 'old-plan', date: addDays(c.planStart, -10), type: 'Email', mins: 60, text: 'Earlier plan' }); fresh(); const ok = usedMin(c) === u; c.notes.pop(); fresh(); return ok; })()`));
    check('The billing file cannot be read as a formula', await js(`(() => { const c = by('${mei}'); c.notes.push({ id: 'csv', date: TODAY, type: 'Email', mins: 6, text: '=1+1 sent', bill: true }); const ok = billCsv(THIS).includes(",'=1+1 sent"); c.notes.pop(); fresh(); return ok; })()`));
    check('A closed dialog cannot be reached with the keyboard', await js(`(() => { forceClose(); const m = document.querySelector('#modal'), d = document.querySelector('#drawer'), shut = m.inert && d.inert; ACT.search(); const open = !m.inert; forceClose(); return shut && open && m.inert; })()`));
    check('Archiving and restoring leaves open tasks open', await js(`(() => { const c = by('${mei}'); c.tasks.push({ id: 'keep-open', text: 'Stays open', due: TODAY, done: false }); ACT.archive(c.id); const hidden = !openTasks().some(x => x.t.id === 'keep-open'); ACT.restore(c.id); const t = c.tasks.find(x => x.id === 'keep-open'), ok = hidden && !t.done; c.tasks = c.tasks.filter(x => x.id !== 'keep-open'); changed(); return ok; })()`));
    await wait(500);

    /* Claude model, effort and usage */
    check('Model and effort can be chosen and are kept', await js(`setSet({ aiModel: 'claude-sonnet-5-5', aiEffort: 'high' }).then(() => SET.aiModel === 'claude-sonnet-5-5' && SET.aiEffort === 'high')`)
      && await js(`call('settings:set', { aiModel: 'gpt-x' }).then(() => 'set', e => e.code)`) === 'BAD_MODEL' && /"aiEffort":\s*"high"/.test(fs.readFileSync(path.join(app.getPath('userData'), 'settings.json'), 'utf8')));
    await js(`setSet({ aiModel: 'claude-opus-5-5', aiEffort: 'auto' })`);
    await js(`call('usage:clear')`);
    const now = Date.now(), day = 864e5;
    await handlers.recordUsage({ task: 'note', mode: 'key', model: 'claude-opus-5-5', effort: 'low', in: 1e6, out: 1e6, cr: 0, cw: 0 });
    for (let i = 0; i < 24; i++) await handlers.recordUsage({ task: ['note', 'email', 'report', 'statement'][i % 4], mode: 'key', model: i % 3 ? 'claude-sonnet-5-5' : 'claude-opus-5-5', effort: 'medium', in: 1800 + i * 90, out: 450 + i * 40, cr: 600, cw: 0 });
    await handlers.recordUsage({ task: 'docdate', mode: 'key', model: 'claude-someday-9', effort: 'medium', in: 100, out: 10, cr: 0, cw: 0 });
    const log = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'usage.json'), 'utf8'));
    check('Usage is recorded with a list-price estimate, and never with the text', log.calls.length === 26 && log.calls[0].usd === 24 && log.calls[25].usd === null && !/prompt|system|text/.test(Object.keys(log.calls[0]).join(',')), log.calls[0]);
    log.calls.slice(1, 25).forEach((c, i) => { c.t = new Date(now - (i % 12) * 2.5 * day).toISOString(); });       // spread over the last month
    fs.writeFileSync(path.join(app.getPath('userData'), 'usage.json'), JSON.stringify(log));
    await js(`call('usage:clear')`).catch(() => {});
    fs.writeFileSync(path.join(app.getPath('userData'), 'usage.json'), JSON.stringify(log));
    await handlers.reloadUsage();
    await js(`go('settings')`); await wait(200);
    await js(`ACT.openUsage()`); await wait(400);
    const page = await js(`({ route: U.route, tab: U.setTab, sub: document.querySelectorAll('.subnav button').length, bars: document.querySelectorAll('.ubar').length, tasks: [...document.querySelectorAll('.grid2 .card:first-child td:first-child')].map(td => td.textContent), models: [...document.querySelectorAll('.grid2 .card:last-child td:first-child')].map(td => td.textContent), settingsLit: !!document.querySelector('#navFoot [data-id=settings][aria-current=page]') })`);
    check('The Claude tab shows usage by day, task and model', page.route === 'settings' && page.tab === 'claude' && page.sub === 2 && page.bars === 30 && page.tasks.includes('Tidy case notes') && page.tasks.includes('Read statements') && page.models.includes('Sonnet 5.5') && page.models.includes('Opus 5.5') && page.settingsLit, page);
    await js(`document.querySelector('#usageRange').value = '7'; document.querySelector('#usageRange').dispatchEvent(new Event('input', { bubbles: true }))`); await wait(200);
    check('The period can be changed', await js(`document.querySelectorAll('.ubar').length === 7`));
    await js(`document.querySelector('#usageRange').value = '30'; document.querySelector('#usageRange').dispatchEvent(new Event('input', { bubbles: true }))`);

    /* General preferences */
    await js(`U.setTab = 'general'; go('settings')`); await wait(200);
    await js(`ACT.pref('theme', 'dark')`); await js(`ACT.pref('textSize', 'large')`); await js(`ACT.pref('reportMonths', '3')`); await wait(300);
    const pr = await js(`({ theme: document.documentElement.dataset.theme, prep: PREP, opts: document.querySelectorAll('.opt').length, kept: SET.prefs.reportMonths })`);
    check('Theme, text size and report timing can be changed', pr.theme === 'dark' && pr.prep === 91 && pr.kept === 3 && pr.opts >= 10 && Math.abs(win.webContents.getZoomFactor() - 1.1) < 0.01
      && await js(`call('settings:set', { prefs: { theme: 'pink' } }).then(() => 'set', e => e.code)`) === 'BAD_PREF', pr);
    await js(`setSet({ prefs: { theme: 'system', textSize: 'normal', reportMonths: 6, confirmEnd: true } })`); await wait(200);
    check('Report timing is back to six months and the text size to normal', await js(`PREP === 183 && !document.documentElement.dataset.theme`) && win.webContents.getZoomFactor() === 1);
    await js(`setSet({ prefs: { confirmEnd: false } })`);

    /* screenshots */
    win.setSize(1440, 940); win.showInactive(); await wait(400);
    await win.webContents.insertCSS("*,*::before,*::after{animation:none!important;transition:none!important}");   // still pictures: nothing caught half-way through a fade
    await js(`go('clients'); ACT.open(DB.clients.find(c => c.name === 'Mei Lin Zhou').id)`); await wait(500); const size = await shot('shot-participant.png');
    await js(`ACT.tab('files')`); await wait(700); await shot('shot-files.png');
    await js(`ACT.tab('funding')`); await wait(400); await shot('shot-funding.png');
    await js(`ACT.tab('summary')`); await wait(400); await shot('shot-summary.png');
    await js(`go('tasks')`); await wait(400); await shot('shot-tasks.png');
    await js(`ACT.tasksView('cal')`); await wait(400); await shot('shot-calendar.png'); await js(`ACT.tasksView('list')`);
    await js(`go('overview')`); await wait(500); await shot('shot-overview.png');
    await js(`U.setTab = 'general'; go('settings')`); await wait(300); await shot('shot-settings.png');
    await js(`ACT.openUsage()`); await wait(400); await shot('shot-usage.png');
    await js(`ACT.prefToggle('pip').then(() => go('overview'))`); await wait(700); await shot('shot-pip.png');
    await js(`ACT.pick()`); await wait(700); await shot('shot-pip-pick.png');
    await js(`(() => { const img = document.querySelector('#pip img'), r = img.getBoundingClientRect(), pe = (t, x, y) => img.dispatchEvent(new PointerEvent(t, { pointerId: 9, button: 0, clientX: x, clientY: y, bubbles: true }));
      window.__pe = pe; pe('pointerdown', r.left + 40, r.top + 30); pe('pointermove', 700, 420); })()`); await wait(900); await shot('shot-pip-drag.png');
    await js(`__pe('pointerup', 700, 420)`); await wait(700); await shot('shot-pip-land.png'); await wait(2600); await shot('shot-pip-floor.png'); await js(`ACT.cancelPick(); ACT.prefToggle('pip')`); await wait(300);
    const spot = await js(`(() => { const r = document.querySelector('#nav [data-id=tasks]').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
    win.webContents.sendInputEvent({ type: 'mouseMove', x: spot.x + 300, y: spot.y }); await wait(100);
    win.webContents.sendInputEvent({ type: 'mouseMove', x: spot.x, y: spot.y }); await wait(100);
    win.webContents.sendInputEvent({ type: 'mouseMove', x: spot.x + 1, y: spot.y }); await wait(900);
    const tip = await js(`(() => { const st = getComputedStyle(document.querySelector('#nav [data-id=tasks]'), '::after'); return { text: st.content, opacity: st.opacity }; })()`);
    check('Hovering a sidebar icon shows its name', /Tasks/.test(tip.text) && tip.opacity === '1', tip);
    await shot('shot-tip.png');
    win.webContents.sendInputEvent({ type: 'mouseMove', x: 700, y: 400 });
    /* a picture of every screen, using the sample participants */
    const dw = await js(`DB.clients.find(c => c.name === 'Dawit Tesfaye').id`);
    await js(`go('reports')`); await wait(300); await shot('shot-reports.png');
    await js(`go('funding')`); await wait(300); await shot('shot-funding-all.png');
    await js(`go('notes')`); await wait(300); await shot('shot-notes.png');
    await js(`U.tab = 'summary'; ACT.open('${dw}')`); await wait(300); await shot('shot-client-summary.png');
    await js(`ACT.tab('notes')`); await wait(300); await shot('shot-client-notes.png');
    await js(`ACT.tab('goals')`); await wait(300); await shot('shot-client-goals.png');
    await js(`ACT.tab('funding')`); await wait(300); await shot('shot-client-funding.png');
    await js(`ACT.tab('summary'); ACT.newNote('${dw}'); document.querySelector('#nText').value = 'Phone call with Dawit (20 min).\\n\\nDiscussed:\\n- Dawit is happy with the new roster.\\n\\nNext steps:\\n- Email Harbour Allied Health for the updated report.'; document.querySelector('#nMins').value = 20; updCost(); document.querySelector('[data-act=noteGoal]').click()`); await wait(500); await shot('shot-case-note.png');
    await js(`forceClose(); ACT.draft('${dw}')`); await wait(400); await shot('shot-report-draft.png');
    await js(`forceClose(); (() => { const c = by('${dw}'); const s = c.supports.find(x => docState(c, x) !== 'ok'); ACT.request(c.id, s.id); })()`); await wait(400); await shot('shot-request-email.png');
    await js(`forceClose(); ACT.billing()`); await wait(400); await shot('shot-billing.png');
    await js(`forceClose(); ACT.search(); document.querySelector('#gq').value = 'kindred'; drawSearch()`); await wait(400); await shot('shot-search.png');
    await js(`forceClose(); go('overview')`); await wait(300);

    check('Screenshots captured', size.width > 800, size);

    /* speech */
    const wav = process.env.CASELOAD_TEST_WAV;
    if (wav && fs.existsSync(wav)) {
      const buf = fs.readFileSync(wav), at = buf.indexOf(Buffer.from('data'));
      const pcm = new Int16Array(buf.buffer.slice(buf.byteOffset + at + 8, buf.byteOffset + buf.length - ((buf.length - at - 8) % 2)));
      const audio = Float32Array.from(pcm, v => v / 32768);
      const text = await handlers.transcribe(audio.buffer);
      check('Speech is turned into text inside the app', /occupational therapy/i.test(text), text);
    }
  } catch (e) { out.errors.push('selftest crashed: ' + (e && e.stack || e)); }
  out.passed = out.checks.filter(c => c.pass).length; out.failed = out.checks.filter(c => !c.pass).length;
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(out, null, 1));
  handlers.stopTracker();
  app.exit(out.failed || out.errors.length ? 1 : 0);
};
