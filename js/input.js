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
  view.rot = coarse && G.opt.girar && G.mode !== 'menu' && innerHeight > innerWidth;
  view.w = view.rot ? innerHeight : innerWidth;
  view.h = view.rot ? innerWidth : innerHeight;
  stage.style.width = view.w + 'px'; stage.style.height = view.h + 'px';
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

export function initInput(root) {
  stage = root; base = root.querySelector('#stick'); knob = base.firstElementChild;
  root.addEventListener('pointerdown', e => {
    if (G.mode === 'menu' || G.paused || e.target.closest('button,.panel')) return;
    e.preventDefault();
    const [x, y] = local(e), el = e.target.closest('[data-b]');
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    if (el) { ptr.set(e.pointerId, { b: el.dataset.b, el, x, y }); el.classList.add('on'); press(el.dataset.b); }
    else if (x < view.w * .45 && ![...ptr.values()].some(p => p.stick)) {
      ptr.set(e.pointerId, { stick: true, x, y });
      base.style.left = x + 'px'; base.style.top = y + 'px'; base.classList.add('on'); knob.style.transform = '';
    } else ptr.set(e.pointerId, { look: true, x, y });
  });
  addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    const [x, y] = local(e), dx = x - p.x, dy = y - p.y;
    if (p.stick) {
      const d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
      const m = clamp((d - 6) / (R - 6), 0, 1) / (d || 1);
      I.sx = dx * m; I.sy = -dy * m;
      knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    } else if (p.look) { I.lookX += dx; I.lookY += dy; p.x = x; p.y = y; I.lookT = G.time; }
    else {
      I.drag[p.b] = clamp(dy / 40, -1, 1);
      if (!p.swiped && ['esquiva', 'alvo', 'guarda'].includes(p.b) && Math.hypot(dx, dy) > SWIPE) {
        p.swiped = true;
        I.queue.push(['swipe', p.b, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'dir' : 'esq') : (dy < 0 ? 'cima' : 'baixo')]);
      }
    }
  });
  const end = e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    ptr.delete(e.pointerId);
    if (p.stick) { I.sx = I.sy = 0; base.classList.remove('on'); }
    else if (p.b) { p.el.classList.remove('on'); release(p.b, p.swiped); }
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  addEventListener('contextmenu', e => e.preventDefault());

  const map = { KeyJ: 'ataque', Space: 'asa', ShiftLeft: 'voo', KeyK: 'esquiva', KeyL: 'guarda', KeyI: 'flecha', KeyQ: 'alvo', KeyU: 'especial', KeyC: 'descer', KeyO: 'rajada' };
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
