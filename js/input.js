// Toque (direcional flutuante, câmera e botões com gesto) e teclado.
import { G, clamp } from './core.js';

export const I = { sx: 0, sy: 0, lookX: 0, lookY: 0, held: {}, drag: {}, queue: [], lookT: -9 };
const ptr = new Map();
const keys = new Set();
const SWIPE = 24, R = 56;
let stage, base, knob;

export const view = { w: 1, h: 1, rot: false };
export function layout() {
  const coarse = matchMedia('(pointer:coarse)').matches;
  const antes = view.rot; view.rot = coarse && G.opt.girar && G.mode !== 'menu' && innerHeight > innerWidth;
  if (antes !== view.rot && base) clearInput(); // o palco girou: as posições dos dedos não valem mais
  view.w = view.rot ? innerHeight : innerWidth;
  view.h = view.rot ? innerWidth : innerHeight;
  stage.classList.toggle('deitado', view.w > view.h); stage.style.width = view.w + 'px'; stage.style.height = view.h + 'px';
  stage.style.transform = view.rot ? `translateX(${innerWidth}px) rotate(90deg)` : '';
}
const local = e => view.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];

function press(b) { if (!I.held[b]) { I.held[b] = 1; I.drag[b] = 0; I.queue.push(['down', b]); } }
function release(b, swiped) { if (I.held[b]) { I.queue.push(['up', b, swiped]); I.held[b] = 0; I.drag[b] = 0; } }
export function clearInput() {
  ptr.clear(); keys.clear(); I.queue.length = 0; I.held = {}; I.drag = {}; I.sx = I.sy = I.lookX = I.lookY = 0;
  base.classList.remove('on');
  stage.querySelectorAll('.b.on').forEach(e => e.classList.remove('on'));
}

// Encerra um dedo, por qualquer motivo. Sem dedo no direcional, ele volta ao centro.
function solta(id) {
  const p = ptr.get(id); if (!p) return; ptr.delete(id);
  if (p.stick) { I.sx = I.sy = 0; base.classList.remove('on'); }
  else if (p.b) { p.el.classList.remove('on'); release(p.b, p.swiped); }
}
// O navegador pode engolir o fim de um toque (aviso do sistema, elemento que some). A lista de dedos na tela é a verdade.
function confere(e) {
  const dedos = [...e.touches];
  for (const [id, p] of [...ptr]) {
    if (p.tipo !== 'touch') continue;
    let melhor = -1, d = 90; dedos.forEach((t, i) => { const k = Math.hypot(t.clientX - p.cx, t.clientY - p.cy); if (k < d) { d = k; melhor = i; } });
    if (melhor < 0) solta(id); else dedos.splice(melhor, 1);
  }
}

export function initInput(root) {
  stage = root; base = root.querySelector('#stick'); knob = base.firstElementChild;
  root.addEventListener('pointerdown', e => {
    if (G.mode === 'menu' || G.paused || e.target.closest('button,.panel')) return;
    e.preventDefault();
    const [x, y] = local(e), el = e.target.closest('[data-b]');
    try { root.setPointerCapture(e.pointerId); } catch { /* toque sintético */ } // o palco nunca some, então o fim do toque sempre chega
    solta(e.pointerId); const c = { x, y, cx: e.clientX, cy: e.clientY, tipo: e.pointerType };
    if (el) { ptr.set(e.pointerId, { ...c, b: el.dataset.b, el }); el.classList.add('on'); press(el.dataset.b); }
    else if (x < view.w * .45) {
      for (const [id, p] of [...ptr]) if (p.stick) solta(id); // o toque mais novo assume o direcional
      ptr.set(e.pointerId, { ...c, stick: true });
      base.style.left = x + 'px'; base.style.top = y + 'px'; base.classList.add('on'); knob.style.transform = '';
    } else ptr.set(e.pointerId, { ...c, look: true });
  });
  addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    if (e.pointerType === 'mouse' && !e.buttons) return solta(e.pointerId);
    p.cx = e.clientX; p.cy = e.clientY;
    const [x, y] = local(e), dx = x - p.x, dy = y - p.y;
    if (p.stick) {
      const d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
      const m = clamp((d - 6) / (R - 6), 0, 1) / (d || 1);
      I.sx = dx * m; I.sy = -dy * m;
      knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    } else if (p.look) { I.lookX += dx; I.lookY += dy; p.x = x; p.y = y; I.lookT = G.time; }
    else {
      I.drag[p.b] = clamp(dy / 40, -1, 1);
      if (!p.swiped && ['esquiva', 'alvo', 'guarda', 'arma', 'flecha'].includes(p.b) && Math.hypot(dx, dy) > SWIPE) {
        p.swiped = true;
        I.queue.push(['swipe', p.b, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'dir' : 'esq') : (dy < 0 ? 'cima' : 'baixo')]);
      }
    }
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => solta(e.pointerId));
  root.addEventListener('lostpointercapture', e => { if (e.target === root) solta(e.pointerId); });
  for (const t of ['touchstart', 'touchend', 'touchcancel']) addEventListener(t, confere, { capture: true, passive: true });
  // Dedo que começou no jogo é só do jogo: sem clique, seleção ou toque longo em nada por onde ele passar.
  root.addEventListener('touchstart', e => { if (G.mode !== 'menu' && !G.paused && !e.target.closest('button,.panel')) e.preventDefault(); }, { passive: false });
  document.addEventListener('fullscreenchange', clearInput); addEventListener('orientationchange', clearInput);
  addEventListener('contextmenu', e => e.preventDefault());

  const map = { KeyJ: 'ataque', Space: 'asa', ShiftLeft: 'voo', KeyK: 'esquiva', KeyL: 'guarda', KeyI: 'flecha', KeyQ: 'alvo', KeyU: 'especial', KeyC: 'descer', KeyO: 'rajada', KeyR: 'arma', KeyE: 'acao' };
  const arrows = { ArrowLeft: 'esq', ArrowRight: 'dir', ArrowUp: 'cima', ArrowDown: 'baixo' };
  const axes = () => {
    const h = c => keys.has(c) ? 1 : 0, x = h('KeyD') - h('KeyA'), y = h('KeyW') - h('KeyS'), l = Math.hypot(x, y) || 1;
    I.sx = x / l; I.sy = y / l;
  };
  addEventListener('keydown', e => {
    if (G.mode === 'menu' || G.paused || e.repeat) return;
    if (map[e.code] || arrows[e.code]) e.preventDefault();
    keys.add(e.code);
    if (map[e.code]) press(map[e.code]);
    if (e.code === 'KeyV') G.trocaVisao?.();
    if (e.code === 'KeyT') I.queue.push(['swipe', 'arma', 'dir']);
    if (e.code === 'KeyY') I.queue.push(['swipe', 'flecha', 'dir']);
    if (e.code === 'KeyG') I.queue.push(['swipe', 'guarda', 'cima']);
    if (arrows[e.code]) I.queue.push(['swipe', 'esquiva', arrows[e.code]]);
    axes();
  });
  addEventListener('keyup', e => {
    if (!keys.delete(e.code)) return;
    if (map[e.code]) release(map[e.code]);
    axes();
  });
  addEventListener('blur', clearInput);
}
