// Partículas, rastros, ondas de choque e som sintetizado.
import { T, G, V, rnd, clamp } from './core.js';

const MAX = 420, parts = [];
let mesh, streaks, cursor = 0;
const M = new T.Matrix4(), Q = new T.Quaternion(), C = new T.Color(), Z = V(0, 0, 1), S = V(), D = V();
const waves = [], lines = [];

export function initFx(scene) {
  mesh = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ transparent: true, opacity: .95 }), MAX);
  mesh.frustumCulled = false; scene.add(mesh);
  for (let i = 0; i < MAX; i++) { parts.push({ life: 0, p: V(), v: V() }); mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); mesh.setColorAt(i, C.set('#fff')); }
  streaks = new T.InstancedMesh(new T.BoxGeometry(.03, .03, 1), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .42 }), 36);
  streaks.frustumCulled = false; scene.add(streaks);
  for (let i = 0; i < 36; i++) lines.push({ p: V(0, -999, 0) });
  for (let i = 0; i < 8; i++) {
    const m = new T.Mesh(new T.RingGeometry(.82, 1, 40), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false }));
    m.visible = false; scene.add(m); waves.push({ m, t: 9, d: 1, r: 1 });
  }
}
export function burst(p, color, n = 10, speed = 6, size = .12, life = .5, grav = 6) {
  for (let i = 0; i < n; i++) {
    const o = parts[cursor]; cursor = (cursor + 1) % MAX;
    o.p.copy(p); o.v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(.3, 1));
    o.life = o.max = life * rnd(.6, 1.2); o.size = size * rnd(.6, 1.3); o.g = grav; o.c = color;
  }
}
export function wave(p, color, r = 5, d = .45, quat = null) {
  const w = waves.reduce((a, b) => a.t / a.d > b.t / b.d ? a : b);
  w.t = 0; w.d = d; w.r = r; w.m.position.copy(p); w.m.material.color.set(color); w.m.visible = true; w.m.scale.setScalar(.01);
  if (quat) w.m.quaternion.copy(quat); else w.m.rotation.set(-Math.PI / 2, 0, 0);
}

export class Trail {
  constructor(scene, color, n = 16, opacity = .7) {
    this.n = n; this.pts = []; this.pos = new Float32Array(n * 6);
    const g = this.g = new T.BufferGeometry(), idx = [], col = new Float32Array(n * 8), c = new T.Color(color);
    for (let i = 0; i < n; i++) {
      for (const k of [0, 4]) col.set([c.r, c.g, c.b, (1 - i / (n - 1)) * opacity * (k ? 1 : .35)], i * 8 + k);
      if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4)); g.setIndex(idx);
    this.m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide }));
    this.m.frustumCulled = false; scene.add(this.m);
  }
  update(on, a, b) {
    if (on) { this.pts.unshift(a.x, a.y, a.z, b.x, b.y, b.z); this.pts.length = Math.min(this.pts.length, this.n * 6); }
    else this.pts.length = Math.max(0, this.pts.length - 12);
    this.m.visible = this.pts.length > 6; if (!this.m.visible) return;
    const l = this.pts.length;
    for (let i = 0; i < this.n * 6; i++) this.pos[i] = i < l ? this.pts[i] : this.pts[l - 6 + i % 6];
    this.g.attributes.position.needsUpdate = true;
  }
}

export function updateFx(dt) {
  let vivas = 0;
  parts.forEach((o, i) => {
    if (o.life <= 0) return;
    vivas++;
    o.life -= dt; o.v.y -= o.g * dt; o.p.addScaledVector(o.v, dt);
    const s = Math.max(0, o.life / o.max) * o.size;
    mesh.setMatrixAt(i, M.makeScale(s, s, s).setPosition(o.p)); mesh.setColorAt(i, C.set(o.c));
  });
  mesh.visible = vivas > 0; if (vivas) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  for (const w of waves) {
    if (!w.m.visible) continue;
    w.t += dt; const k = w.t / w.d;
    if (k >= 1) { w.m.visible = false; w.t = 9; continue; }
    w.m.scale.setScalar(w.r * (1 - (1 - k) ** 3) + .01); w.m.material.opacity = (1 - k) * .85;
  }
  // Riscos de vento em alta velocidade.
  const P = G.player, sp = P.v.length(), k = G.opt.calma ? 0 : clamp((sp - (G.fp ? 11 : 17)) / 16, 0, 1);
  streaks.visible = k > 0;
  if (k > 0) {
    D.copy(P.v).normalize(); Q.setFromUnitVectors(Z, D);
    lines.forEach((l, i) => {
      if (l.p.distanceTo(P.p) > 26) l.p.copy(P.p).addScaledVector(D, rnd(5, 24)).add(S.set(rnd(-9, 9), rnd(-7, 7), rnd(-9, 9)));
      streaks.setMatrixAt(i, M.compose(l.p, Q, S.set(k, k, 1.5 + k * 3)));
    });
    streaks.instanceMatrix.needsUpdate = true;
  }
}

let ac, out, noiseBuf, wind;
export function startAudio() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createGain(); out.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 400; g.gain.value = 0;
      s.connect(f).connect(g).connect(out); s.start(); wind = { f, g };
    }
    ac.resume();
  } catch { ac = null; }
}
export function windSound(speed, on) {
  if (!ac) return;
  out.gain.value = G.opt.som ? .8 : 0;
  wind.g.gain.setTargetAtTime(on ? clamp(speed / 45, 0, 1) ** 1.5 * .3 : 0, ac.currentTime, .1);
  wind.f.frequency.setTargetAtTime(250 + speed * 22, ac.currentTime, .1);
}
// [ruído?, freq inicial, freq final, duração, volume]
const SND = {
  corte: [[1, 2600, 700, .16, .28]], bate: [[1, 900, 120, .16, .55], [0, 190, 60, .14, .4]],
  asa: [[1, 520, 110, .28, .6], [0, 120, 60, .16, .16]], esquiva: [[1, 700, 2000, .22, .25]],
  apara: [[0, 1900, 1500, .35, .22], [0, 2850, 2400, .3, .14], [1, 5000, 3000, .08, .4]],
  perfeita: [[0, 420, 1250, .4, .2], [0, 630, 1880, .4, .12]], meteoro: [[1, 500, 50, .55, .9], [0, 110, 30, .5, .7]],
  flecha: [[0, 950, 420, .16, .16], [1, 3200, 1200, .12, .15]], dor: [[0, 260, 90, .22, .35], [1, 700, 200, .16, .3]],
  estol: [[0, 520, 430, .12, .22]], passo: [[1, 500, 160, .12, .4]], pisa: [[1, 380, 170, .06, .13]],
  urro: [[0, 135, 62, .6, .5], [1, 420, 150, .55, .4], [0, 92, 48, .7, .35]],
  alerta: [[0, 720, 880, .13, .1]], anel: [[0, 780, 1180, .22, .16], [0, 1170, 1770, .3, .1]],
  saca: [[1, 2200, 5200, .2, .16], [0, 1500, 2600, .14, .05]], guarda: [[1, 3600, 900, .14, .16], [0, 300, 140, .07, .16]], corda: [[1, 500, 900, .3, .07]], solta: [[0, 210, 95, .2, .32], [1, 3000, 900, .1, .2]],
  pega: [[0, 620, 990, .14, .14], [1, 900, 400, .06, .15]], tampa: [[1, 420, 150, .4, .3], [0, 150, 260, .4, .12]], porta: [[1, 260, 120, .7, .3], [0, 95, 140, .6, .14]],
  fogo: [[1, 700, 240, .35, .45], [0, 180, 90, .25, .2]], explode: [[1, 700, 60, .6, .8], [0, 130, 35, .5, .6]], gelo: [[1, 5200, 2400, .18, .2], [0, 2100, 1300, .22, .1]], raio: [[1, 6000, 500, .28, .6], [0, 900, 70, .2, .25]], tele: [[0, 220, 520, .5, .2], [0, 330, 780, .5, .1]], mente: [[0, 640, 420, .6, .16], [0, 660, 460, .7, .14]],
  splash: [[1, 900, 260, .45, .55], [1, 2600, 900, .3, .25], [0, 210, 80, .22, .2]], agua: [[1, 1300, 500, .22, .16]], sacode: [[1, 1900, 700, .5, .3], [1, 700, 1500, .3, .2]],
  vento: [[1, 300, 1700, 1.1, .6]], morre: [[1, 1300, 90, .4, .4], [0, 330, 55, .4, .25]],
};
export function snd(name) {
  if (!ac || !G.opt.som || G.mode === 'menu') return;
  const t = ac.currentTime;
  for (const [n, a, b, d, vol] of SND[name]) {
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); g.connect(out);
    let s, fr;
    if (n) { s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .9; fr = f.frequency; s.connect(f).connect(g); s.start(t, rnd(.4), Math.min(d, .55)); }
    else { s = ac.createOscillator(); s.type = 'triangle'; fr = s.frequency; s.connect(g); s.start(t); s.stop(t + d); }
    fr.setValueAtTime(a, t); fr.exponentialRampToValueAtTime(b, t + d);
  }
}
export const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* sem vibração */ } };
