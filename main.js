// Caseload Desk: main process. Owns everything that touches the disk, the network or the OS.
const { app, BrowserWindow, ipcMain, dialog, shell, safeStorage, Notification, session, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const { spawn, execFile } = require('child_process');
const crypto = require('crypto');
const ai = () => require('./lib/ai');     // loaded on first use: the SDK is not needed to open the window

const T0 = Date.now();
// The test and timing runs only ever work on a throwaway folder: without CASELOAD_TEST_DIR the flags do nothing.
const BENCH = process.argv.includes('--bench') && !!process.env.CASELOAD_TEST_DIR;
const SELFTEST = (process.argv.includes('--selftest') && !!process.env.CASELOAD_TEST_DIR) || BENCH;
if (SELFTEST) app.setPath('userData', path.join(process.env.CASELOAD_TEST_DIR, 'userData'));

const localData = () => path.join(app.getPath('userData'), 'data.json');
const DATA_NAME = 'Caseload Desk data.json';
const dataFile = () => settings.dataDir ? path.join(settings.dataDir, DATA_NAME) : localData();
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let win = null;
let settings = { rootFolder: '', rate: 100.14, apiKeyEnc: '', speech: false, trackActivity: true, aiMode: 'key', aiModel: 'claude-opus-5-5', aiEffort: 'auto', dataDir: '', round6: true, lockMins: 5, pinHash: '', pinSalt: '' };
let dataOk = true;              // false when the data file could not be read: saving is refused so nothing is overwritten
let sessionKey = '';            // key kept in memory when the OS cannot encrypt it
const granted = new Set();      // files and folders the user picked in a dialog

/* ---------- settings and data ---------- */
async function readJson(file, fallback) {
  try { return JSON.parse(await fsp.readFile(file, 'utf8')); } catch (e) { return fallback; }
}
/* Writes are whole-file and atomic: the text goes to a temporary file, is flushed to disk, then replaces the real file.
   Writes to the same file run one after another, so an older save can never land on top of a newer one. */
const writeQueue = new Map();
const pause = ms => new Promise(r => setTimeout(r, ms));
function writeJson(file, value) {
  const text = JSON.stringify(value);                       // taken now, so later changes to the object are not mixed in
  const run = async () => {
    const tmp = `${file}.${process.pid}.tmp`;
    await fsp.mkdir(path.dirname(file), { recursive: true });
    const fh = await fsp.open(tmp, 'w');
    try { await fh.writeFile(text, 'utf8'); await fh.sync(); } finally { await fh.close(); }
    for (let i = 0; ; i++) {
      try { await fsp.rename(tmp, file); return; }
      catch (e) {                                           // a sync client or virus scanner can hold the file for a moment
        if (i >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { await fsp.unlink(tmp).catch(() => {}); throw e; }
        await pause(150 * (i + 1));
      }
    }
  };
  const p = (writeQueue.get(file) || Promise.resolve()).catch(() => {}).then(run);
  writeQueue.set(file, p);
  p.finally(() => { if (writeQueue.get(file) === p) writeQueue.delete(file); }).catch(() => {});
  return p;
}
/* The data file as this app last saw it. If it differs on disk, something else (another computer, through the sync folder) changed it. */
let seen = null;
const stampOf = async f => { try { const st = await fsp.stat(f); return `${st.mtimeMs}:${st.size}`; } catch (e) { return ''; } };
const saveSettings = async () => { await writeJson(settingsFile(), settings); await writeJson(settingsFile() + '.bak', settings).catch(() => {}); };
let settingsLost = false;
/* Preferences the person can change in Settings > General. Each one only takes the values listed. */
const PREFS = {
  theme: ['system', 'light', 'dark'], textSize: ['small', 'normal', 'large', 'larger'], motion: ['system', 'less'],
  startPage: ['auto', 'overview', 'clients', 'tasks', 'reports', 'funding', 'notes'], notify: [true, false], confirmEnd: [true, false], pip: [true, false],
  reportMonths: [3, 4, 5, 6, 7, 8, 9], docMonths: [6, 12, 18, 24], overPts: [5, 10, 15, 20, 25], underPts: [10, 15, 20, 25, 30]
};
const PREF_DEFAULT = { theme: 'system', textSize: 'normal', motion: 'system', startPage: 'auto', notify: true, confirmEnd: false, pip: false, reportMonths: 6, docMonths: 12, overPts: 10, underPts: 20 };
const ZOOM = { small: 0.9, normal: 1, large: 1.1, larger: 1.25 };
const applyZoom = () => { if (win && !win.isDestroyed()) win.webContents.setZoomFactor(ZOOM[settings.prefs.textSize] || 1); };
async function readSettings() {
  for (const f of [settingsFile(), settingsFile() + '.bak']) {
    try { const v = JSON.parse(await fsp.readFile(f, 'utf8')); if (v && typeof v === 'object') return v; } catch (e) { /* try the spare copy */ }
  }
  if (fs.existsSync(settingsFile())) { settingsLost = true; await fsp.rename(settingsFile(), path.join(app.getPath('userData'), `settings-unreadable-${Date.now()}.json`)).catch(() => {}); }
  return {};
}
async function saveData(data) { await writeJson(dataFile(), data); seen = { file: dataFile(), stamp: await stampOf(dataFile()) }; }
function apiKey() {
  if (sessionKey) return sessionKey;
  if (!settings.apiKeyEnc) return process.env.ANTHROPIC_API_KEY || '';
  try { return safeStorage.decryptString(Buffer.from(settings.apiKeyEnc, 'base64')); } catch (e) { return ''; }
}
const publicSettings = () => ({
  rootFolder: settings.rootFolder, rate: settings.rate, speech: settings.speech, trackActivity: settings.trackActivity,
  hasKey: settings.aiMode === 'cli' || !!apiKey(), keySaved: !!apiKey(), aiMode: settings.aiMode === 'cli' ? 'cli' : 'key', platform: process.platform, dataFile: dataFile(), asr: asrState(),
  aiModel: settings.aiModel, aiEffort: settings.aiEffort, prefs: settings.prefs,
  dataDir: settings.dataDir, round6: settings.round6 !== false, lockMins: Number(settings.lockMins) || 0, hasPin: !!settings.pinHash
});
async function loadData() {
  const f = dataFile();
  if (!fs.existsSync(f)) {
    if (settings.dataDir) throw coded('DATA_MISSING', `The data file was not found in ${settings.dataDir}. The folder may not have finished syncing yet.`);
    return { v: 1, clients: [] };
  }
  try { const stamp = await stampOf(f), d = JSON.parse(await fsp.readFile(f, 'utf8')); if (!d || !Array.isArray(d.clients)) throw new Error('shape'); seen = { file: f, stamp }; return d; }
  catch (e) { throw coded('DATA_UNREADABLE', 'The data file could not be read. It may still be syncing, or it may be damaged. Daily copies are kept in the backups folder.'); }
}
const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32);
let unlocked = false, pinFails = 0, pinGate = Promise.resolve();
const isLocked = () => !!settings.pinHash && !unlocked;
const OPEN_WHEN_LOCKED = new Set(['store:load', 'lock:check', 'lock:now', 'activity:stop', 'asr:transcribe']);
function checkPin(pin) {
  if (!settings.pinHash) return true;
  const a = hashPin(pin, settings.pinSalt), b = Buffer.from(settings.pinHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ---------- files the app writes: Word, PDF, CSV ---------- */
const xml = t => String(t).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ' ').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
async function makeDocx(text) {
  const JSZip = require('jszip'), zip = new JSZip();
  const run = (t, pr) => `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>${pr}</w:rPr><w:t xml:space="preserve">${xml(t)}</w:t></w:r>`;
  const lines = String(text).replace(/\r/g, '').split('\n');
  let first = true;
  const body = lines.map(line => {
    const t = line.trim();
    if (!t) return '';
    if (first) { first = false; return `<w:p><w:pPr><w:spacing w:after="240"/></w:pPr>${run(t, '<w:b/><w:sz w:val="36"/>')}</w:p>`; }
    if (/^\d+\.\s+[A-Z][A-Z ,&'-]+$/.test(t)) return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="120"/></w:pPr>${run(t, '<w:b/><w:sz w:val="26"/>')}</w:p>`;
    if (/^[-•]\s+/.test(t)) return `<w:p><w:pPr><w:spacing w:after="60"/><w:ind w:left="360" w:hanging="240"/></w:pPr>${run('•\u00a0\u00a0' + t.replace(/^[-•]\s+/, ''), '<w:sz w:val="22"/>')}</w:p>`;
    const m = /^([A-Z][A-Za-z ()]{2,40}):\s+(.*)$/.exec(t);
    if (m) return `<w:p><w:pPr><w:spacing w:after="60"/></w:pPr>${run(m[1] + ': ', '<w:b/><w:sz w:val="22"/>')}${run(m[2], '<w:sz w:val="22"/>')}</w:p>`;
    return `<w:p><w:pPr><w:spacing w:after="120"/></w:pPr>${run(t, '<w:sz w:val="22"/>')}</w:p>`;
  }).join('');
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1304" w:bottom="1440" w:left="1304" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type: 'nodebuffer' });
}
async function makePdf(html) {
  const tmp = path.join(app.getPath('userData'), `print-${Date.now()}.html`);
  await fsp.writeFile(tmp, html, 'utf8');
  const ses = session.fromPartition('print'), own = require('url').pathToFileURL(tmp).href;
  ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: d.url !== own }));          // the record is printed from its own text only: nothing is fetched
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true, session: ses } });
  w.webContents.on('will-navigate', e => e.preventDefault());
  let timer;
  try {
    return await Promise.race([
      w.loadFile(tmp).then(() => w.webContents.printToPDF({ pageSize: 'A4', printBackground: true })),
      new Promise((_, no) => { timer = setTimeout(() => no(coded('PDF_TIMEOUT', 'The PDF took too long to build. Try again.')), 30000); })
    ]);
  } finally { clearTimeout(timer); w.destroy(); fsp.unlink(tmp).catch(() => {}); }
}
/* One copy of the data file per day, taken before the first save of that day, kept for 30 days. */
let backedUp = '';
async function backupDaily() {
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (backedUp === day) return;
  try {
    const dir = path.join(app.getPath('userData'), 'backups');
    await fsp.mkdir(dir, { recursive: true });
    const name = path.join(dir, `data-${day}.json`);
    if (!fs.existsSync(name) && fs.existsSync(dataFile())) { JSON.parse(await fsp.readFile(dataFile(), 'utf8')); await fsp.copyFile(dataFile(), name); }   // a file that cannot be read is not worth a slot
    backedUp = day;
    const old = (await fsp.readdir(dir)).filter(f => /^data-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().slice(0, -30);
    for (const f of old) await fsp.unlink(path.join(dir, f));
    for (const f of await fsp.readdir(app.getPath('userData'))) if (/^print-\d+\.html$/.test(f)) await fsp.unlink(path.join(app.getPath('userData'), f)).catch(() => {});   // left behind if a PDF export was interrupted
  } catch (e) { /* a failed backup must not stop the app */ }
}

/* ---------- file access, limited to the root folder and what the user picked ---------- */
const norm = p => path.resolve(String(p || ''));
function inside(child, parent) {
  if (!parent) return false;
  const rel = path.relative(norm(parent), norm(child));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}
function allowed(p) {
  if (inside(p, settings.rootFolder)) return true;
  for (const g of granted) if (inside(p, g)) return true;
  return false;
}
/* What the user picked in a dialog stays allowed after a restart, so a file linked to a record still opens. */
async function grant(p) {
  const n = norm(p); if (granted.has(n)) return;
  granted.add(n); settings.granted = [...granted].slice(-3000);
  await saveSettings();
}
const SAFE_TO_OPEN = new Set(['doc', 'docx', 'pdf', 'txt', 'md', 'csv', 'rtf', 'odt', 'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'tif', 'tiff', 'heic', 'webp', 'msg', 'eml']);
function mustAllow(p) { if (!allowed(p)) throw coded('NOT_ALLOWED', 'That file is outside the folders you chose.'); return norm(p); }
function coded(code, message) { const e = new Error(message || code); e.code = code; return e; }

async function listFiles(root) {
  const out = [];
  async function walk(dir, depth) {
    if (depth > 4 || out.length >= 600) return;
    let entries = [];
    try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const ent of entries) {
      if (out.length >= 600) return;
      if (ent.name.startsWith('.') || ent.name.startsWith('~$')) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) await walk(full, depth + 1);
      else if (ent.isFile()) {
        try {
          const st = await fsp.stat(full);
          out.push({ name: ent.name, path: full, rel: path.relative(root, full), size: st.size, mtime: st.mtime.toISOString(), ext: path.extname(ent.name).slice(1).toLowerCase() });
        } catch (e) { /* file vanished or is a cloud placeholder we cannot stat */ }
      }
    }
  }
  await walk(root, 0);
  return out.sort((a, b) => b.mtime.localeCompare(a.mtime));
}
async function docText(file) {
  const ext = path.extname(file).toLowerCase();
  if ((await fsp.stat(file)).size > 40 * 1024 * 1024) throw coded('TOO_BIG', 'That file is too large to read (over 40 MB).');
  if (ext === '.docx') return (await require('mammoth').extractRawText({ path: file })).value;
  if (ext === '.pdf') return (await require('pdf-parse/lib/pdf-parse.js')(await fsp.readFile(file))).text;
  if (['.txt', '.md', '.csv'].includes(ext)) return fsp.readFile(file, 'utf8');
  throw coded('UNSUPPORTED', 'Only Word (.docx), PDF and text files can be read.');
}
async function uniqueDest(dir, name) {
  const ext = path.extname(name), base = path.basename(name, ext);
  let dest = path.join(dir, name), i = 2;
  while (fs.existsSync(dest)) dest = path.join(dir, `${base} (${i++})${ext}`);
  return dest;
}

/* ---------- screen activity: the title of the window in front, sampled every few seconds ---------- */
let tracker = null;
const PS_SCRIPT = `
[Console]::OutputEncoding=[Text.Encoding]::UTF8
Add-Type @"
using System;using System.Runtime.InteropServices;using System.Text;
public class FW{
[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
[DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);}
"@
$last=''
while($true){
  $h=[FW]::GetForegroundWindow();$sb=New-Object Text.StringBuilder 512;[void][FW]::GetWindowText($h,$sb,512)
  $p=0;[void][FW]::GetWindowThreadProcessId($h,[ref]$p)
  $n=(Get-Process -Id $p -ErrorAction SilentlyContinue).ProcessName
  $l="$n\`t$($sb.ToString())"
  if($l -ne $last){$last=$l;[Console]::Out.WriteLine($l)}
  if(-not (Get-Process -Id $args[0] -ErrorAction SilentlyContinue)){exit}
  Start-Sleep -Seconds 3
}`;
const OSA = ['-e', 'tell application "System Events"', '-e', 'set p to first application process whose frontmost is true', '-e', 'set n to name of p',
  '-e', 'try', '-e', 'set t to name of front window of p', '-e', 'on error', '-e', 'set t to ""', '-e', 'end try', '-e', 'end tell', '-e', 'return n & tab & t'];
function emitActivity(line) {
  const [proc, ...rest] = String(line).trim().split('\t');
  const title = rest.join(' ').trim();
  if (!proc || /^(electron|caseload desk)$/i.test(proc)) return;
  if (win && !win.isDestroyed()) win.webContents.send('activity:line', { app: proc, title });
}
let trackerRun = 0;
async function startTracker() {
  stopTracker();
  const run = ++trackerRun;
  if (process.platform === 'win32') {
    const file = path.join(app.getPath('userData'), 'front-window.ps1');
    await fsp.writeFile(file, PS_SCRIPT, 'utf8');
    if (run !== trackerRun) return true;                     // stopped, or started again, while the script was being written
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file, String(process.pid)], { windowsHide: true });
    let buf = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', d => { buf += d; const lines = buf.split(/\r?\n/); buf = lines.pop(); lines.forEach(emitActivity); });
    child.on('error', () => {});
    tracker = { stop: () => { try { child.kill(); } catch (e) {} } };
    return true;
  }
  if (process.platform === 'darwin') {
    let last = '', asking = false;
    const timer = setInterval(() => {
      if (asking) return;
      asking = true;
      execFile('osascript', OSA, { timeout: 3500 }, (err, out) => { asking = false; if (!err && out && out !== last) { last = out; emitActivity(out); } });
    }, 4000);
    tracker = { stop: () => clearInterval(timer) };
    return true;
  }
  return false;
}
function stopTracker() { trackerRun++; if (tracker) { tracker.stop(); tracker = null; } }

/* ---------- voice to text: Whisper running on this computer ---------- */
let asr = null, asrLoading = null, asrError = '';
const modelDir = () => path.join(app.getPath('userData'), 'models');
const asrState = () => asr ? 'ready' : asrLoading ? 'loading' : (fs.existsSync(path.join(modelDir(), 'Xenova')) ? 'downloaded' : 'none');
function loadAsr() {
  if (asr) return Promise.resolve(true);
  if (!asrLoading) {
    asrError = '';
    asrLoading = (async () => {
      const t = await import('@huggingface/transformers');
      t.env.cacheDir = modelDir();
      asr = await t.pipeline('automatic-speech-recognition', 'Xenova/whisper-base.en', { dtype: 'q8' });
      return true;
    })().catch(e => { asrError = String(e && e.message || e); asrLoading = null; throw coded('ASR_FAILED', asrError); })
      .finally(() => { if (asr) asrLoading = null; });
  }
  return asrLoading;
}
async function transcribe(buffer) {
  await loadAsr();
  const audio = new Float32Array(buffer);
  const out = await asr(audio, { chunk_length_s: 30, stride_length_s: 5 });
  const text = String((out && out.text) || '').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  return /^(you|thank you\.?|thanks for watching\.?|\.)?$/i.test(text) ? '' : text;
}

/* ---------- Claude usage: counts only, never the text that was sent ---------- */
/* List prices in US dollars per million tokens, as published for the Claude API. Cache writes are taken at 1.25 × input. */
const PRICES = {
  'claude-opus-5-5': { in: 4, out: 20, cr: 0.2 }, 'claude-sonnet-5-5': { in: 2, out: 10, cr: 0.1 }, 'claude-haiku-5-5': { in: 0.1, out: 0.5, cr: 0.01 },
  'claude-fable-5-2': { in: 8, out: 40, cr: 0.2 },
  // models a declined request can be passed on to
  'claude-opus-5': { in: 5, out: 25, cr: 0.5 }, 'claude-opus-4-8': { in: 5, out: 25, cr: 0.5 }, 'claude-sonnet-5': { in: 2, out: 10, cr: 0.2 }, 'claude-fable-5-1': { in: 10, out: 50, cr: 1 }
};
function priceOf(u) {
  const p = PRICES[String(u.model).replace(/-\d{8}$/, '')];
  if (!p) return null;
  const big = u.model === 'claude-haiku-5-5' && u.in + u.cr + u.cw > 100000 ? 5 : 1;      // Haiku 5.5 costs five times as much on prompts over 100K tokens
  return ((u.in + u.cw * 1.25) * p.in * big + u.cr * p.cr * big + u.out * p.out * big) / 1e6;
}
const usageFile = () => path.join(app.getPath('userData'), 'usage.json');
let usage = null;
const usageLog = async () => usage || (usage = await readJson(usageFile(), { v: 1, calls: [] }));
async function recordUsage(u) {
  try {
    const log = await usageLog();
    const usd = u.mode === 'cli' && typeof u.usd === 'number' ? u.usd : priceOf(u);       // Claude Code works out its own figure; it is used as given
    log.calls.push({ t: new Date().toISOString(), task: u.task, mode: u.mode, model: u.model, effort: u.effort, in: u.in, out: u.out, cr: u.cr, cw: u.cw, usd: usd == null ? null : Math.round(usd * 1e6) / 1e6 });
    if (log.calls.length > 20000) log.calls.splice(0, log.calls.length - 20000);
    await writeJson(usageFile(), log);
  } catch (e) { /* a lost usage line must never stop the answer reaching the user */ }
}

/* ---------- IPC ---------- */
function handle(channel, fn) {
  ipcMain.handle(channel, async (_e, arg) => {
    try { if (isLocked() && !OPEN_WHEN_LOCKED.has(channel)) throw coded('LOCKED', 'Unlock the app first.'); return { ok: true, value: await fn(arg || {}) }; }
    catch (e) { return { ok: false, code: e.code || 'ERROR', message: e.message || String(e) }; }
  });
}
function registerIpc() {
  handle('store:load', async () => {
    if (isLocked()) return { data: null, settings: publicSettings(), locked: true };      // nothing leaves this process before the passcode
    try { const data = await loadData(); dataOk = true; return { data, settings: publicSettings() }; }
    catch (e) { dataOk = false; return { data: null, settings: publicSettings(), problem: { code: e.code || 'ERROR', message: e.message } }; }
  });
  /* One save at a time from the check to the end of the write, so a save never compares against a stamp the previous save has not recorded yet. */
  let saveGate = Promise.resolve();
  handle('store:save', ({ data, force }) => { const run = saveGate.then(() => saveNow({ data, force })); saveGate = run.catch(() => {}); return run; });
  const saveNow = async ({ data, force }) => {
    if (!dataOk) throw coded('DATA_BLOCKED', 'Nothing was saved, because the data file could not be read when the app opened.');
    if (!data || !Array.isArray(data.clients)) throw coded('BAD_DATA', 'Nothing was saved, because the data was not in the expected form.');
    if (settings.dataDir && !fs.existsSync(settings.dataDir)) throw coded('DATA_MISSING', 'The data folder cannot be reached right now.');
    await (writeQueue.get(dataFile()) || Promise.resolve()).catch(() => {});       // let a save that is already under way finish before comparing
    if (!force && seen && seen.file === dataFile() && seen.stamp && (await stampOf(dataFile())) !== seen.stamp)
      throw coded('DATA_CHANGED', 'The data file was changed by something other than this window, most likely another computer through your synced folder.');
    await backupDaily();
    await saveData(data); return true;
  };
  /* keep the data file in a folder the user picks (for example inside OneDrive), or bring it back to this computer */
  handle('data:move', async ({ data, folder }) => {
    let dir = SELFTEST ? folder : '';
    if (!dir) {
      const r = await dialog.showOpenDialog(win, { title: 'Choose where to keep the data file', defaultPath: settings.rootFolder || undefined, properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled || !r.filePaths[0]) return null;
      dir = r.filePaths[0];
    }
    const target = path.join(dir, DATA_NAME);
    let adopted = null;
    if (fs.existsSync(target)) {
      try { adopted = JSON.parse(await fsp.readFile(target, 'utf8')); if (!Array.isArray(adopted.clients)) throw new Error('shape'); }
      catch (e) { throw coded('DATA_UNREADABLE', 'There is already a data file in that folder, but it could not be read. Choose another folder.'); }
    } else if (dataOk && data && Array.isArray(data.clients)) await writeJson(target, data);
    else throw coded('DATA_MISSING', 'No data file was found in that folder.');
    settings.dataDir = dir; dataOk = true; seen = { file: target, stamp: await stampOf(target) };
    await saveSettings();
    return { settings: publicSettings(), adopted };
  });
  handle('data:local', async ({ data }) => {
    if (dataOk && data && Array.isArray(data.clients)) {
      if (fs.existsSync(localData())) await fsp.copyFile(localData(), path.join(app.getPath('userData'), `data-before-${Date.now()}.json`));
      const spare = (await fsp.readdir(app.getPath('userData'))).filter(f => /^data-before-\d+\.json$/.test(f)).sort().slice(0, -5);
      for (const f of spare) await fsp.unlink(path.join(app.getPath('userData'), f)).catch(() => {});
      await writeJson(localData(), data);
    }
    settings.dataDir = '';
    await saveSettings();
    try { const d = await loadData(); dataOk = true; return { settings: publicSettings(), data: d }; }
    catch (e) { dataOk = false; throw e; }
  });
  handle('lock:set', async ({ pin, current }) => {
    if (settings.pinHash && !checkPin(current || '')) { await pause(Math.min(600 * 2 ** pinFails++, 30000)); throw coded('BAD_PIN', 'That is not the current passcode.'); }
    const p = String(pin || '');
    if (!p) { settings.pinHash = ''; settings.pinSalt = ''; }
    else {
      if (p.length < 4) throw coded('SHORT_PIN', 'Use at least 4 characters.');
      settings.pinSalt = crypto.randomBytes(16).toString('hex');
      settings.pinHash = hashPin(p, settings.pinSalt).toString('hex');
    }
    unlocked = true;
    await saveSettings();
    return publicSettings();
  });
  /* one guess at a time, and each wrong one makes the next wait longer */
  handle('lock:check', ({ pin }) => pinGate = pinGate.catch(() => {}).then(async () => {
    const ok = checkPin(pin || '');
    if (ok) { pinFails = 0; unlocked = true; } else await pause(Math.min(600 * 2 ** pinFails++, 30000));
    return ok;
  }));
  handle('lock:now', async () => { unlocked = false; return true; });
  handle('file:save', async ({ name, kind, text, folder }) => {
    if (!['text', 'csv', 'docx', 'pdf'].includes(kind)) throw coded('BAD_KIND', 'Unknown file type.');
    const clean = String(name).replace(/[\\/:*?"<>|]/g, '-').replace(/\.[^.]*$/, '') + '.' + (kind === 'text' ? 'txt' : kind);
    let dest;
    if (folder) dest = await uniqueDest(mustAllow(folder), clean);
    else {
      const r = await dialog.showSaveDialog(win, { title: 'Save', defaultPath: clean });
      if (r.canceled || !r.filePath) return null;
      dest = r.filePath;
    }
    const buf = kind === 'docx' ? await makeDocx(text) : kind === 'pdf' ? await makePdf(text) : Buffer.from((kind === 'csv' ? '\ufeff' : '') + text, 'utf8');
    await fsp.writeFile(dest, buf);
    await grant(dest);
    return dest;
  });
  handle('mail:open', async ({ to, subject, body }) => {
    const list = String(to || '').split(/[;,]/).map(x => x.trim()).filter(Boolean);
    if (list.some(a => !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(a))) throw coded('BAD_EMAIL', 'Check the email address.');
    const url = 'mailto:' + list.map(a => encodeURIComponent(a).replace(/%40/g, '@')).join(',') + '?subject=' + encodeURIComponent(subject || '') + '&body=' + encodeURIComponent(String(body || '').replace(/\r?\n/g, '\r\n'));
    if (url.length > 1900) throw coded('TOO_LONG', 'This email is too long to hand to your email app. Use Copy and paste it in instead.');
    await shell.openExternal(url);
    return true;
  });
  handle('settings:set', async patch => {
    if (typeof patch.apiKey === 'string') {
      const k = patch.apiKey.trim();
      sessionKey = '';
      if (!k) settings.apiKeyEnc = '';
      else if (safeStorage.isEncryptionAvailable()) settings.apiKeyEnc = safeStorage.encryptString(k).toString('base64');
      else { settings.apiKeyEnc = ''; sessionKey = k; }
    }
    if ('aiMode' in patch) settings.aiMode = patch.aiMode === 'cli' ? 'cli' : 'key';
    if ('aiModel' in patch) { if (!ai().MODELS.includes(patch.aiModel)) throw coded('BAD_MODEL', 'Unknown model.'); settings.aiModel = patch.aiModel; }
    if ('aiEffort' in patch) { if (patch.aiEffort !== 'auto' && !ai().EFFORTS.includes(patch.aiEffort)) throw coded('BAD_EFFORT', 'Unknown effort level.'); settings.aiEffort = patch.aiEffort; }
    if ('rootFolder' in patch) { if (!granted.has(norm(patch.rootFolder))) throw coded('NOT_ALLOWED', 'Choose the folder with the Choose folder button.'); settings.rootFolder = norm(patch.rootFolder); }
    if ('rate' in patch && Number(patch.rate) > 0) settings.rate = Number(patch.rate);
    if ('lockMins' in patch) settings.lockMins = Math.min(240, Math.max(1, Math.round(Number(patch.lockMins)) || 5));
    for (const f of ['speech', 'trackActivity', 'round6']) if (f in patch) settings[f] = !!patch[f];
    if (patch.prefs && typeof patch.prefs === 'object') {
      for (const [k, v] of Object.entries(patch.prefs)) if (!PREFS[k] || !PREFS[k].includes(v)) throw coded('BAD_PREF', 'That setting is not available.');
      settings.prefs = { ...settings.prefs, ...patch.prefs };
      if ('textSize' in patch.prefs) applyZoom();
    }
    if (patch.trackActivity === false) stopTracker();
    await saveSettings();
    return { ...publicSettings(), keyKeptForSessionOnly: !!sessionKey };
  });
  handle('dialog:folder', async ({ title, defaultPath }) => {
    const r = await dialog.showOpenDialog(win, { title, defaultPath: defaultPath || settings.rootFolder || undefined, properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    await grant(r.filePaths[0]);
    return r.filePaths[0];
  });
  handle('dialog:file', async ({ title, defaultPath, extensions }) => {
    const r = await dialog.showOpenDialog(win, { title, defaultPath: defaultPath || settings.rootFolder || undefined, properties: ['openFile'],
      filters: extensions ? [{ name: 'Documents', extensions }] : undefined });
    if (r.canceled || !r.filePaths[0]) return null;
    await grant(r.filePaths[0]);
    const st = await fsp.stat(r.filePaths[0]);
    return { path: r.filePaths[0], name: path.basename(r.filePaths[0]), mtime: st.mtime.toISOString() };
  });
  handle('files:list', async ({ folder }) => { const f = mustAllow(folder); if (!fs.existsSync(f)) throw coded('NO_FOLDER', 'That folder no longer exists.'); return listFiles(f); });
  handle('files:open', async ({ file }) => {
    const f = mustAllow(file);
    if (!SAFE_TO_OPEN.has(path.extname(f).slice(1).toLowerCase())) { shell.showItemInFolder(f); return true; }     // programs and scripts are shown, never run
    const err = await shell.openPath(f); if (err) throw coded('OPEN_FAILED', err); return true;
  });
  handle('files:reveal', async ({ file }) => { shell.showItemInFolder(mustAllow(file)); return true; });
  handle('files:copyIn', async ({ src, folder }) => {
    const s = mustAllow(src), dir = mustAllow(folder);
    if (inside(s, dir)) return s;
    const dest = await uniqueDest(dir, path.basename(s));
    await fsp.copyFile(s, dest);
    return dest;
  });
  handle('files:makeFolder', async ({ name }) => {
    if (!settings.rootFolder) throw coded('NO_ROOT', 'Choose the participants folder in Settings first.');
    const dir = path.join(settings.rootFolder, String(name).replace(/[\\/:*?"<>|]/g, '-').trim());
    await fsp.mkdir(dir, { recursive: true });
    return dir;
  });
  handle('doc:text', async ({ file }) => {
    const text = (await docText(mustAllow(file))).trim();
    if (!text) throw coded('NO_TEXT', 'No text could be read from that file. A scanned PDF needs to be converted to text first.');
    return text;
  });
  handle('data:export', async ({ data }) => {
    const r = await dialog.showSaveDialog(win, { title: 'Save a backup', defaultPath: `caseload-backup-${new Date().toISOString().slice(0, 10)}.json` });
    if (r.canceled || !r.filePath) return null;
    await fsp.writeFile(r.filePath, JSON.stringify(data, null, 1), 'utf8');
    return r.filePath;
  });
  handle('data:reveal', async () => { shell.showItemInFolder(dataFile()); return true; });
  const cli = () => ({ workDir: path.join(app.getPath('userData'), 'claude-code') });
  /* The model and, unless it is left on Automatic, the effort come from Settings. Automatic keeps the level each task asks for. */
  const req = a => ({ ...a, model: settings.aiModel, effort: settings.aiEffort === 'auto' ? (a.effort || 'medium') : settings.aiEffort });
  const meter = a => u => recordUsage({ ...u, task: String(a.task || a.kind || 'other').slice(0, 20), mode: settings.aiMode === 'cli' ? 'cli' : 'key', effort: req(a).effort });
  handle('ai:text', async a => settings.aiMode === 'cli' ? ai().textCli(cli(), req(a), meter(a)) : ai().text(apiKey(), req(a), meter(a)));
  handle('ai:extract', async a => settings.aiMode === 'cli' ? ai().extractCli(cli(), req(a), meter(a)) : ai().extract(apiKey(), req(a), meter(a)));
  handle('usage:get', async () => ({ calls: (await usageLog()).calls, prices: PRICES }));
  handle('usage:clear', async () => { const u = await usageLog(); u.calls = []; await writeJson(usageFile(), u); return true; });
  handle('cc:check', async () => ai().checkCli());
  handle('activity:start', async () => settings.trackActivity ? startTracker() : false);
  handle('activity:stop', async () => { stopTracker(); return true; });
  handle('asr:load', async () => { await loadAsr(); return asrState(); });
  handle('asr:state', async () => ({ state: asrState(), error: asrError }));
  handle('asr:transcribe', async ({ audio }) => transcribe(audio));
  handle('notify', async ({ title, body }) => { if (Notification.isSupported()) new Notification({ title, body }).show(); return true; });
}

/* ---------- window ---------- */
async function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 940, minWidth: 980, minHeight: 640, backgroundColor: '#ffffff', title: 'Caseload Desk', show: !SELFTEST,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: !app.isPackaged }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(wc === win.webContents && permission === 'media'));
  let closing = false;
  win.on('close', e => {
    if (closing || SELFTEST) return;
    e.preventDefault(); closing = true;
    const done = () => { ipcMain.removeListener('app:flushed', done); clearTimeout(t); if (!win.isDestroyed()) win.close(); };
    const t = setTimeout(done, 4000);
    ipcMain.once('app:flushed', done);
    win.webContents.send('app:closing');
  });
  win.webContents.on('render-process-gone', () => { closing = true; if (!SELFTEST && !win.isDestroyed()) { closing = false; win.reload(); } });
  win.webContents.on('did-finish-load', applyZoom);
  win.webContents.on('zoom-changed', () => {});                    // Ctrl + wheel is left alone; text size is set in Settings
  await win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  if (BENCH) require('./lib/bench')({ win, app, t0: T0 });
  else if (SELFTEST) require('./lib/selftest')({ win, app, handlers: { recordUsage, reloadUsage: async () => { usage = null; }, listFiles, docText, startTracker, stopTracker, loadAsr, transcribe, writeJson, readJson, dataFile, granted, makeDocx } });
}

/* Two copies of the app writing one data file would overwrite each other, so a second start just brings the first to the front. */
if (!SELFTEST && !app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(async () => {
  settings = { ...settings, ...(await readSettings()) };
  settings.prefs = { ...PREF_DEFAULT, ...(settings.prefs || {}) };
  for (const k of Object.keys(settings.prefs)) if (!PREFS[k] || !PREFS[k].includes(settings.prefs[k])) settings.prefs[k] = PREF_DEFAULT[k];
  (settings.granted || []).forEach(g => granted.add(g));
  if (settingsLost && !SELFTEST) dialog.showMessageBox({ type: 'warning', title: 'Caseload Desk', message: 'Your settings could not be read and have been reset.', detail: 'Participants and case notes are not affected, but the app has forgotten where the data file is kept, the passcode and the Claude key. If your data file is in OneDrive, open Settings and choose that folder again under Your data.' });
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  registerIpc();
  backupDaily();                       // not waited for: saving waits for it instead, so the window opens sooner
  await createWindow();
}).catch(e => { dialog.showErrorBox('Caseload Desk could not start', String((e && e.message) || e)); app.quit(); });
app.whenReady().then(() => {
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { stopTracker(); if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { stopTracker(); try { require('./lib/cc').stopAll(); } catch (e) { /* nothing was running */ } });
