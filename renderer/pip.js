'use strict';
/* Pip, the desk companion: a small animated figure standing on the check-in bar.
   Off unless turned on in Settings → General → Appearance. Pure decoration: she never shows
   participant details, makes no sound and hides during video calls, when the screen may be shared.
   She can be picked up and dropped: over the check-in bar she lands on it, anywhere else she lands
   on the bottom of the window and stays there until she is carried back. */
const PIP_STATES = ['idle', 'select', 'check-in', 'processing', 'saved', 'report', 'funding', 'sleep'];
const PIP_BOX = 120, PIP_GRAB = [73, 20];         // square box for the drag drawings, and where the fingers hold her cardigan
const PIP_SEQ = {
  pickup: [['idle', 90], ['swing', 110], ['held', 100]],
  drag: [['held', 360], ['reach', 160], ['kick', 135], ['reach', 145], ['held', 270], ['swing', 180]],
  getUp: [['land', 410], ['look', 230], ['push', 190], ['kneel', 260], ['collect', 180], ['plant', 170], ['rise', 175], ['idle', 320]]
};
const pipEl = document.createElement('div');
pipEl.id = 'pip'; pipEl.className = 'pip'; pipEl.setAttribute('aria-hidden', 'true');
pipEl.innerHTML = '<span class="pip-say"></span><img alt="" draggable="false">';
document.body.append(pipEl);
const pipImg = pipEl.querySelector('img');
let pipBusy = 0, pipSavedUntil = 0, pipSrc = '', pipLoaded = false, pipSayT = null;
let pipHome = (() => { try { const h = JSON.parse(localStorage.getItem('pipHome')); return h && h.right >= 0 ? h : null; } catch { return null; } })();
let pipHeld = null, pipAct = '', pipTimer = null;   // pipAct: '' | 'drag' | 'fall'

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
  document.documentElement.classList.toggle('pip-on', !!P().pip);     // boxes stay on their own layer while Pip is on, see pipQuake
  const st = pipState();
  if (pipAct && st && st !== 'sleep') return;                 // finish being carried or getting up first
  if (pipAct) pipStop();
  pipEl.classList.toggle('on', !!st);
  pipEl.classList.toggle('asleep', st === 'sleep');
  pipEl.dataset.state = st;
  if (!st) { pipSrc = ''; pipQuiet(); return; }
  if (!pipLoaded) { pipLoaded = true; PIP_STATES.forEach(n => { new Image().src = `pip/${n}.webp`; }); }
  const src = `pip/${calm() ? 'still/' : ''}${st}.webp`;
  if (src !== pipSrc) {
    pipSrc = src;
    pipImg.src = st === 'saved' && !calm() ? `${src}?${Date.now()}` : src;    // a fresh address makes the play-once animation start again
  }
  pipPlace();
}
/* Where she stands: on the live capture panel when it is open, otherwise on the check-in bar,
   or on the bottom of the window where she was dropped. Offsets are used rather than on-screen
   boxes, so the bar's hover lift does not move her. */
const pipAnchor = () => { const dock = $('#dock'), cap = $('#cap'); return U.locked ? null : cap.classList.contains('on') ? cap : dock.style.display !== 'none' && dock.offsetWidth ? dock : null; };
function pipSpot() {
  const a = pipAnchor();
  if (pipHome && !U.locked) return { bottom: 4, right: Math.max(0, Math.min(innerWidth - PIP_BOX, pipHome.right)) };
  return a ? { bottom: innerHeight - a.offsetTop - 3, right: innerWidth - a.offsetLeft - a.offsetWidth - 6 } : { bottom: 16, right: 4 };
}
function pipPlace() {
  if (!pipEl.classList.contains('on') || pipAct) return;
  const s = pipSpot();
  pipEl.style.left = pipEl.style.top = '';
  pipEl.style.bottom = s.bottom + 'px'; pipEl.style.right = s.right + 'px';
  pipEl.classList.toggle('room', innerWidth >= 900 && innerHeight - s.bottom - PIP_BOX > 8);
}
function pipSaved() { pipSavedUntil = Date.now() + 1600; pipUpdate(); setTimeout(pipUpdate, 1650); }
function pipQuiet() { clearTimeout(pipSayT); pipEl.querySelector('.pip-say').classList.remove('on'); }
function pipSay(text) {
  const b = pipEl.querySelector('.pip-say');
  b.textContent = text; b.classList.add('on');
  clearTimeout(pipSayT); pipSayT = setTimeout(pipQuiet, 3000);
}
function pipHello() {
  if (U.locked || U.session) return;
  if (!calm()) { pipEl.classList.remove('hop'); void pipEl.offsetWidth; pipEl.classList.add('hop'); }
  const st = pipEl.dataset.state, n = st === 'report' ? todo().length : st === 'funding' ? live().filter(c => worst(c) !== 'on').length : reminders().length;
  pipSay(st === 'report' ? `${n} report${n === 1 ? '' : 's'} to chase` : st === 'funding' ? `${n} budget${n === 1 ? '' : 's'} to look at` : n ? `${n} reminder${n === 1 ? '' : 's'} today` : 'All clear for now');
}

/* ---- picking her up and dropping her ---- */
const pipFrame = k => { pipImg.src = `pip/drag/${k}.webp`; pipSrc = ''; };
function pipRun(seq, done) {
  clearTimeout(pipTimer); let i = 0;
  const next = () => { if (i === seq.length) return done(); const [k, ms] = seq[i++]; pipFrame(k); pipTimer = setTimeout(next, ms); };
  next();
}
const pipLoop = () => pipRun(PIP_SEQ.drag, pipLoop);
function pipStop() {
  clearTimeout(pipTimer); pipAct = ''; pipHeld = null;
  pipEl.classList.remove('held', 'falling', 'square'); pipEl.style.transition = '';
}
function pipMoveTo(x, y) {
  pipEl.style.right = pipEl.style.bottom = '';
  pipEl.style.left = Math.max(0, Math.min(innerWidth - PIP_BOX, x - PIP_GRAB[0])) + 'px';
  pipEl.style.top = Math.max(0, Math.min(innerHeight - PIP_BOX, y - PIP_GRAB[1])) + 'px';
}
function pipLift(e) {
  pipAct = 'drag'; pipQuiet();
  pipEl.style.transition = ''; pipEl.classList.remove('falling');          // caught in mid-air or while getting up
  pipEl.classList.add('held', 'square'); pipEl.classList.remove('hop');
  Object.values(PIP_SEQ).flat().forEach(([k]) => { new Image().src = `pip/drag/${k}.webp`; });
  pipMoveTo(e.clientX, e.clientY);
  if (calm()) pipFrame('held'); else pipRun(PIP_SEQ.pickup, pipLoop);
}
/* A hard landing shakes the page once, all together: every box and every sidebar icon drawing (with the white block
   behind the current one, but not the button around it) rocks in step, same direction, same beat. Icons turn further than boxes, since they are small.
   Only when she falls more than two thirds of the window's height; stronger the further she falls.
   Starts the moment she lands, never with reduced motion. Added on top of each element's own movement. */
const PIP_BEAT = [[.16, 1], [.4, -.7], [.63, .42], [.84, -.16]];
const pipQuakeFrom = () => innerHeight * 2 / 3;
function pipQuake(fall) {
  const from = pipQuakeFrom();
  if (fall < from || calm()) return 0;
  const p = Math.min(1, (fall - from) / Math.max(1, innerHeight / 3)), box = .35 + p * .55, icon = 6 + p * 6;   // degrees
  const keys = deg => [{ transform: 'rotate(0deg)' }, ...PIP_BEAT.map(([offset, k]) => ({ transform: `rotate(${(k * deg).toFixed(3)}deg)`, offset })), { transform: 'rotate(0deg)' }];
  const opts = { duration: 520, easing: 'ease-in-out', composite: 'add' };
  const seen = el => { const b = el.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight && b.width; };
  const boxes = [...document.querySelectorAll('#main .card, #main .tile')].filter(seen).slice(0, 60);
  const icons = [...document.querySelectorAll('#nav button > svg, #navFoot button > svg, #navInd')].filter(seen);
  boxes.forEach(el => el.animate(keys(box), opts));
  icons.forEach(el => el.animate(keys(icon), opts));
  return boxes.length + icons.length;
}
function pipDrop() {
  /* she falls straight down: onto the bar or panel if she is above it, otherwise to the bottom of the window */
  const r = pipEl.getBoundingClientRect(), mid = r.left + r.width / 2, a = pipAnchor();
  const onIt = a && mid >= a.offsetLeft && mid <= a.offsetLeft + a.offsetWidth;
  pipHome = onIt ? null : { right: Math.round(innerWidth - r.right) };
  try { pipHome ? localStorage.setItem('pipHome', JSON.stringify(pipHome)) : localStorage.removeItem('pipHome'); } catch { }
  const s = pipSpot(), toTop = innerHeight - s.bottom - PIP_BOX, fall = Math.max(0, toTop - r.top);
  pipEl.classList.remove('held');
  const land = () => {
    pipEl.style.transition = ''; pipEl.classList.remove('falling');
    pipEl.style.left = pipEl.style.top = ''; pipEl.style.bottom = s.bottom + 'px'; pipEl.style.right = s.right + 'px';
    const done = () => { pipStop(); pipSrc = ''; pipUpdate(); };
    if (calm()) return done();
    pipQuake(fall);
    pipRun(PIP_SEQ.getUp, done);
  };
  if (calm()) return land();
  pipAct = 'fall'; clearTimeout(pipTimer); pipFrame('held');
  const ms = Math.round(Math.min(560, Math.max(100, Math.sqrt(fall) * 22)));
  pipTimer = setTimeout(() => {
    pipFrame('fall'); pipEl.classList.add('falling');
    pipEl.style.transition = `top ${ms}ms cubic-bezier(.55,0,1,.45)`;
    pipEl.style.top = toTop + 'px';
    pipTimer = setTimeout(land, ms);
  }, 60);
}
pipImg.addEventListener('pointerdown', e => {
  if (e.button !== 0 || U.locked) return;
  e.preventDefault();
  pipHeld = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  try { pipImg.setPointerCapture(e.pointerId); } catch { }
});
pipImg.addEventListener('pointermove', e => {
  if (!pipHeld || e.pointerId !== pipHeld.id) return;
  if (!pipHeld.moved && Math.hypot(e.clientX - pipHeld.x, e.clientY - pipHeld.y) < 5) return;
  if (!pipHeld.moved) { pipHeld.moved = true; pipLift(e); }
  pipMoveTo(e.clientX, e.clientY);
});
const pipLetGo = e => {
  if (!pipHeld || e.pointerId !== pipHeld.id) return;
  const moved = pipHeld.moved; pipHeld = null;
  if (moved) pipDrop(); else if (e.type === 'pointerup' && !pipAct) pipHello();
};
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => pipImg.addEventListener(t, pipLetGo));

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
