'use strict';
/* Pip, the desk companion: a small animated figure standing on the check-in bar.
   Off unless turned on in Settings → General → Appearance. Pure decoration: she never shows
   participant details, makes no sound and hides during video calls, when the screen may be shared. */
const PIP_STATES = ['idle', 'select', 'check-in', 'processing', 'saved', 'report', 'funding', 'sleep'];
const pipEl = document.createElement('div');
pipEl.id = 'pip'; pipEl.className = 'pip'; pipEl.setAttribute('aria-hidden', 'true');
pipEl.innerHTML = '<span class="pip-say"></span><img alt="" draggable="false">';
document.body.append(pipEl);
let pipBusy = 0, pipSavedUntil = 0, pipSrc = '', pipLoaded = false, pipSayT = null;

function pipState() {
  if (!P().pip) return '';
  if (U.locked) return 'sleep';
  if (U.session) return U.session.type === 'Video call' ? '' : 'check-in';
  if (pipBusy > 0) return 'processing';
  if (Date.now() < pipSavedUntil) return 'saved';
  if (U.picking) return 'select';
  if (U.route === 'reports' && todo().length) return 'report';
  if (U.route === 'funding' && live().some(c => worst(c) !== 'on')) return 'funding';
  return 'idle';
}
function pipUpdate() {
  const st = pipState();
  pipEl.classList.toggle('on', !!st);
  pipEl.classList.toggle('asleep', st === 'sleep');
  pipEl.dataset.state = st;
  if (!st) { pipSrc = ''; pipQuiet(); return; }
  if (!pipLoaded) { pipLoaded = true; PIP_STATES.forEach(n => { new Image().src = `pip/${n}.webp`; }); }
  const src = `pip/${calm() ? 'still/' : ''}${st}.webp`;
  if (src !== pipSrc) {
    pipSrc = src;
    pipEl.querySelector('img').src = st === 'saved' && !calm() ? `${src}?${Date.now()}` : src;    // a fresh address makes the play-once animation start again
  }
  pipPlace();
}
/* Stands on the top edge of the live capture panel when it is open, otherwise on the check-in bar.
   Offsets are used rather than on-screen boxes, so the bar's hover lift does not move her. */
function pipPlace() {
  if (!pipEl.classList.contains('on')) return;
  const dock = $('#dock'), cap = $('#cap');
  const a = U.locked ? null : cap.classList.contains('on') ? cap : dock.style.display !== 'none' && dock.offsetWidth ? dock : null;
  const bottom = a ? innerHeight - a.offsetTop - 3 : 16, right = a ? innerWidth - a.offsetLeft - a.offsetWidth + 14 : 24;
  pipEl.style.bottom = bottom + 'px'; pipEl.style.right = right + 'px';
  pipEl.classList.toggle('room', innerWidth >= 900 && innerHeight - bottom - 128 > 8);
}
function pipSaved() { pipSavedUntil = Date.now() + 1600; pipUpdate(); setTimeout(pipUpdate, 1650); }
function pipQuiet() { clearTimeout(pipSayT); pipEl.querySelector('.pip-say').classList.remove('on'); }
function pipSay(text) {
  const b = pipEl.querySelector('.pip-say');
  b.textContent = text; b.classList.add('on');
  clearTimeout(pipSayT); pipSayT = setTimeout(pipQuiet, 3000);
}
pipEl.querySelector('img').addEventListener('click', () => {
  if (U.locked || U.session) return;
  if (!calm()) { pipEl.classList.remove('hop'); void pipEl.offsetWidth; pipEl.classList.add('hop'); }
  const st = pipEl.dataset.state, n = st === 'report' ? todo().length : st === 'funding' ? live().filter(c => worst(c) !== 'on').length : reminders().length;
  pipSay(st === 'report' ? `${n} report${n === 1 ? '' : 's'} to chase` : st === 'funding' ? `${n} budget${n === 1 ? '' : 's'} to look at` : n ? `${n} reminder${n === 1 ? '' : 's'} today` : 'All clear for now');
});
/* Requests to Claude show her writing while they run. */
const pipCall = call;
call = async (channel, arg) => {
  const ai = /^ai:/.test(channel);
  if (ai) { pipBusy++; pipUpdate(); }
  try { return await pipCall(channel, arg); } finally { if (ai) { pipBusy--; pipUpdate(); } }
};
window.addEventListener('resize', pipPlace);
new ResizeObserver(pipPlace).observe($('#dock'));
new ResizeObserver(pipPlace).observe($('#cap'));
