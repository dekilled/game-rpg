// Inimigos do chão e do céu, projéteis e a IA de cada um.
import { T, G, V, clamp, damp, dampAng, rnd, fwd, right, yawOf, pitchOf, merge, toon, solid, emit } from './core.js';
import { floorAt, collide, LIMIT } from './world.js';
import { burst, wave, snd } from './fx.js';
import { corpoOgro, pensaOgro, desenhaOgro, doiOgro, derruba, enfurece, atualizaCaidos, limpaCaidos } from './ogro.js';

const ico = (r, d = 0) => new T.IcosahedronGeometry(r, d), oct = r => new T.OctahedronGeometry(r), cone = (r, h, n = 6) => new T.ConeGeometry(r, h, n);
const TYPES = {
  golem: { nome: 'Golem de pedra', hp: 85, r: 1.25, cy: 1.6, xp: 30 },
  ogro: { nome: 'Ogro', hp: 140, r: 1.2, cy: 1.6, xp: 45, malha: true },
  corvo: { nome: 'Corvo sombrio', hp: 48, r: .95, cy: 0, voa: true, xp: 24 },
  olho: { nome: 'Sentinela', hp: 36, r: .8, cy: 0, voa: true, xp: 20 },
  boneco: { nome: 'Alvo de treino', hp: 90, r: .8, cy: 1.2, treino: true },
  balao: { nome: 'Alvo de treino', hp: 60, r: .95, cy: 0, voa: true, treino: true },
};
const cache = {};
const geo = (k, f) => cache[k] ??= f();

function model(type) {
  if (type === 'ogro') return corpoOgro();
  const mat = toon(), g = new T.Group(), P = { mat, g };
  const add = (key, parts, parent = g, flat = true) => { const m = solid(geo(type + key, () => merge(parts, flat)), mat, !flat); parent.add(m); return m; };
  const pivot = (x, y, z, parent = g) => { const o = new T.Group(); o.position.set(x, y, z); parent.add(o); return o; };
  const glow = (key, parts, parent = g) => parent.add(new T.Mesh(geo(type + key, () => merge(parts)), P.glow ??= new T.MeshBasicMaterial({ vertexColors: true })));
  if (type === 'golem') {
    P.torso = pivot(0, 1.5, 0);
    add('t', [{ g: ico(.95, 1), c: '#5d5570', c2: '#a79bb0', p: [0, .45, 0], s: [1.15, .95, .85] }, { g: ico(.6), c: '#5d5570', c2: '#81778f', p: [0, -.35, 0] }, { g: ico(.42), c: '#6b627c', c2: '#b5a9ba', p: [0, 1.4, .28] }, { g: cone(.3, .8, 5), c: '#4c8b56', c2: '#a8cf6a', p: [.6, 1.25, -.25], r: [0, 0, -.5] }, { g: cone(.24, .6, 5), c: '#4c8b56', c2: '#a8cf6a', p: [-.7, 1.15, -.2], r: [0, 0, .6] }], P.torso);
    glow('g', [{ g: oct(.09), c: '#ffb13d', p: [.15, 1.43, .66] }, { g: oct(.09), c: '#ffb13d', p: [-.15, 1.43, .66] }, { g: oct(.24), c: '#ff7a2e', p: [0, .5, .78], s: [1, 1.4, .5] }], P.torso);
    for (const s of [1, -1]) {
      const a = P[s > 0 ? 'aL' : 'aR'] = pivot(s * 1.15, .75, 0, P.torso);
      add('a', [{ g: ico(.4), c: '#5d5570', c2: '#a79bb0' }, { g: ico(.34), c: '#6b627c', p: [0, -.6, .05], s: [1, 1.5, 1] }, { g: ico(.55), c: '#4f4862', c2: '#94899f', p: [0, -1.4, .12] }], a);
      const l = P[s > 0 ? 'lL' : 'lR'] = pivot(s * .5, 1.05, 0);
      add('l', [{ g: ico(.38), c: '#5d5570', p: [0, -.25, 0], s: [1, 1.4, 1] }, { g: ico(.42), c: '#4f4862', c2: '#7c7289', p: [0, -.8, .1], s: [1.05, .65, 1.3] }], l);
    }
  } else if (type === 'corvo') {
    add('b', [{ g: new T.SphereGeometry(.42, 12, 10), c: '#251a3d', c2: '#5b3f86', s: [.85, .8, 1.7] }, { g: new T.SphereGeometry(.3, 12, 10), c: '#2e2049', c2: '#6d4c9c', p: [0, .22, .78] }, { g: cone(.14, .62), c: '#ffb648', p: [0, .16, 1.24], r: [Math.PI / 2 + .15, 0, 0] }, { g: cone(.3, 1.2, 4), c: '#3d2960', c2: '#1b1230', p: [0, 0, -1.05], r: [-Math.PI / 2, 0, 0], s: [1.5, 1, .3] }], g, false);
    glow('g', [{ g: oct(.075), c: '#ff4fa0', p: [.17, .32, .98] }, { g: oct(.075), c: '#ff4fa0', p: [-.17, .32, .98] }]);
    for (const s of [1, -1]) {
      const m = pivot(s * .28, .1, .1); m.scale.x = s; const a = pivot(0, 0, 0, m), b = pivot(.95, 0, 0, a);
      const f = (n, l) => Array.from({ length: n }, (_, i) => ({ g: cone(.16, l + i * .13, 4), c: '#6d4c9c', c2: '#1b1230', p: [.12 + i * .19, -i * .004, -.42 - i * .06], r: [-Math.PI / 2, 0, -i * .11], s: [1, 1, .25] }));
      add('w1', [{ g: new T.CapsuleGeometry(.08, .9, 3, 6), c: '#6d4c9c', p: [.47, 0, 0], r: [0, 0, 1.57] }, ...f(5, .8)], a, false);
      add('w2', [{ g: new T.CapsuleGeometry(.06, .8, 3, 6), c: '#6d4c9c', p: [.42, 0, 0], r: [0, 0, 1.57] }, ...f(5, .95)], b, false);
      P[s > 0 ? 'wL' : 'wR'] = [a, b];
    }
  } else if (type === 'olho') {
    add('b', [{ g: ico(.62, 1), c: '#3a5a78', c2: '#a9d2d8' }]);
    glow('g', [{ g: new T.SphereGeometry(.32, 14, 10), c: '#ff5f3d', p: [0, 0, .42] }, { g: new T.SphereGeometry(.15, 10, 8), c: '#fff0b0', p: [0, 0, .66] }]);
    P.ring = pivot(0, 0, 0);
    add('r', Array.from({ length: 6 }, (_, i) => ({ g: oct(.28), c: '#2d4766', c2: '#8fc1cc', p: [Math.cos(i * 1.047) * 1.15, Math.sin(i * 1.047) * 1.15, 0], r: [0, 0, i * 1.047 - 1.57], s: [.55, 1.35, .5] })), P.ring);
  } else add('b', type === 'boneco'
    ? [{ g: new T.CylinderGeometry(.09, .12, 1.4, 6), c: '#6b4a45', p: [0, .7, 0] }, { g: new T.CylinderGeometry(.42, .34, .9, 9), c: '#c98f3e', c2: '#f0cf7a', p: [0, 1.35, 0] }, { g: ico(.3, 1), c: '#e8c069', p: [0, 2.05, 0] }, { g: new T.CylinderGeometry(.07, .07, 1.7, 6), c: '#6b4a45', p: [0, 1.5, 0], r: [0, 0, 1.57] }]
    : [{ g: ico(.7, 1), c: '#d9503f', c2: '#ffb35c' }, { g: new T.TorusGeometry(.95, .07, 5, 22), c: '#f2dfae', r: [1.57, 0, 0] }, { g: cone(.2, .5), c: '#f2dfae', p: [0, .85, 0] }, { g: cone(.2, .5), c: '#f2dfae', p: [0, -.85, 0], r: [Math.PI, 0, 0] }]);
  return P;
}

const gelo = ico(1);
const MAXATK = 2; // quantos inimigos podem atacar ao mesmo tempo
export class Enemy {
  constructor(type, x, y, z, o = {}) {
    Object.assign(this, { type, d: TYPES[type], alive: true, fogo: 0, brasa: 0, frio: 0, gelo: 0, aliado: 0, dono: null, yaw: 0, st: 'livre', t: rnd(1, 2.4), flash: 0, ph: rnd(9), side: Math.random() < .5 ? 1 : -1, boss: !!o.boss, home: V(x, y, z), tilt: 0, fase: rnd(6), ph0: rnd(9), dor: 0, dorL: 1, firme: 0 });
    const k = this.k = o.boss ? 1.9 : 1;
    this.name = o.boss ? (type === 'corvo' ? 'Rei dos corvos' : 'Golem ancião') : this.d.nome;
    this.max = this.hp = Math.round(this.d.hp * (o.boss ? 5 : 1) * (o.hp || 1)); this.r = this.d.r * k; this.pow = (o.pow || 1) * (o.boss ? 1.4 : 1);
    this.p = V(x, y, z); this.v = V(); this.c = V(); this.m = model(type); this.m.g.scale.setScalar(k); this.m.g.rotation.order = 'YXZ'; G.scene.add(this.m.g); this.place();
    burst(this.c, '#d9b8ff', 16, 7, .16, .6, 0);
  }
  place() { this.c.copy(this.p).y += this.d.cy * this.k; this.m.g.position.copy(this.p); }
  push(v) { this.p.add(v.multiplyScalar(this.boss ? .25 : 1)); }
  free() { return G.enemies.filter(e => e !== this && e.alive && (e.st === 'prepara' || e.st === 'ataca')).length < MAXATK; }
  // Rajada de vento: voa para trás e se machuca se bater numa pedra.
  gust(d, f) {
    this.hit(4, d); if (!this.alive) return;
    if (this.boss) { this.v.addScaledVector(d, f * .4); return; }
    this.v.copy(d).multiplyScalar(f).y += 5; this.st = 'solto'; this.t = 1.1;
  }
  stun(t) { if (!this.alive || this.d.treino) return; this.st = 'tonto'; this.t = this.boss ? t * .6 : t; this.v.multiplyScalar(-.3); }
  // ---------- estados das magias ----------
  congela(t) {
    if (!this.alive) return false; this.fogo = 0; if (this.boss) { this.frio = t * 1.5; return false; } this.gelo = t; this.v.set(0, 0, 0); this.jogado = false; if (this.st !== 'preso') this.st = 'gelado';
    this.bloco ??= new T.Mesh(gelo, new T.MeshBasicMaterial({ color: '#a9e2ff', transparent: true, opacity: .5, depthWrite: false })); this.bloco.scale.setScalar(this.r * 1.35 / this.k); if (this.d.malha) this.bloco.scale.y *= 1.4; this.bloco.position.y = this.d.cy; this.bloco.rotation.y = rnd(3); this.m.g.add(this.bloco); return true;
  }
  descongela() { if (!this.gelo) return; this.gelo = 0; if (this.st === 'gelado') { this.st = 'tonto'; this.t = .4; } if (this.bloco) { this.m.g.remove(this.bloco); this.bloco.material.dispose(); this.bloco = null; } if (this.alive) { burst(this.c, '#dff4ff', 18, 7, .15, .6, 10); snd('gelo'); } }
  // Dominada, a criatura mira nas outras. O alvo se passa pelo jogador para a mesma IA servir.
  rival() {
    let e = null, s = 70; for (const o of G.enemies) if (o !== this && o.alive && !(o.aliado > 0)) { const l = o.c.distanceTo(this.c) * (o.d.treino ? 1.5 : 1); if (l < s) { s = l; e = o; } }
    return e && { alvo: e, c: e.c, p: e.p, v: e.v, mode: 'hover', speed: 0, yaw: e.yaw, pitch: 0, act: null, hurt: dmg => { e.hit(dmg * 1.8, V().copy(e.c).sub(this.c).normalize(), { kb: 5 }); return 'acertou'; } };
  }
  atira(P, o) { if (P.alvo) { o.friendly = true; o.home = P.alvo; o.turn = 3; o.dmg *= 1.8; o.color = '#ff7ad9'; } shoot(o); }
  estados(dt) { // devolve true se o estado manda no corpo neste quadro
    if (this.fogo > 0) { this.fogo -= dt; if (Math.random() < .5) burst(V(rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1)).multiplyScalar(this.r * .7).add(this.c), Math.random() < .5 ? '#ff7a2e' : '#ffc94a', 1, 1, .2, .45, -6); if ((this.brasa -= dt) <= 0) { this.brasa = .5; this.hit(3, V(), { leve: true }); if (!this.alive) return true; } }
    if (this.aliado > 0) { this.aliado -= dt; if (Math.random() < .25) burst(V(0, this.r + .4, 0).add(this.c), '#ff7ad9', 1, 1.5, .1, .5, -1); if (this.aliado <= 0) { this.st = 'livre'; this.t = 1; burst(this.c, '#ff7ad9', 10, 4, .1, .5); } }
    if (this.frio > 0) { this.frio -= dt; if (Math.random() < .12) burst(this.c, '#dff4ff', 1, 2, .08, .5, 5); }
    if (this.st === 'erguido') { if (this.dono?.tk?.o !== this) { this.st = 'solto'; this.t = 1; return false; } this.v.set(0, 0, 0); this.tilt = Math.sin(G.time * 3) * .2; this.yaw += dt * 1.2; this.place(); this.draw(dt); return true; }
    if (this.gelo > 0 && this.st === 'gelado') {
      this.gelo = Math.max(1e-6, this.gelo - dt); const f = floorAt(this.p.x, this.p.z, this.p.y + 1, this.d.voa ? 0 : 1.4) + (this.d.voa ? this.r * .7 : 0);
      if (!this.d.treino && this.p.y > f) { this.v.y -= 22 * dt; this.p.y += this.v.y * dt; if (this.p.y <= f) { this.p.y = f; const v = -this.v.y; this.v.set(0, 0, 0); if (v > 9) { this.hit(Math.min(30, v), V()); return true; } } }
      if (this.gelo <= 1e-6) this.descongela(); this.place(); this.draw(dt); return true;
    }
    return false;
  }
  hit(dmg, dir, o = {}) {
    if (!this.alive) return;
    if (this.gelo && !o.leve) { dmg *= 1.6; this.descongela(); emit('quebra'); } // o golpe quebra o gelo e dói mais
    if (this.st === 'tonto') dmg *= 1.5;
    dmg = Math.round(dmg * (1 + Math.min(.5, G.combo * .015))); this.hp -= dmg; this.flash = o.leve ? .5 : 1; if (o.leve) { G.number(this.c, dmg); if (this.hp <= 0) this.die(); return; } G.combo++; G.comboT = 3;
    if (this.d.malha) { enfurece(this); doiOgro(this, dir, dmg); this.firme += dmg; } G.number(this.c, dmg, dmg > 28); snd('bate'); burst(this.c, '#fff3c9', 7, 8, .11, .35); burst(this.c, '#7ff0d4', 5, 6, .09, .4);
    if (this.hp <= 0) return this.die();
    const heavy = this.boss ? .15 : this.d.treino ? .4 : 1;
    if (o.launch && !this.boss) { this.v.set(dir.x * 1.5, o.launch, dir.z * 1.5); this.st = 'solto'; this.t = 1.5; }
    else if (o.spike && !this.boss) { this.v.set(dir.x * 3, -38, dir.z * 3); this.st = 'solto'; this.t = 1.6; }
    else if (o.hang && this.st === 'solto') { this.v.set(0, 4, 0); this.t = 1.3; }
    else {
      this.v.addScaledVector(dir, (o.kb || 2.5) * heavy);
      if (!this.boss && !this.d.treino && !['solto', 'tonto'].includes(this.st) && (this.d.malha ? this.firme > 45 : this.type !== 'golem' || o.kb)) { this.firme = 0; this.st = 'abalado'; this.t = .35; }
    }
  }
  die() {
    if (this.d.malha) { this.alive = false; this.gelo = 0; if (this.bloco) { this.m.g.remove(this.bloco); this.bloco.material.dispose(); this.bloco = null; } derruba(this); emit('abate'); burst(this.c, '#fff3c9', 14, 8, .14, .5); } else {
    this.remove(); snd('morre'); emit('abate'); burst(this.c, '#c79bff', 26, 10, .2, .8, 2); burst(this.c, '#ffe08a', 12, 6, .13, .9, -2); wave(this.c, '#fff', this.r * 4, .4, G.camera.quaternion); }
    if (!this.d.treino) G.ganhaXp?.(this.boss ? 150 : this.d.xp);
    G.player.hp = Math.min(100, G.player.hp + 6); G.player.gain(8);
  }
  remove() { this.alive = false; this.descongela(); G.scene.remove(this.m.g); this.m.mat.dispose(); this.m.glow?.dispose(); this.m.solta?.(); }

  warn(t) { this.st = 'prepara'; this.t = t; snd('alerta'); }
  update(dt) {
    if (this.estados(dt)) { this.flash = Math.max(0, this.flash - dt * 7); return; } if (this.frio > 0 && this.st !== 'solto') dt *= .42;
    const P = G.player, A = this.aliado > 0 ? this.rival() : P, to = V().copy((A || P).c).sub(this.c), dist = to.length(), flat = Math.hypot(to.x, to.z), y = yawOf(to);
    this.t -= dt; this.flash = Math.max(0, this.flash - dt * 7); this.ph += dt;
    if (this.st === 'preso') {
      if (P.preso !== this || this.t <= 0) { this.st = 'tonto'; this.t = .3; this.v.set(0, 0, 0); }
      else { this.p.copy(P.c).addScaledVector(fwd(P.yaw, P.mode === 'fly' ? P.pitch : 0), this.r + .75).y -= this.d.cy * this.k + (P.mode === 'fly' ? .5 : 0); this.yaw = P.yaw + Math.PI; this.tilt = Math.sin(G.time * 18) * .12; this.place(); this.draw(dt); return; }
    }
    if (this.st === 'solto') {
      this.v.y -= 15 * dt; this.p.addScaledVector(this.v, dt); this.tilt = this.d.malha ? Math.max(-1.35, this.tilt - dt * 4) : this.tilt + dt * 9;
      if (this.jogado) for (const e of G.enemies) if (e !== this && e.alive && e.c.distanceTo(this.c) < e.r + this.r + .4) { this.jogado = false; const d = this.v.clone().normalize(); G.stop = .1; G.shake = .4; e.hit(26, d, { kb: 14 }); this.v.multiplyScalar(-.25); this.hit(22, d); if (!this.alive) return; break; }
      const f = floorAt(this.p.x, this.p.z, this.p.y + 1, this.d.voa ? 0 : 1.4) + (this.d.voa ? this.r * .7 : 0);
      if (this.p.y <= f) {
        const v = this.v.y; this.p.y = f; this.v.set(0, 0, 0); this.st = 'tonto'; this.t = .6; const forte = v < -20 || this.jogado; this.jogado = false;
        if (forte) {
          this.t = 1.1; burst(this.p, '#d9c79c', 18, 9, .2, .6, 12); wave(V(this.p.x, f + .1, this.p.z), '#fff2c4', 4, .4); snd('meteoro'); G.shake = Math.max(G.shake, .35);
          this.hit(Math.max(14, -v * .5), V()); if (!this.alive) return;
        }
      } else if (this.t <= 0 && this.d.voa) { this.st = 'livre'; this.t = .8; this.jogado = false; }
    } else if (this.d.treino) {
      this.v.multiplyScalar(Math.exp(-3 * dt)); this.p.addScaledVector(this.v, dt);
      if (this.t < -.3) { this.p.lerp(this.home, 1 - Math.exp(-2 * dt)); this.st = 'livre'; }
    } else if (P.dead) { this.v.multiplyScalar(Math.exp(-3 * dt)); this.p.addScaledVector(this.v, dt); }
    else if (this.st === 'tonto' || this.st === 'abalado') this.rest(dt);
    else if (A) this[this.type](dt, A, to, dist, flat, y); else { this.st = 'livre'; this.rest(dt); this.t = .5; }
    if (this.st !== 'solto') this.tilt = damp(this.tilt % 6.283, 0, 8, dt);
    const far = Math.hypot(this.p.x, this.p.z); if (far > 115 && !this.d.treino) { const k = 1 - 9 * dt / far; this.p.x *= k; this.p.z *= k; } // puxa a luta de volta ao vale
    if (collide(this.p, this.r * .8) && this.st === 'solto' && Math.hypot(this.v.x, this.v.z) > 9) {
      this.v.multiplyScalar(-.2); this.jogado = false; this.st = 'tonto'; this.t = 1.2; burst(this.c, '#b9aecb', 18, 9, .2, .6, 12); snd('meteoro'); G.shake = Math.max(G.shake, .35); emit('parede'); this.hit(24, V()); if (!this.alive) return;
    }
    if (this.d.voa && !['solto', 'tonto'].includes(this.st)) this.p.y = Math.max(this.p.y, floorAt(this.p.x, this.p.z, this.p.y) + this.r + .6);
    if (this.d.voa && !this.d.treino) { const t = Math.max(P.teto, P.p.y) + 2; if (this.p.y > t) this.p.y = damp(this.p.y, t, 3, dt); } // nunca foge para onde ela ainda não alcança
    this.place(); this.draw(dt, P);
  }
  rest(dt) {
    this.v.multiplyScalar(Math.exp(-4 * dt)); if (this.d.voa && this.st === 'tonto') this.v.y -= 6 * dt; this.p.addScaledVector(this.v, dt);
    this.p.y = this.d.voa ? Math.max(this.p.y, floorAt(this.p.x, this.p.z, this.p.y) + this.r * .7) : floorAt(this.p.x, this.p.z, this.p.y + 1, this.d.voa ? 0 : 1.4);
    if (this.t <= 0) { this.st = 'livre'; this.t = rnd(.6, 1.4); }
  }

  // De perto esmaga o chão, de longe ou contra quem voa arremessa pedras.
  golem(dt, P, to, dist, flat, y) {
    const reach = 4.4 * this.k, high = to.y - .5 > 3.5 * this.k; let go = 0;
    if (this.st === 'livre') {
      this.yaw = dampAng(this.yaw, y, 4, dt);
      if (!high && flat < reach * .75) { if (this.t <= 0 && this.free()) { this.kind = 'soco'; this.warn(.8); } } else if (flat > 2.5) go = this.boss ? 4.5 : 3.6;
      if (this.t <= 0 && (high || flat > 13) && dist < 60 && this.free()) { this.kind = 'pedra'; this.warn(1); }
    } else if (this.st === 'prepara') {
      this.yaw = dampAng(this.yaw, y, this.kind === 'pedra' ? 6 : 2, dt);
      if (this.t <= 0) {
        this.st = 'ataca'; this.t = .5;
        if (this.kind === 'soco') {
          const p = V().copy(this.p).addScaledVector(fwd(this.yaw), 1.6 * this.k); p.y += .15; wave(p, '#ff9a4a', reach, .45); burst(p, '#c9b79a', 22, 9, .2, .6, 12); snd('meteoro'); G.shake = Math.max(G.shake, .3);
          if (Math.hypot(P.p.x - p.x, P.p.z - p.z) < reach && P.p.y - this.p.y < 3 * this.k) P.hurt(18 * this.pow, this.c, this);
        } else {
          const from = V().copy(this.c); from.y += 1.6 * this.k; const s = 32, lead = V().copy(P.c).addScaledVector(P.v, from.distanceTo(P.c) / s * .75);
          this.atira(P, { v: lead.sub(from).normalize().multiplyScalar(s), p: from, dmg: 14 * this.pow, src: this, color: '#8d8296', size: .55 * this.k, home: P, turn: .5, rock: true });
        }
      }
    } else if (this.t <= 0) { this.st = 'livre'; this.t = rnd(1.4, 2.6) / (this.boss ? 1.5 : 1); }
    const f = fwd(this.yaw); this.v.set(damp(this.v.x, f.x * go, 6, dt), 0, damp(this.v.z, f.z * go, 6, dt));
    this.p.addScaledVector(this.v, dt); const fl = floorAt(this.p.x, this.p.z, this.p.y + 1, this.d.voa ? 0 : 1.4); this.p.y = this.p.y > fl + .2 ? Math.max(fl, this.p.y - 20 * dt) : fl;
  }

  ogro(dt, P, to, dist, flat, y) { pensaOgro(this, dt, P, to, dist, flat, y); }

  // Persegue pelo ar, avisa e mergulha em linha: dá para esquivar com tonneau ou looping.
  corvo(dt, P, to, dist, flat, y) {
    const w = V();
    if (this.st === 'livre') {
      const chase = P.mode === 'fly', a = this.ph * .5 * this.side + this.side;
      if (chase) w.copy(P.c).addScaledVector(fwd(P.yaw), -11).addScaledVector(right(P.yaw), this.side * 4).y += 2; else w.copy(P.c).add(V(Math.sin(a) * 13, 4 + Math.sin(this.ph) * 2, Math.cos(a) * 13));
      w.sub(this.c); const l = w.length(); this.cansa = Math.max(0, (this.cansa || 0) - dt); // depois do bote fica lento: é a hora de chegar perto
      w.multiplyScalar(Math.min(l * 1.6, this.cansa ? 2 : chase ? P.speed + 6 : 11) / (l || 1));
      this.v.lerp(w, 1 - Math.exp(-2.6 * dt)); if (this.t <= 0 && dist < 24 && this.free()) this.warn(this.boss ? .5 : .65);
    } else if (this.st === 'prepara') {
      w.copy(P.v).multiplyScalar(.95).addScaledVector(to, dist < 9 ? -.5 : dist > 15 ? .8 : 0); this.v.lerp(w, 1 - Math.exp(-5 * dt));
      if (this.t <= 0) { this.st = 'ataca'; this.t = 1; this.done = false; this.dir = to.clone().normalize(); this.sp = Math.max(24, P.v.length() + 12); snd('esquiva'); }
    } else {
      if (dist > 4 && !this.done && P.act?.k !== 'manobra') this.dir.lerp(to.clone().normalize(), 1 - Math.exp(-3.2 * dt)).normalize();
      this.v.copy(this.dir).multiplyScalar(this.sp);
      if (!this.done && dist < this.r + 1.25) { this.done = true; this.t = Math.min(this.t, .35); if (P.hurt(13 * this.pow, this.c, this) === 'aparou') return; }
      if (this.t <= 0) { this.st = 'livre'; this.t = rnd(2.2, 3.6) / (this.boss ? 1.8 : 1); this.side *= -1; this.cansa = this.boss ? .7 : 1.4; this.v.multiplyScalar(.15); }
    }
    this.p.addScaledVector(this.v, dt);
    this.yaw = dampAng(this.yaw, this.st !== 'prepara' && this.v.length() > 3 ? yawOf(this.v) : y, 9, dt);
  }

  // Mantém distância e solta rajadas de três tiros.
  olho(dt, P, to, dist, flat, y) {
    const w = right(y).multiplyScalar(this.side * 4.5).addScaledVector(to, dist > 26 ? .5 : dist < 13 ? -.8 : 0); w.y += (P.c.y + 3 - this.c.y) * .7; const max = dist < 13 ? 5.5 : 14; if (w.length() > max) w.setLength(max);
    this.v.lerp(w, 1 - Math.exp(-2 * dt)); this.p.addScaledVector(this.v, dt); this.yaw = dampAng(this.yaw, y, 7, dt);
    if (this.st === 'livre') { if (this.t <= 0 && dist < 48 && this.free()) { this.warn(.75); this.n = 3; } }
    else if (this.t <= 0) {
      if (this.n-- > 0) {
        this.st = 'ataca'; this.t = .24; const s = 23, d = V().copy(P.c).addScaledVector(P.v, dist / s * .55).sub(this.c).normalize();
        this.atira(P, { p: V().copy(this.c).addScaledVector(d, 1), v: d.multiplyScalar(s + P.v.length() * .4), dmg: 8 * this.pow, src: this, color: '#ff6b45', size: .32, home: P, turn: 1 });
      } else { this.st = 'livre'; this.t = rnd(2, 3.4); if (Math.random() < .5) this.side *= -1; }
    }
  }

  draw(dt) {
    const m = this.m, prep = this.st === 'prepara', w = prep ? (.35 + Math.sin(G.time * 30) * .3) * (this.d.malha ? .55 : 1) : 0, k = 1 - Math.exp(-10 * dt);
    const fl = this.flash * (this.d.malha ? .32 : 1); m.mat.emissive.setRGB(fl * .9 + w, fl * .9 + w * .12, fl * .8); this.danger = (prep || this.st === 'ataca') && !(this.aliado > 0);
    if (this.aliado > 0) { m.mat.emissive.r += .28; m.mat.emissive.b += .22; } if (this.gelo || this.frio > 0) { m.mat.emissive.g += .12; m.mat.emissive.b += .32; } if (this.fogo > 0) { m.mat.emissive.r += .3 + Math.sin(G.time * 20) * .1; m.mat.emissive.g += .08; }
    m.g.rotation.set(this.tilt, this.type === 'balao' ? this.ph : this.yaw, this.st === 'tonto' ? Math.sin(G.time * 10) * .15 : 0);
    if (this.d.malha) desenhaOgro(this, dt); else if (this.type === 'golem') {
      const s = Math.sin(this.ph * 5) * clamp(Math.hypot(this.v.x, this.v.z) / 3, 0, 1); m.lL.rotation.x = s * .6; m.lR.rotation.x = -s * .6;
      let a = s * .4, b = -a, tx = .08;
      if (prep) { a = b = -2.8; tx = -.35; } if (this.st === 'ataca') { a = b = this.kind === 'soco' ? -.5 : -1.2; tx = .6; } if (this.st === 'tonto') { a = b = .3; tx = .5; }
      const q = this.st === 'ataca' ? 1 - Math.exp(-28 * dt) : k * .7; for (const [j, v] of [[m.aL, a], [m.aR, b], [m.torso, tx]]) j.rotation.x += (v - j.rotation.x) * q;
    } else if (this.type === 'corvo') {
      const f = this.st === 'ataca' ? .1 : Math.sin(this.ph * (prep ? 16 : 8)), sw = this.st === 'ataca' ? .75 : .05, q = Math.min(1, k * 2);
      for (const [a, b] of [m.wL, m.wR]) { a.rotation.z += (f * .6 + .1 - a.rotation.z) * q; a.rotation.y += (sw - a.rotation.y) * k; b.rotation.z += (f * .5 - .1 - b.rotation.z) * q; b.rotation.y += (sw * .8 - b.rotation.y) * k; }
      if (this.st !== 'solto') m.g.rotation.x = -clamp(pitchOf(this.v), -.9, .9) * clamp(this.v.length() / 10, 0, 1) - (prep ? .5 : 0);
      if (this.st === 'ataca') burst(this.c, '#a35bff', 1, 1, .22, .4, 0);
    } else if (this.type === 'olho') m.ring.rotation.z += dt * (prep ? 12 : 1.6);
  }
}

const shots = [], shotGeo = oct(1), rockShot = ico(1), bolaShot = ico(1, 1);
export function shoot(o) {
  o.m = new T.Mesh(o.rock ? rockShot : o.bola ? bolaShot : shotGeo, o.rock ? new T.MeshLambertMaterial({ color: o.color, flatShading: true }) : new T.MeshBasicMaterial({ color: o.color }));
  o.m.scale.set(o.size, o.size, o.size * (o.rock || o.bola ? 1 : 2.4)); o.m.position.copy(o.p); G.scene.add(o.m); o.life = 3.2; shots.push(o);
}
// Vento devolve os tiros que estão no cone à frente.
export function blowShots(c, d) {
  let n = 0; const q = V();
  for (const o of shots) { q.copy(o.p).sub(c); const l = q.length(); if (!o.friendly && l < 13 && q.dot(d) / l > .45) { n++; o.friendly = true; o.home = o.src; o.turn = 5; o.v.copy(d).multiplyScalar(36); o.dmg = 20; o.life = 3; o.color = '#c5fff0'; o.m.material.color.set(o.color); } }
  return n;
}
const D = V();
export function updateShots(dt) {
  atualizaCaidos(dt);
  for (let i = shots.length - 1; i >= 0; i--) {
    const o = shots[i], P = G.player, s = o.v.length(); o.life -= dt;
    if (o.home && (o.home === P ? P.act?.k !== 'manobra' : o.home.alive)) { D.copy(o.home.c).sub(o.p).normalize(); if (o.friendly || D.dot(o.v) > 0) o.v.addScaledVector(D, s * o.turn * dt).setLength(s); }
    o.p.addScaledVector(o.v, dt); o.m.position.copy(o.p); o.m.lookAt(D.copy(o.p).add(o.v)); if (o.rock) o.m.rotateZ(G.time * 6);
    if (o.bola || Math.random() < .5) burst(o.p, o.color, 1, 1, o.size * .55, .3, o.bola ? -4 : 0);
    let end = o.life <= 0 || o.p.y < floorAt(o.p.x, o.p.z, o.p.y) || Math.hypot(o.p.x, o.p.z) > LIMIT + 30;
    if (o.friendly) { for (const e of G.enemies) if (e.alive && e !== P.preso && e !== o.src && !(e.aliado > 0) && !o.seen?.has(e) && e.c.distanceTo(o.p) < e.r + .7 + o.size) { o.seen?.add(e); if (o.seen) { G.stop = .06; o.home = null; } if (o.toca) o.toca(e, o); else e.hit(o.dmg, o.v.clone().normalize(), { kb: o.seen ? 10 : 0 }); P.gain(3); if (!o.seen) { end = true; break; } } }
    else if (o.p.distanceTo(P.c) < o.size + .85) {
      const r = P.hurt(o.dmg, o.p, null);
      if (r === 'aparou') { o.friendly = true; o.home = o.src; o.turn = 9; o.v.multiplyScalar(-1.9); o.dmg = 28; o.life = 3; o.color = '#ffe08a'; o.m.material.color.set(o.color); }
      else if (r !== 'esquivou') end = true;
    }
    if (end) { o.fim?.(o); burst(o.p, o.color, 6, 5, .1, .3); G.scene.remove(o.m); o.m.material.dispose(); shots.splice(i, 1); }
  }
}
export function clearAll() { limpaCaidos(); for (const e of G.enemies) if (e.alive) e.remove(); G.enemies = []; for (const o of shots) G.scene.remove(o.m); shots.length = 0; }
