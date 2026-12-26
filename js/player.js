// Mecânica da elfa: chão, salto, pairar, voo, acrobacias e golpes.
import { T, G, V, emit, clamp, lerp, damp, dampAng, angDiff, fwd, right, yawOf, pitchOf } from './core.js';
import { I } from './input.js';
import { makeHero, POSES, SLASH } from './hero.js';
import { floorAt, collide, rings, WATER } from './world.js';
import { burst, wave, snd, buzz, Trail } from './fx.js';
import { shoot } from './enemies.js';

const UP = V(0, 1, 0), PI2 = Math.PI * 2;
// s: desenho do corte, hit: momento do dano, end: fim do golpe, d: dano
const GROUND = [{ s: 'dir', hit: .15, end: .38, d: 9 }, { s: 'esq', hit: .14, end: .36, d: 10 }, { s: 'cima', hit: .24, end: .58, d: 18, kb: 12 }];
const AIR = [{ s: 'dir', hit: .13, end: .34, d: 8 }, { s: 'esq', hit: .13, end: .32, d: 8 }, { s: 'dir', hit: .2, end: .44, d: 12, giro: true }, { s: 'cima', hit: .24, end: .56, d: 16, spike: true }];
const COST = { rola: 12, tonneau: 14, looping: 24, reversao: 20, mortal: 14, surto: 14 };
const VEL = { calma: .8, media: 1, rapida: 1.35 };
// Batida de asa: desce rápido e com força (1 a -1), sobe mais devagar.
const DOWN = .36;
const stroke = p => { p -= Math.floor(p); return p < DOWN ? Math.cos(p / DOWN * Math.PI) : -Math.cos((p - DOWN) / (1 - DOWN) * Math.PI); };
const armOnly = ({ chest, armR, elbowR, handR }) => ({ chest, armR, elbowR, handR });

export class Player {
  constructor(scene) {
    this.h = makeHero(scene); this.p = V(); this.v = V(); this.c = V();
    this.swordTrail = new Trail(scene, '#b8fff0', 14, .85);
    this.tips = [new Trail(scene, '#ffffff', 26, .55), new Trail(scene, '#ffffff', 26, .55)];
    this.blob = new T.Mesh(new T.CircleGeometry(.62, 20), new T.MeshBasicMaterial({ color: '#18202e', transparent: true, opacity: .4, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; scene.add(this.blob);
    this.reset();
  }
  reset() {
    this.p.set(0, floorAt(0, -8), -8); this.v.set(0, 0, 0);
    Object.assign(this, { mode: 'ground', yaw: 0, pitch: 0, roll: 0, speed: 0, spinX: 0, spinY: 0, spinZ: 0, drop: 0, leanX: 0, act: null, hp: 100, fol: 100, foco: 0, inv: 0, guard: 0, buf: 0, ph: 0, flap: 0, folWait: 0, lock: null, shootT: 0, dead: false, walked: 0, atkHeld: false, asaT: 0, alt: 0, turn: 0, stall: 0, queda: 0, beepT: 0, flare: false, wp: 0, amp: 0, bob: 0 });
    this.c.copy(this.p).y += 1;
  }
  get max() { return 34 * (VEL[G.opt.vel] || 1); }
  get air() { return this.mode !== 'ground'; }
  spend(n) { if (this.fol < n) { G.toast('Sem fôlego', 'ruim'); return false; } this.fol -= n; this.folWait = .6; return true; }
  stickDir() { return fwd(G.cam.yaw).multiplyScalar(I.sy).addScaledVector(right(G.cam.yaw), I.sx); }
  faceTo(o) { return yawOf(V().copy(o.c).sub(this.c)); }
  // Alvo travado ou o melhor candidato à frente.
  target(range = 9, wide = false) {
    if (this.lock?.alive) { const d = V().copy(this.lock.c).sub(this.c), l = d.length(); return l < range && (this.mode !== 'fly' || wide || d.dot(fwd(this.yaw)) > -.2 * l) ? this.lock : null; }
    let best = null, score = 1e9; const f = fwd(this.mode !== 'fly' && (I.sx || I.sy) ? yawOf(this.stickDir()) : this.yaw), d = V();
    for (const e of G.enemies) {
      if (!e.alive) continue;
      d.copy(e.c).sub(this.c); const l = d.length(), dot = d.dot(f) / (l || 1);
      if (l < range && (wide || dot > .1 || l < 4)) { const s = l * (1.5 - dot * .5); if (s < score) { score = s; best = e; } }
    }
    return best;
  }
  setMode(m) {
    this.flare = false; if (m === this.mode) return;
    this.stall = this.queda = this.turn = 0;
    if (m === 'fly') {
      const l = this.v.length(); this.speed = clamp(l, 11, 22);
      if (Math.hypot(this.v.x, this.v.z) > 4) this.yaw = yawOf(this.v);
      this.pitch = l > 5 ? clamp(pitchOf(this.v), -.6, .8) : 0; emit('voo');
    }
    this.mode = m;
  }

  input() {
    for (const [k, b, x] of I.queue.splice(0)) {
      if (b === 'ataque') this.atkHeld = k === 'down';
      if (this.dead) continue;
      const busy = this.act && !['pouso', 'rasante'].includes(this.act.k);
      if (k === 'swipe') this.dodge(x);
      else if (k === 'up') {
        if (b === 'guarda') this.guard = 0;
        if (b === 'esquiva' && !x) this.dodge(null);
        if (b === 'asa' && this.mode === 'ground' && !busy && this.asaT < .24) { this.v.y = 9.5; this.p.y += .05; this.setMode('fall'); snd('asa'); }
      } else if (b === 'ataque') this.buf = .28;
      else if (b === 'guarda') this.guard = 1e-6;
      else if (b === 'flecha') { if (!busy && !this.shootT) this.arrow(); }
      else if (b === 'alvo') this.toggleLock();
      else if (b === 'especial') { if (this.foco >= 100 && (!busy || this.act.k === 'golpe')) this.start({ k: 'vendaval', dur: 1.3, tick: 0 }); }
      else if (b === 'asa') {
        this.asaT = 0; this.flare = false;
        if (this.mode === 'fall' && !busy) { this.setMode('hover'); this.v.y = Math.max(this.v.y, 6); this.beat(); }
        else if (this.mode === 'fly' && !busy && this.fol > 6) { this.fol -= 6; this.folWait = .4; this.speed = Math.min(this.max, this.speed + 6); this.stall = this.queda = 0; this.beat(); burst(V().copy(this.c).addScaledVector(this.v, -.06), '#e9fff8', 9, 5, .09, .4, 0); }
      } else if (b === 'voo' && !busy) {
        if (this.mode === 'fly') { this.setMode('hover'); this.v.multiplyScalar(.45); this.beat(); }
        else if (this.mode === 'ground') {
          if (this.spend(10)) { this.v.copy(fwd(this.yaw)).multiplyScalar(12).y = 9; this.p.y += .6; this.setMode('fly'); emit('decola'); this.beat(true); }
        } else {
          const s = this.stickDir(); if (s.length() > .3) this.v.copy(s).multiplyScalar(13); else if (Math.hypot(this.v.x, this.v.z) < 8) this.v.copy(fwd(this.yaw)).multiplyScalar(12).y = 2;
          this.setMode('fly'); this.beat();
        }
      }
    }
  }
  beat(big) { this.flap = 1; snd('asa'); wave(this.c, '#ffffff', big ? 4 : 2, .35, this.h.root.quaternion); }
  toggleLock() {
    if (this.lock) { this.lock = null; return; }
    let best = null, score = 1e9; const f = fwd(G.cam.yaw, -G.cam.pitch), d = V();
    for (const e of G.enemies) if (e.alive) { d.copy(e.c).sub(this.c); const l = d.length() || .1, s = l * (1.6 - d.dot(f) / l); if (l < 90 && s < score) { score = s; best = e; } }
    this.lock = best; if (!best) G.toast('Nenhum alvo por perto');
  }
  start(a) { this.act = { t: 0, ...a }; this.spinX = this.spinY = this.spinZ = 0; return this.act; }

  // Esquiva: toque usa o direcional, deslizar escolhe a manobra.
  dodge(dir) {
    if (this.dead || (this.act && ['manobra', 'vendaval', 'dor', 'mergulho'].includes(this.act.k))) return;
    let side = dir === 'dir' ? 1 : dir === 'esq' ? -1 : 0;
    const go = (nome, o) => {
      if (!this.spend(COST[nome])) return false;
      snd('esquiva'); buzz(12); this.guard = 0; this.buf = 0; this.flap = 1; this.start({ k: 'manobra', nome, side, dir, ...o }); emit(nome); return true;
    };
    if (this.mode === 'fly') {
      if (dir === 'cima') return go('looping', { dur: 1.35, p0: this.pitch, sp: Math.max(19, this.speed), i: [.04, .8] });
      if (dir === 'baixo') return go('reversao', { dur: .9, p0: this.pitch, sp: Math.max(16, this.speed), i: [.04, .6] });
      return go('tonneau', { dur: .62, side: side || (I.sx < -.2 ? -1 : 1), i: [.02, .5] });
    }
    const face = this.lock?.alive ? this.faceTo(this.lock) : G.cam.yaw, s = this.stickDir(), moving = s.length() > .2;
    if (this.mode === 'ground') {
      if (dir === 'cima' || dir === 'baixo') {
        const up = dir === 'cima'; if (up || this.lock) this.yaw = face;
        const v = fwd(this.yaw).multiplyScalar(up ? 11 : -9); v.y = up ? 8.5 : 12;
        if (go('mortal', { dur: .68, s: up ? 1 : -1, v, i: [.02, .48] })) this.mode = 'fall';
        return;
      }
      if (side) return go('rola', { dur: .52, estrela: true, v: right(face).multiplyScalar(side * 14), i: [.02, .36] });
      const v = moving ? s.normalize().multiplyScalar(14.5) : fwd(this.yaw).multiplyScalar(-11);
      if (moving) this.yaw = yawOf(v);
      return go('rola', { dur: .5, v, back: !moving, i: [.02, .36] });
    }
    let v;
    if (dir === 'cima' || dir === 'baixo') v = V(0, dir === 'cima' ? 19 : -19, 0).add(s.multiplyScalar(6));
    else if (side) v = right(face).multiplyScalar(side * 21);
    else { side = I.sx < -.2 ? -1 : 1; v = moving ? s.normalize().multiplyScalar(21) : fwd(this.yaw).multiplyScalar(-22); }
    if (go('surto', { dur: .48, side, v, i: [.02, .38] })) this.setMode('hover');
  }

  arrow() {
    if (!this.spend(8)) return;
    const t = this.target(70), d = t ? V().copy(t.c).sub(this.c).normalize() : fwd(this.yaw, this.mode === 'fly' ? this.pitch : 0);
    if (this.mode !== 'fly') this.yaw = yawOf(d);
    shoot({ p: V().copy(this.c).addScaledVector(d, 1).add(V(0, .3, 0)), v: d.multiplyScalar(48 + (this.mode === 'fly' ? this.speed * .5 : 0)), dmg: 9, friendly: true, home: t, turn: 7, color: '#9dffe0', size: .2 });
    this.shootT = .3; snd('flecha'); emit('flecha');
  }

  attack() {
    const a = this.act;
    if (a && !(a.k === 'golpe' && a.t > a.m.hit + .05)) return;
    this.buf = 0; this.guard = 0;
    if (this.mode === 'fly') {
      const t = this.target(28);
      if (this.pitch < -.75 && !t) return this.meteor();
      this.start({ k: 'rasante', dur: t ? .95 : .4, alvo: t, sp: t ? Math.max(this.speed + 6, 24) : this.speed, seen: new Set() }); snd('corte'); return;
    }
    if (this.mode === 'fall') this.setMode('hover');
    const list = this.air ? AIR : GROUND, n = a && a.air === this.air ? (a.n + 1) % list.length : 0, t = this.target(this.air ? 12 : 8), m = list[n];
    if (t) this.yaw = this.faceTo(t); else if (Math.hypot(I.sx, I.sy) > .3) this.yaw = yawOf(this.stickDir());
    this.start({ k: 'golpe', n, m, alvo: t, air: this.air, dur: m.end }); snd('corte');
  }
  meteor() { const t = this.target(34, true); this.start({ k: 'mergulho', dur: 9, y0: this.p.y, alvo: t, seen: new Set() }); this.setMode('hover'); this.beat(true); }

  strike(range, dmg, o = {}, seen) {
    const f = fwd(this.yaw), d = V(); let n = 0;
    for (const e of [...G.enemies]) {
      if (!e.alive || seen?.has(e)) continue;
      d.copy(e.c).sub(this.c); const l = d.length();
      if (l > range + e.r || (!o.around && l > e.r + .8 && d.dot(f) / l < -.1)) continue;
      seen?.add(e); n++; e.hit(dmg, o.dir || f, o); this.gain(4);
    }
    if (n) { G.stop = Math.max(G.stop, o.stop ?? .055); G.shake = Math.max(G.shake, .12 + dmg * .008); buzz(20); }
    return n;
  }
  gain(n) { this.foco = Math.min(100, this.foco + n); }

  // Dano recebido. Devolve: esquivou, aparou, bloqueou, acertou ou nada.
  hurt(dmg, from, src) {
    const a = this.act;
    if (this.dead || G.mode === 'menu') return 'nada';
    if (a?.k === 'manobra' && a.t >= a.i[0] && a.t <= a.i[1]) {
      if (!a.perfeita && a.t < .45) {
        a.perfeita = true; G.slow = 1.7; this.gain(22); this.fol = Math.min(100, this.fol + 25); snd('perfeita'); G.toast('Esquiva perfeita!', 'bom'); emit('perfeita');
        wave(this.c, '#8dffe4', 7, .6, G.camera.quaternion);
      }
      return 'esquivou';
    }
    if (this.inv > 0 || ['vendaval', 'mergulho'].includes(a?.k) || (a?.k === 'rasante' && a.alvo)) return 'nada';
    const d = V().copy(this.c).sub(from).setY(0).normalize();
    if (this.guard > 0) {
      if (this.mode !== 'fly') this.yaw = yawOf(d) + Math.PI;
      if (this.guard < .24) {
        G.stop = .1; G.shake = .3; this.gain(18); this.fol = Math.min(100, this.fol + 15); this.guard = .1; snd('apara'); buzz(35); G.toast('Aparou!', 'bom'); emit('apara');
        burst(V().copy(this.c).addScaledVector(d, -.8), '#ffe9a0', 18, 9, .1, .4); src?.stun(1.8); return 'aparou';
      }
      this.fol = Math.max(0, this.fol - 12); this.hp = Math.max(1, this.hp - dmg * .25); snd('apara'); this.v.addScaledVector(d, 5); burst(this.c, '#ffe9a0', 6, 5, .08, .3);
      return 'bloqueou';
    }
    this.hp -= dmg; this.inv = .8; G.shake = .5; G.combo = 0; snd('dor'); buzz(60); G.flash?.(); burst(this.c, '#ff6a5e', 12, 6, .1, .5);
    if (this.mode === 'fly') this.setMode('hover');
    this.pitch = 0; this.start({ k: 'dor', dur: .38 }); this.v.copy(d).multiplyScalar(9); if (this.air) this.v.y = -2;
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.act = null; this.lock = null; this.guard = 0; if (this.air) this.setMode('fall'); G.onDeath?.(); }
    return 'acertou';
  }

  land(hard) {
    if (this.mode === 'hover' && !this.dead) { emit('pousa'); snd('passo'); }
    this.mode = 'ground'; this.pitch = 0; this.flare = false;
    burst(V(this.p.x, this.p.y + .1, this.p.z), '#e9dcc0', hard ? 14 : 6, hard ? 6 : 3, .12, .5, 3);
    if (hard && !this.act) this.start({ k: 'pouso', dur: .28 });
  }

  update(dt) {
    this.input();
    const st = Math.min(1, Math.hypot(I.sx, I.sy)), held = !!I.held.asa, drag = I.drag.asa || 0;
    this.inv = Math.max(0, this.inv - dt); this.shootT = Math.max(0, this.shootT - dt); this.flap = Math.max(0, this.flap - dt * 2);
    if (this.guard > 0) this.guard += dt;
    if (held) this.asaT += dt;
    this.folWait -= dt; if (this.folWait <= 0) this.fol = Math.min(100, this.fol + dt * (this.mode === 'ground' ? 30 : this.guard ? 6 : 15));
    if (this.lock && !this.lock.alive) { this.lock = null; this.lock = this.target(45, true); }
    if (this.buf > 0 && !this.dead) { this.attack(); this.buf -= dt; }

    const a = this.act;
    if (a) {
      a.t += dt; this.runAct(a, dt);
      if (this.act === a && a.t >= a.dur) { this.finish(a); this.act = null; this.spinX = this.spinY = this.spinZ = 0; }
    }
    if (!this.act || this.act.k === 'pouso') this.move(dt, st, held, drag);

    const x0 = this.p.x, z0 = this.p.z, y0 = this.p.y;
    this.p.addScaledVector(this.v, dt);
    if (collide(this.p) && this.mode === 'fly' && !this.act) this.speed = damp(this.speed, 11, 5, dt);
    const fl = floorAt(this.p.x, this.p.z, Math.max(this.p.y, y0));
    if (this.mode === 'ground') {
      this.walked += Math.hypot(this.p.x - x0, this.p.z - z0); if (this.walked > 8) { emit('anda'); this.walked = -1e9; }
      if (this.p.y - fl > 1.1) this.setMode('fall'); else this.p.y = fl;
      this.v.y = 0;
    } else if (this.mode === 'fly') {
      // Voo rasante: roça o chão sem cair.
      if (this.p.y < fl + .5) {
        this.p.y = fl + .5; if (this.act?.k !== 'manobra') this.pitch = Math.max(this.pitch, 0); if (Math.random() < .5) burst(this.p, fl <= WATER ? '#d5fbff' : '#d8cf9a', 1, 3, .1, .4, 4);
      }
    } else if (this.p.y <= fl) {
      const vy = this.v.y; this.p.y = fl;
      if (this.act?.k === 'mergulho') this.impact(this.act); else if (vy < -1 || this.mode === 'fall') this.land(vy < -18);
      this.v.y = Math.max(0, this.v.y);
    }
    this.c.copy(this.p).y += 1;
    this.checkRings(); this.animate(dt, held);
  }

  move(dt, st, held, drag) {
    const g = this.guard > 0;
    if (this.mode === 'ground') {
      const w = this.stickDir().multiplyScalar(this.dead ? 0 : 8.4 * (g || this.act ? .4 : 1));
      this.v.x = damp(this.v.x, w.x, 11, dt); this.v.z = damp(this.v.z, w.z, 11, dt);
      if (this.dead) return;
      if (g && this.lock) this.yaw = dampAng(this.yaw, this.faceTo(this.lock), 12, dt); else if (st > .1) this.yaw = dampAng(this.yaw, yawOf(w), 12, dt);
      if (held && this.asaT > .42) {
        this.asaT = 1; I.held.asa = 1;
        if (this.fol >= 8) { this.spend(8); burst(this.p, '#e9dcc0', 18, 8, .14, .6, 3); wave(V(this.p.x, this.p.y + .1, this.p.z), '#fff', 5); this.v.y = 17; this.p.y += .3; this.setMode('hover'); emit('decola'); this.beat(true); }
      }
    } else if (this.mode === 'fall') {
      const w = this.stickDir().multiplyScalar(this.dead ? 0 : 8); this.v.x = damp(this.v.x, w.x, 3, dt); this.v.z = damp(this.v.z, w.z, 3, dt); this.v.y = Math.max(-32, this.v.y - 24 * dt);
      if (st > .1 && !this.dead) this.yaw = dampAng(this.yaw, yawOf(w), 8, dt);
    } else if (this.mode === 'hover') {
      const w = this.stickDir().multiplyScalar(this.flare ? 5 : 9 * (g ? .45 : 1)), down = I.held.descer || (held && drag > .4);
      const up = down || this.flare ? (this.alt < 3.5 || this.flare ? -4.5 : -10) : held ? 8.5 : 0;
      this.v.x = damp(this.v.x, w.x, this.flare ? 2.4 : 4, dt); this.v.z = damp(this.v.z, w.z, this.flare ? 2.4 : 4, dt); this.v.y = damp(this.v.y, up, 4, dt);
      if (this.lock) this.yaw = dampAng(this.yaw, this.faceTo(this.lock), 9, dt); else if (st > .1) this.yaw = dampAng(this.yaw, yawOf(w), 7, dt);
      this.speed = this.v.length();
    } else this.fly(dt, st, held, g);
  }

  // Pouso em pé: abre as asas, joga as pernas para a frente e desce devagar.
  flareNow() { const s = Math.min(this.speed, 14); this.setMode('hover'); this.v.copy(fwd(this.yaw)).multiplyScalar(s * .75).y = -4; this.flare = true; snd('asa'); }

  // Voo de verdade: a altura vira velocidade no mergulho e a subida cobra de volta.
  fly(dt, st, held, brake) {
    const f = VEL[G.opt.vel] || 1, curve = x => x * (.4 + .6 * Math.abs(x)); // toque leve = ajuste fino
    const sx = curve(I.sx), sy = curve((G.opt.inverter ? -1 : 1) * I.sy), t = this.lock, down = !!I.held.descer;
    let turn = lerp(2.1, 1.5, clamp((this.speed - 10) / 22, 0, 1)), goal = Math.abs(sy) > .04 ? sy * .95 : -.02; if (brake) turn *= 1.7;
    if (this.queda > 0) { this.queda -= dt; goal = -.65; }
    else if (down) goal = -.38;
    if (t && st < .2 && !down && this.queda <= 0) {
      const d = V().copy(t.c).sub(this.c);
      if (d.length() > 6) {
        const dy = angDiff(this.yaw, yawOf(d)); if (Math.abs(dy) > .8) { turn *= 1.7; brake = true; } // freia para virar, senão fica orbitando o alvo
        this.turn = damp(this.turn, clamp(dy * 3, -turn, turn), 8, dt); goal = clamp(pitchOf(d), -.95, .8);
      } else this.turn = damp(this.turn, 0, 6, dt);
    } else this.turn = damp(this.turn, -sx * turn, 6, dt);
    this.yaw += this.turn * dt; this.pitch = damp(this.pitch, goal, 3, dt);
    this.roll = damp(this.roll, clamp(-this.turn * .85, -1.35, 1.35), 6, dt);

    const cruise = 12.5 * f, power = held && this.fol > 0;
    let acc = -Math.sin(this.pitch) * (this.pitch > 0 ? 10 : 16) * f - (this.speed - cruise) * (this.speed > cruise ? .5 : 1);
    if (power) { acc += 13 * f; this.fol = Math.max(0, this.fol - 12 * dt); this.folWait = .5; }
    if (brake || down) acc -= Math.max(0, this.speed - 9) * 2;
    if (this.queda > 0) acc += 6;
    this.speed = clamp(this.speed + acc * dt, 4.5, this.max);

    // Sustentação: primeiro avisa, só depois o nariz cai. Nunca tira o voo da mão do jogador.
    const low = this.speed < 7.6 * f && this.pitch > .2 && !power && this.queda <= 0;
    this.stall = clamp(this.stall + (low ? dt / 1.5 : -dt * 2.5), 0, 1);
    if (low && (this.beepT -= dt) <= 0) { this.beepT = .34 - this.stall * .18; snd('estol'); buzz(15); }
    if (this.stall >= 1) { this.stall = 0; this.queda = .85; snd('esquiva'); }
    this.v.copy(fwd(this.yaw, this.pitch)).multiplyScalar(this.speed);

    // Perto do chão, continuar descendo vira pouso em pé.
    if (this.alt < Math.max(2.6, -this.v.y * .5) && this.queda <= 0 && (down || (this.pitch < -.12 && sy < -.08))) this.flareNow();
  }

  runAct(a, dt) {
    const k = clamp(a.t / a.dur, 0, 1);
    if (a.k === 'manobra') {
      if (a.nome === 'tonneau') {
        this.spinZ = PI2 * a.side * (1 - (1 - k) ** 2);
        this.v.copy(fwd(this.yaw, this.pitch)).multiplyScalar(this.speed).addScaledVector(right(this.yaw), a.side * 15 * (1 - k * k));
      } else if (a.nome === 'looping' || a.nome === 'reversao') {
        const loop = a.nome === 'looping', ang = lerp(a.p0, loop ? PI2 : Math.PI, loop ? k : clamp(k / .68, 0, 1));
        this.pitch = ang; if (!loop) this.spinZ = Math.PI * clamp((k - .45) / .55, 0, 1); this.roll = damp(this.roll, 0, 8, dt);
        this.v.copy(fwd(this.yaw)).multiplyScalar(Math.cos(ang) * a.sp).addScaledVector(UP, Math.sin(ang) * a.sp);
      } else if (a.nome === 'mortal') {
        this.spinX = PI2 * a.s * (1 - (1 - k) ** 1.6); this.v.set(a.v.x, a.v.y - 24 * a.t, a.v.z);
      } else if (a.nome === 'rola') {
        const s = 1 - k * .65; this.v.set(a.v.x * s, 0, a.v.z * s);
        if (a.estrela) this.spinZ = PI2 * a.side * k; else this.spinX = PI2 * k * (a.back ? -1 : 1);
        this.drop = damp(this.drop, a.estrela ? -.1 : -.42, 25, dt);
      } else {
        this.v.copy(a.v).multiplyScalar(1 - k * .75);
        if (a.dir === 'cima' || a.dir === 'baixo') this.spinX = PI2 * k * (a.dir === 'cima' ? 1 : -1); else this.spinZ = PI2 * a.side * k;
      }
    } else if (a.k === 'golpe') {
      const m = a.m, t = a.alvo?.alive ? a.alvo : null;
      if (a.t < m.hit) {
        if (t) {
          const d = V().copy(t.c).sub(this.c); if (!a.air) d.y = 0; const l = d.length();
          this.v.copy(d).multiplyScalar(clamp((l - t.r - 1.15) * 11, -6, 60) / (l || 1)); this.yaw = dampAng(this.yaw, yawOf(d), 25, dt);
        } else this.v.copy(fwd(this.yaw)).multiplyScalar(6);
      } else this.v.multiplyScalar(Math.exp(-14 * dt));
      if (m.giro) this.spinY = PI2 * clamp(a.t / (m.hit + .12), 0, 1);
      if (!a.done && a.t >= m.hit) {
        a.done = true;
        const n = this.strike(2.7, m.d, { kb: m.kb, spike: m.spike, hang: a.air, around: m.giro, stop: m.kb || m.spike ? .1 : .055 });
        if (n && m.spike) emit('comboaereo');
      }
      // Segurar o ataque muda o golpe: no chão lança o inimigo, no ar vira meteoro.
      if (this.atkHeld && a.t > .27 && a.n === 0) { if (a.air) this.meteor(); else this.start({ k: 'lanca', dur: .5 }); }
    } else if (a.k === 'lanca') {
      if (!a.done && a.t > .2) { a.done = true; if (this.strike(3.2, 12, { launch: 17, stop: .09 })) emit('lanca'); snd('corte'); snd('asa'); this.p.y += .2; this.setMode('hover'); this.flap = 1; }
      this.v.set(0, a.done ? 17 * (1 - k * .7) : 0, 0);
    } else if (a.k === 'rasante') {
      const t = a.alvo?.alive ? a.alvo : null;
      if (t && !a.done) {
        const d = V().copy(t.c).sub(this.c), l = d.length();
        this.yaw = dampAng(this.yaw, yawOf(d), 14, dt); this.pitch = damp(this.pitch, clamp(pitchOf(d), -1.3, 1.3), 14, dt); this.roll = damp(this.roll, .5, 6, dt);
        this.v.copy(d).multiplyScalar(a.sp / (l || 1));
        if (l < t.r + 2.2) { a.done = true; this.dashHit(a); a.dur = a.t + .28; }
      } else if (a.alvo) this.v.copy(fwd(this.yaw, this.pitch)).multiplyScalar(a.sp);
      else { // golpe solto: ela continua pilotando enquanto corta
        this.fly(dt, Math.min(1, Math.hypot(I.sx, I.sy)), !!I.held.asa, false); if (this.mode !== 'fly') { this.act = null; return; }
        a.sp = this.speed; this.dashHit(a);
      }
      this.speed = a.sp;
    } else if (a.k === 'mergulho') {
      if (a.t < .26) { this.v.multiplyScalar(Math.exp(-8 * dt)); this.v.y = 5; this.spinX = PI2 * clamp(a.t / .26, 0, 1); a.y0 = Math.max(a.y0, this.p.y); }
      else {
        this.spinX = 0; const t = a.alvo?.alive ? a.alvo : null, h = t ? V().copy(t.c).sub(this.c).setY(0) : fwd(this.yaw).multiplyScalar(2);
        if (t) { const n = Math.max(.12, (this.c.y - t.c.y) / 52); if (h.length() > .5) this.yaw = yawOf(h); this.v.set(clamp(h.x / n, -30, 30), -52, clamp(h.z / n, -30, 30)); } else this.v.set(h.x, -52, h.z);
        // Atropela inimigos no ar e os leva junto para o chão.
        this.strike(2.2, 14, { spike: true, around: true, stop: .03 }, a.seen);
      }
    } else if (a.k === 'vendaval') {
      if (!a.on) { a.on = true; snd('vento'); emit('vendaval'); if (this.mode === 'ground') { this.p.y += .2; this.v.set(0, 5, 0); } this.setMode('hover'); this.pitch = 0; }
      this.v.multiplyScalar(Math.exp(-3 * dt)); this.spinY = a.t * 22; a.tick -= dt;
      for (const e of G.enemies) { const d = V().copy(this.c).sub(e.c), l = d.length(); if (l < 17 && l > 3 + e.r) e.push(d.multiplyScalar(30 * dt / l)); }
      if (a.tick <= 0) { a.tick = .15; this.strike(6, 7, { around: true, hang: true, stop: .02 }); wave(this.c, '#8dffe4', 6, .4); burst(this.c, '#c5fff0', 10, 13, .14, .5, 0); }
      this.foco = 100 * (1 - k);
    } else if (a.k === 'dor') this.v.multiplyScalar(Math.exp(-5 * dt));
  }
  dashHit(a) {
    if (this.strike(2.6, Math.round(12 + a.sp), { dir: fwd(this.yaw, this.pitch), kb: 12, stop: .11 }, a.seen)) { emit('rasante'); snd('corte'); if (a.sp > 29) G.toast('Rasante veloz!', 'bom'); }
  }
  impact(a) {
    const fall = Math.max(0, a.y0 - this.p.y), r = 5 + Math.min(4.5, fall * .1);
    this.strike(r, Math.round(18 + Math.min(45, fall)), { around: true, kb: 9, launch: 7, stop: .12 }); emit('meteoro'); snd('meteoro'); buzz(70); G.shake = .8;
    const p = V(this.p.x, this.p.y + .15, this.p.z); wave(p, '#fff2c4', r * 1.3, .55); wave(p, '#8dffe4', r, .4); burst(p, '#d9c79c', 34, 13, .24, .8, 14);
    this.mode = 'ground'; this.pitch = 0; this.v.set(0, 0, 0); this.start({ k: 'pouso', dur: .42 }); this.inv = .4;
  }
  finish(a) {
    if (a.nome === 'looping') { this.pitch = 0; this.speed = Math.min(this.max, a.sp + 4); }
    if (a.nome === 'reversao') { this.yaw += Math.PI; this.pitch = 0; this.roll = 0; this.speed = Math.min(this.max, a.sp + 2); }
    if (a.k === 'rasante') this.speed = Math.min(this.max, a.sp);
    if (a.k === 'vendaval') { this.strike(8, 26, { around: true, kb: 18, launch: 9, stop: .14 }); this.foco = 0; wave(this.c, '#fff', 11, .6); G.shake = .7; snd('meteoro'); }
    if (this.mode === 'fly') this.v.copy(fwd(this.yaw, this.pitch)).multiplyScalar(this.speed);
  }

  checkRings() {
    for (const r of rings) if (r.cd <= 0 && r.m.position.distanceTo(this.c) < 3.6) {
      r.cd = 14; emit('anel'); snd('anel'); this.fol = 100; this.gain(6); if (this.mode === 'fly') this.speed = Math.min(this.max, this.speed + 6);
      wave(r.m.position, '#ffe08a', 7, .5, r.m.quaternion); burst(this.c, '#ffe08a', 14, 8, .12, .5, 0);
    }
  }

  animate(dt, held) {
    const h = this.h, a = this.act, t = G.time, m = this.mode, sp = Math.hypot(this.v.x, this.v.z);
    // wy: asa para trás, wz: asa para cima, wf: dobra da ponta
    let pose, k = 13, lean = 0, wy = 1.2, wz = .95, wf = -1.25, wk = 9, low = 0, tip; this.bob = 0;
    if (m === 'ground') {
      this.ph += dt * (4 + sp * 1.25); pose = sp > .7 ? POSES.run(this.ph, clamp(sp / 8, .3, 1)) : POSES.idle(t); lean = sp * .022;
      if (held && this.asaT > .1 && !a) { pose = POSES.crouch(); low = -.38; wz = 1.2; wf = -.5; wy = .5; }
    } else if (m === 'fall') { pose = POSES.jump(); wy = .5; wz = .5; wf = -.5; }
    else {
      // Cada batida empurra o corpo: ele sobe quando a asa desce.
      const climb = m === 'hover' ? this.v.y > 2 : this.pitch > .2, power = held && this.fol > 0, prev = this.wp;
      const want = m === 'hover' ? (power || this.flare ? 1.15 : .85) : this.queda > 0 ? .3 : power ? 1.15 : climb ? .9 : (t * .27) % 1 < .72 ? .85 : 0;
      this.amp = damp(this.amp, want, 5, dt); this.wp += dt * (m === 'hover' ? (power || this.flare ? 2.7 : 1.75) : power ? 2.7 : climb ? 2 : 1.45);
      if (Math.floor(this.wp) > Math.floor(prev) && this.amp > .4) snd('asa');
      let s = stroke(this.wp) * this.amp, lag = stroke(this.wp - .13) * this.amp, rise = this.wp % 1 > DOWN ? Math.sin((this.wp % 1 - DOWN) / (1 - DOWN) * Math.PI) * this.amp : 0;
      if (this.flap > 0) { // impulso: arma as asas lá no alto e bate com tudo
        const q = 1 - this.flap, b = x => x < .22 ? Math.sin(x / .22 * Math.PI / 2) * 1.5 : x < .52 ? 1.5 * Math.cos((x - .22) / .3 * Math.PI) : -1.5 * (1 - (x - .52) / .48);
        s = b(q); lag = b(Math.max(0, q - .09)); rise = 0; this.wp = .5;
      }
      this.bob = -s * .13; wk = 42;
      if (m === 'hover') {
        const go = this.v.dot(fwd(this.yaw)); pose = POSES.hover(t); lean = clamp(go * .085, -.55, .85) + s * .07; if (this.v.y < -6) lean += .15;
        wz = .3 + s * .72; wy = .3 - s * .4; tip = -.1 - lag * .3; wf = -.12 - rise * .75 + (lag - s) * .35;
        if (this.flare || (I.held.descer && this.alt < 3.5)) { pose = POSES.pousa(); lean = -.38 + s * .06; wy = -.1 - s * .5; }
      } else {
        const fast = clamp((this.speed - 16) / 16, 0, 1), dive = clamp(-this.pitch, 0, 1), glide = 1 - Math.min(1, this.amp), r = this.roll;
        lean = 1.42 + s * .13; pose = POSES.fly(t, fast);
        wy = .12 + s * .85 + dive * .3; tip = lag * .62; wz = .16 - fast * .2 * glide - dive * .2; wf = -.05 - rise * .6 - fast * .3 * glide - dive * .2;
        // O corpo entra na curva: tronco torce, cabeça procura o destino, pernas acompanham.
        pose.chest = [-.12 - s * .12 - this.pitch * .2, r * .3, -r * .22]; pose.head = [-.85, -r * .2, r * .5]; pose.pelvis = [s * .08, r * .15, r * .18];
        pose.legL = [pose.legL[0] + s * .16, 0, .03 + r * .12]; pose.legR = [pose.legR[0] + s * .16, 0, -.03 + r * .12];
        if (this.guard || I.held.descer) { wy = -.35 + s * .3; wz = .4; wf = .05; lean = .75; }
        const shake = this.stall * Math.sin(t * 48); wz += shake * .22; wf += shake * .3; this.bob += shake * .05;
      }
    }
    if (this.guard > 0 && m !== 'fly') { pose = { ...pose, ...POSES.guard() }; k = 26; wy = -.75; wz = .1; wf = -.75; wk = 20; }
    if (this.shootT > .06 && m !== 'fly') { pose = { ...pose, ...POSES.cast() }; k = 30; }
    if (a) {
      if (a.k === 'golpe') { pose = SLASH[a.m.s][a.t < a.m.hit * .72 ? 0 : 1]; k = 30; if (a.air) lean = .25; }
      if (a.k === 'lanca') { pose = SLASH.sobe[a.t < .16 ? 0 : 1]; k = 30; if (a.t < .16) low = -.25; }
      if (a.k === 'rasante') { pose = { ...POSES.fly(t, 1), ...armOnly(SLASH.dir[(a.alvo ? a.done : a.t > .1) ? 1 : 0]) }; k = 26; lean = 1.15; }
      if (a.k === 'mergulho') { pose = SLASH.mergulho[a.t < .26 ? 0 : 1]; k = 24; lean = a.t < .26 ? 0 : .9; wy = 1.1; wz = .9; wf = -1.1; }
      if (a.k === 'vendaval') { pose = { ...POSES.star(), armL: [0, 0, 1.5], armR: [0, 0, -1.5] }; wz = .1; wf = 0; wy = 0; }
      if (a.k === 'dor') { pose = POSES.hurt(); k = 24; }
      if (a.k === 'pouso') { pose = POSES.crouch(); k = 22; low = -.38; }
      if (a.k === 'manobra') {
        k = 24; wk = 18;
        if (a.nome === 'tonneau') { wy = .8; wz = -.1; wf = -.7; }
        else if (a.nome === 'looping' || a.nome === 'reversao') { pose = { ...POSES.fly(t, 1), chest: [-.35, 0, 0], armL: [.2, 0, 1.1], armR: [.2, 0, -1.1] }; wy = -.1; wz = .15; wf = 0; }
        else if (a.estrela) pose = POSES.star(); else if (a.nome === 'mortal' && a.s < 0 && a.t < .22) pose = POSES.arch(); else { pose = POSES.tuck(); wy = 1.1; }
      }
    }
    if (this.dead) { pose = POSES.hurt(); lean = m === 'ground' ? -1.45 : -.6; if (m === 'ground') low = -.8; }
    if (a?.nome !== 'rola') this.drop = damp(this.drop, low, 16, dt);
    if (m !== 'fly') { this.pitch = damp(this.pitch, 0, 8, dt); this.roll = damp(this.roll, m === 'hover' ? clamp(this.v.dot(right(this.yaw)) * .075, -.65, .65) : 0, 7, dt); }
    this.leanX = damp(this.leanX, lean, 9, dt);
    h.pose(pose, k, dt); h.setWing(wy, wz, wf, wk, dt, tip); h.flow(this.v.length(), m !== 'ground', this.leanX, dt);
    h.lean.rotation.x = this.leanX; h.root.position.copy(this.c).y += this.drop + (m === 'ground' && sp > .7 ? Math.abs(Math.sin(this.ph)) * .05 - .04 : this.bob);
    h.root.rotation.set(-this.pitch + this.spinX, this.yaw + this.spinY, this.roll + this.spinZ);
    h.root.visible = !(this.inv > 0 && !a && !this.dead && Math.sin(t * 45) > .4);
    h.root.updateMatrixWorld(true);
    this.swordTrail.update(!!a && ['golpe', 'lanca', 'rasante', 'mergulho', 'vendaval'].includes(a.k), h.tipA.getWorldPosition(V()), h.tipB.getWorldPosition(V()));
    this.tips.forEach((tr, i) => {
      const p = G.opt.asas ? h.wings[i].tip.getWorldPosition(V()) : V().copy(this.c).addScaledVector(right(this.yaw), i ? .5 : -.5);
      tr.update(m === 'fly' && (this.speed > 17 || a?.k === 'manobra'), p, V(p.x, p.y + .07, p.z));
    });
    const gy = floorAt(this.p.x, this.p.z, this.p.y); this.alt = this.p.y - gy; this.blob.position.set(this.p.x, gy + .07, this.p.z);
    this.blob.scale.setScalar(1 + clamp(this.alt * .05, 0, 2)); this.blob.material.opacity = m === 'ground' ? .22 : .42;
  }
}
