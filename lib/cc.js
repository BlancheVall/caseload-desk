// Optional route: ask the Claude Code program installed on this computer, which runs under the user's own sign-in.
// This app never reads, stores or passes on any login; it only starts the program and reads its answer.
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function coded(code, message) { const e = new Error(message || code); e.code = code; return e; }
const SYSTEM = 'You are a writing assistant inside a records app. Follow the instructions in the message and reply with exactly what is asked. You have no tools.';
// Every argument is fixed text. Whatever the user typed goes in through standard input, never the command line.
const ARGS = ['-p', '--output-format', 'json', '--no-session-persistence', '--tools', '""', '--strict-mcp-config', '--safe-mode', '--disable-slash-commands', '--system-prompt', `"${SYSTEM}"`];
const MODEL_RE = /^claude-[a-z]+-\d+(-\d+)?$/, LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'];

const exec = (cmd, args) => new Promise(resolve => execFile(cmd, args, { windowsHide: true, timeout: 20000, cwd: os.homedir() }, (err, out) => resolve(err ? '' : String(out))));
const isCmd = exe => process.platform === 'win32' && !/\.exe$/i.test(exe);        // a .cmd launcher can only be started through the shell
const running = new Set();
/* Stops the program and everything it started. On Windows, killing only the shell would leave Claude Code running. */
function stop(child) {
  running.delete(child);
  try { if (process.platform === 'win32' && child.pid) execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }, () => {}); else child.kill(); } catch (e) { /* already gone */ }
}
const stopAll = () => [...running].forEach(stop);
let found = null;
async function find(force) {
  if (found && !force && fs.existsSync(found)) return found;
  found = null;
  if (process.platform === 'win32') {
    const hits = (await exec('where', ['claude'])).split(/\r?\n/).map(s => s.trim()).filter(h => h && !/["%&|<>^]/.test(h));
    found = hits.find(h => /\.exe$/i.test(h)) || hits.find(h => /\.cmd$/i.test(h)) || null;
  } else {
    const home = os.homedir();
    const hit = (await exec('/bin/sh', ['-lc', 'command -v claude'])).trim().split('\n').pop();
    found = [hit, path.join(home, '.local/bin/claude'), path.join(home, '.claude/local/claude'), '/opt/homebrew/bin/claude', '/usr/local/bin/claude'].find(p => p && fs.existsSync(p)) || null;
  }
  return found;
}
async function check() {
  const exe = await find(true);
  if (!exe) return { found: false };
  const v = isCmd(exe) ? await new Promise(resolve => require('child_process').exec(`"${exe}" --version`, { windowsHide: true, timeout: 20000, cwd: os.homedir() }, (err, out) => resolve(err ? '' : String(out)))) : await exec(exe, ['--version']);
  return { found: true, path: exe, version: v.trim().split('\n')[0] };
}

async function run(prompt, { effort, model, workDir, meter = () => {} }) {
  const exe = await find();
  if (!exe) throw coded('CC_MISSING', 'Claude Code was not found on this computer. Install it and sign in, or switch back to an API key in Settings.');
  fs.mkdirSync(workDir, { recursive: true });
  const env = { ...process.env };
  for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT']) delete env[k];
  if (process.platform !== 'win32') env.PATH = [path.dirname(exe), '/opt/homebrew/bin', '/usr/local/bin', env.PATH].filter(Boolean).join(':');   // an app started from Finder has a bare PATH
  const level = LEVELS.includes(effort) ? effort : 'medium';
  const args = [...ARGS, '--model', MODEL_RE.test(model || '') ? model : 'opus', '--effort', level];     // both checked against fixed lists: they reach a command line
  const child = isCmd(exe) ? spawn(`"${exe}" ${args.join(' ')}`, { shell: true, cwd: workDir, env, windowsHide: true })
    : spawn(exe, args.map(a => a.replace(/^"|"$/g, '')), { cwd: workDir, env, windowsHide: true });
  running.add(child);
  return new Promise((resolve, reject) => {
    let out = '', err = '';
    const timer = setTimeout(() => { stop(child); reject(coded('CC_TIMEOUT', 'Claude Code took too long to answer. Try again.')); }, 240000);
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('error', e => { clearTimeout(timer); running.delete(child); reject(coded('CC_FAILED', 'Claude Code could not be started: ' + e.message)); });
    child.on('close', () => {
      clearTimeout(timer); running.delete(child);
      let r = null;
      try { r = JSON.parse(out.slice(out.indexOf('{'))); } catch (e) { /* handled below */ }
      if (r && r.usage) {
        const u = r.usage, m = Object.keys(r.modelUsage || {})[0] || model;
        meter({ model: m, in: u.input_tokens || 0, out: u.output_tokens || 0, cr: u.cache_read_input_tokens || 0, cw: u.cache_creation_input_tokens || 0, usd: typeof r.total_cost_usd === 'number' ? r.total_cost_usd : null });
      }
      const said = String((r && r.result) || err || out).trim();
      if (/not logged in|please run \/login|invalid api key|authentication/i.test(said) && (!r || r.is_error)) return reject(coded('CC_LOGIN', 'Claude Code is not signed in. Open a terminal, run "claude" and sign in with your Claude account, then try again.'));
      if (/usage limit|rate limit|limit reached/i.test(said) && (!r || r.is_error)) return reject(coded('RATE', 'Your Claude plan limit was reached. Try again later.'));
      if (!r || r.is_error || typeof r.result !== 'string') return reject(coded('CC_FAILED', 'Claude Code did not return an answer. ' + said.slice(0, 200)));
      if (r.stop_reason === 'refusal') return reject(coded('REFUSED', 'Claude declined to answer this request.'));
      resolve(r.result.trim());
    });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt, 'utf8');
  });
}

module.exports = { check, run, stopAll };
