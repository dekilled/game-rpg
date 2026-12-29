// Mecânica da elfa: chão, salto, pairar, voo, acrobacias e golpes.
import { T, G, V, emit, clamp, lerp, damp, smooth, dampAng, angDiff, fwd, right, yawOf, pitchOf } from './core.js';
import { I } from './input.js';
import { makeHero, POSES, SLASH, gait, passada } from './hero.js';
import { floorAt, collide, rings, ground, WATER } from './world.js';
import { pisoDe, molhaAtor, mergulha, naAgua, peso, forcaAsa, podeSacudir, sacode, poseNado, respinga } from './agua.js';
import { burst, wave, snd, buzz, Trail } from './fx.js';
import { shoot, blowShots } from './enemies.js';
import { Corpo, olhaPara } from './corpo.js';
import { Arsenal, CONJUNTOS } from './armas.js';
import { MAGIAS, conjura, mantem, brilho, solta } from './magias.js';
import { perto, comeca, age, poseUso, usaItem } from './objetos.js';

const UP = V(0, 1, 0), PI2 = Math.PI * 2;
// s: desenho do corte, hit: momento do dano, end: fim do golpe, d: dano
const GROUND = [{ s: 'dir', hit: .15, end: .38, d: 9 }, { s: 'esq', hit: .14, end: .36, d: 10 }, { s: 'cima', hit: .24, end: .58, d: 18, kb: 12 }];
const AIR = [{ s: 'dir', hit: .13, end: .34, d: 8 }, { s: 'esq', hit: .13, end: .32, d: 8 }, { s: 'dir', hit: .2, end: .44, d: 12, giro: true }, { s: 'cima', hit: .24, end: .56, d: 16, spike: true }];
// Machado: golpes lentos, largos e pesados. O terceiro racha o chão.
const MACHADO = [{ s: 'dir', hit: .3, end: .68, d: 22, r: 3.7, stop: .09 }, { s: 'esq', hit: .28, end: .64, d: 24, r: 3.7, stop: .09 }, { s: 'cima', hit: .42, end: .95, d: 42, r: 3.6, kb: 15, stop: .14, racha: true }];
const MACHADO_AR = [{ s: 'dir', hit: .26, end: .58, d: 20, r: 3.6, giro: true }, { s: 'esq', hit: .24, end: .54, d: 20, r: 3.6 }, { s: 'cima', hit: .3, end: .7, d: 34, r: 3.6, spike: true }];
// Fôlego de cada ação no nível 1. Quanto mais força ou velocidade, mais gasta. A evolução alivia até 35%.
const ESFORCO = {
  salto: 3, decola: 10, batida: 10, impulso: 6, rola: 11, tonneau: 14, mortal: 15, surto: 14, reversao: 20, looping: 24, rolamento: 7, freada: 14,
  espada: [3, 3, 5, 6], machado: [8, 8, 13], estocada: 6, rasante: 5, lanca: 9, mergulho: 12, arco: [4, 11],
  rajada: 18, agarra: [12, 22], arremesso: 5, porta: 4, bau: 3, // agarra: leve, pesado
  bloqueio: .75, escudo: .4, // por ponto de dano segurado
};
const COST = ESFORCO;
// Freada: tempo para jogar as pernas à frente e duração de cada batida contra o vento.
const ARMA = .24, BATE = .56;
const VEL = { calma: .8, media: 1, rapida: 1.35 };
// Batida de asa: desce rápido e com força (1 a -1), sobe mais devagar.
const DOWN = .36;
const stroke = p => { p -= Math.floor(p); return p < DOWN ? Math.cos(p / DOWN * Math.PI) : -Math.cos((p - DOWN) / (1 - DOWN) * Math.PI); };
// Subida: a asa agarra o ar lá no alto, puxa até embaixo, volta encolhida e se estica de novo em cima, como num degrau.
const PUXA = .46;
const degrau = p => { p -= Math.floor(p); return p < PUXA ? Math.cos(p / PUXA * Math.PI) : p < .86 ? -Math.cos((p - PUXA) / (.86 - PUXA) * Math.PI) : 1; };
const encolhe = p => { p -= Math.floor(p); return smooth(PUXA - .02, PUXA + .1, p) * (1 - smooth(.8, .98, p)); };
// Batida manual: encolhe subindo, estica no alto e puxa até embaixo. Cada toque é uma, e gasta fôlego.
const ARMAR = .15, PUXAR = .27, CUSTO = ESFORCO.batida;
const faseBatida = t => t < ARMAR ? lerp(.52, .95, t / ARMAR) : 1 + PUXA * clamp((t - ARMAR) / PUXAR, 0, 1);
// Planeio: inclinação do voo nivelado sem bater asas. Quanto mais negativa, mais altura ela perde.
const PLANEIO = -.065, SOLTA = 1;
// Evolução: nível em que cada acrobacia é liberada. No treino tudo fica aberto.
export const ABRE = { mortal: 2, looping: 3, reversao: 4 };
// n: média entre o nível de combate e o nível de voo
export const folAt = n => Math.round(50 + 10 * (n - 1)), tetoAt = n => n >= 10 ? 125 : Math.round(22 + 11 * (n - 1)), maxAt = n => 23 + 13 * (n - 1) / 9;
// Tempo de voo em segundos: gasta voando, recarrega planando (devagar) e no chão (rápido).
// Mana só serve às magias e cresce com o nível de combate. O fôlego é o vigor do corpo: golpes, defesa, esquiva e voo.
export const manaAt = n => 60 + 8 * (n - 1);
export const tempoAt = n => Math.round(14 + 4 * (n - 1));
const NOME = { tonneau: 'Tonneau', looping: 'Looping', reversao: 'Reversão' }, VMIN = { looping: 11, reversao: 9 };
const soTronco = p => Object.fromEntries(Object.entries(p).filter(([n]) => !/leg|knee|foot|pelvis/.test(n)));
const armOnly = ({ chest, armR, elbowR, handR }) => ({ chest, armR, elbowR, handR });

export class Player {
  constructor(scene) {
    this.h = makeHero(scene); this.corpo = new Corpo(this.h); this.ars = new Arsenal(this.corpo); this.p = V(); this.v = V(); this.c = V();
    this.swordTrail = new Trail(scene, '#b8fff0', 14, .85);
    this.tips = [new Trail(scene, '#ffffff', 26, .55), new Trail(scene, '#ffffff', 26, .55)];
    this.blob = new T.Mesh(new T.CircleGeometry(.62, 20), new T.MeshBasicMaterial({ color: '#18202e', transparent: true, opacity: .4, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; scene.add(this.blob);
    this.tips0 = [this.h.J.handR, this.h.J.handR]; this.magias = Object.keys(MAGIAS); this.mag = Math.max(0, this.magias.indexOf(G.opt.magia)); this.reset();
  }
  reset() {
    this.p.set(0, floorAt(0, -8), -8); this.v.set(0, 0, 0);
    Object.assign(this, { jogada: 0, mode: 'ground', yaw: 0, pitch: 0, roll: 0, speed: 0, spinX: 0, spinY: 0, spinZ: 0, drop: 0, leanX: 0, act: null, hp: 100, fol: this.folMax, mana: this.manaMax, manaWait: 0, foco: 0, inv: 0, guard: 0, buf: 0, ph: 0, flap: 0, folWait: 0, lock: null, shootT: 0, dead: false, walked: 0, atkHeld: false, asaT: 0, alt: 0, turn: 0, stall: 0, queda: 0, beepT: 0, flare: false, wp: 0, aviso: 0, asym: 0, carga: 0, preso: null, lift: 0, treme: 0, girou: 0, contra: 0, contraDe: null, solta: false, lockT: 0, amp: 0, bob: 0, freia: null, rente: 0, bate: null, espera: 0, cansada: false, fase: 0, pede: false, sobe: 0, desce: 0, mola: 0, leanV: 0, tv: 1, semVoo: false, embala: 0, embalo: 0, tropeco: 0, corda: null, carrega: null, tk: null, magT: 0, bate0: 0, vis: { L: 0, R: 0 }, alvoUso: null, sel0: 0, flareV: 0, flareT: 0, trilho: null, agua: 0, nada: false, molhada: 0, asaM: 0, boia: 0, boiaV: 0, ondaT: 0, nadou: 0, nadoF: 0, braca: 0, sacou: false, rema: 1 });
    this.ars.equipa(clamp(G.opt.arma | 0, 0, CONJUNTOS.length - 1), true); this.c.copy(this.p).y += 1;
  }
  get voo() { return G.mode === 'treino' ? 10 : G.voo; }
  get nivel() { return G.mode === 'treino' ? 10 : (G.nivel + G.voo) / 2; }
  get ritmo() { return (VEL[G.opt.vel] || 1) * lerp(.84, 1.05, (this.nivel - 1) / 9); }
  get max() { return maxAt(this.nivel) * (VEL[G.opt.vel] || 1); }
  // Mergulhar com impulso passa do limite normal por um tempo.
  get limite() { return this.max * (1 + .3 * this.embalo); }
  get manaMax() { return manaAt(G.mode === 'treino' ? 10 : G.nivel); }
  gastaMana(n) { if (this.mana < n) { G.toast('Sem mana', 'ruim'); return false; } this.mana -= n; this.manaWait = .8; return true; }
  // Golpear cansa um pouco. Sem fôlego o golpe ainda sai, só que fraco, para ninguém ficar travado.
  // Quanto a ação custa de verdade para o nível dela.
  gasto(n) { return n * lerp(1, .65, (this.nivel - 1) / 9); }
  cansa(n) { this.fol = Math.max(0, this.fol - this.gasto(n)); this.folWait = Math.max(this.folWait, .45); }
  esforca(n) { this.fraco = this.fol < this.gasto(n); if (this.fraco) G.toast('Sem fôlego: golpe fraco', 'ruim'); this.cansa(n); }
  get folMax() { return folAt(this.nivel); }
  // Altura máxima, com folga para quem está em cima de uma montanha.
  get teto() { return Math.max(tetoAt(this.nivel), this.p.y - this.alt + 8); }
  get air() { return this.mode !== 'ground'; }
  spend(n) { n = this.gasto(n); if (this.fol < n) { G.toast('Sem fôlego', 'ruim'); return false; } this.fol -= n; this.folWait = .6; return true; }
  // Saindo do voo, o direcional ainda está na posição de pilotar. Ele só volta a guiar os passos quando for solto ou virar para outro lado.
  segueReto() { const l = Math.hypot(I.sx, I.sy); this.trilho = null; if (l > .25 && this.stickDir().dot(fwd(this.yaw)) < l * .6) this.trilho = [I.sx / l, I.sy / l]; }
  soltaTrilho() { const l = Math.hypot(I.sx, I.sy), r = this.trilho; if (r && (l < .25 || (I.sx * r[0] + I.sy * r[1]) / l < .7)) this.trilho = null; }
  stickDir() { return this.trilho ? V() : fwd(G.cam.yaw).multiplyScalar(I.sy).addScaledVector(right(G.cam.yaw), I.sx); }
  faceTo(o) { return yawOf(V().copy(o.c).sub(this.c)); }
  // Alvo travado, se estiver ao alcance, ou o melhor candidato à frente. Só serve para virar o corpo e guiar flechas.
  target(range = 9, wide = false) {
    if (this.lock?.alive && this.lock !== this.preso && this.lock !== this.tk?.o) { const d = V().copy(this.lock.c).sub(this.c), l = d.length(); if (l < range && (this.mode !== 'fly' || wide || d.dot(fwd(this.yaw)) > -.2 * l)) return this.lock; }
    let best = null, score = 1e9; const f = fwd(G.fp && this.mode !== 'fly' ? G.cam.yaw : this.mode !== 'fly' && (I.sx || I.sy) ? yawOf(this.stickDir()) : this.yaw), d = V();
    for (const e of G.enemies) {
      if (!e.alive || e === this.preso || e.aliado > 0 || e === this.tk?.o) continue;
      d.copy(e.c).sub(this.c); const l = d.length(), dot = d.dot(f) / (l || 1);
      if (l < range && (wide || dot > .1 || l < 4)) { const s = l * (1.5 - dot * .5); if (s < score) { score = s; best = e; } }
    }
    return best;
  }
  setMode(m) {
    this.flare = false; this.freia = null; if (m === this.mode) return; if (m === 'fly') this.trilho = null; this.bate = null; this.pede = false;
    this.stall = this.queda = this.turn = this.aviso = this.lift = this.treme = this.embalo = this.embala = 0; if (m !== 'ground') this.tropeco = this.spinZ = 0;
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
      if (k === 'swipe') { if (b === 'flecha') this.trocaMagia(x === 'esq' || x === 'baixo' ? -1 : 1); else if (b === 'arma') { if (!busy || this.act.k !== 'interage') this.trocaArma(x === 'esq' || x === 'baixo' ? -1 : 1); } else if (b === 'esquiva') this.dodge(x); else if (b === 'alvo') { if (x === 'dir' || x === 'esq') this.switchLock(x === 'dir' ? 1 : -1); } else if (b === 'guarda' && x === 'cima') { this.guard = 0; if (!busy) this.agarra(); } }
      else if (k === 'up') {
        if (b === 'guarda') this.guard = 0;
        if (b === 'arma' && !x && !busy && !this.corda) { if (this.carrega && !this.ars.naMao && (this.ars.conj.itens.length > 1 || this.ars.conj.id !== 'espada' || this.carrega.lado === 'R')) G.toast('Use ou coloque o objeto antes'); else { this.ars.alterna(); emit('embainha'); } }
        if (b === 'ataque' && this.corda) this.corda.solto = true;
        if (b === 'esquiva' && !x) this.dodge(null);
        if (b === 'alvo' && !x) this.toggleLock();
        if (b === 'flecha' && !x && this.carga && !this.corda) { const c = this.carga; this.carga = 0; if (!busy && !this.preso) this.lancaMagia(c > .55); }
        if (b === 'asa' && this.mode === 'ground' && !busy && this.asaT < .24) { this.cansa(ESFORCO.salto); this.v.y = 9.5 * (1 - .3 * Math.min(1, this.agua)); if (this.agua > .3) respinga(this.p, .4); this.p.y += .05; this.setMode('fall'); snd('asa'); }
      } else if (b === 'ataque') this.buf = .28;
      else if (b === 'guarda') { if (!this.nada) this.guard = 1e-6; }
      else if (b === 'acao') { if (!busy && this.mode === 'ground' && this.alvoUso) this.interage(this.alvoUso); else if (podeSacudir(this)) { this.start({ k: 'sacode', dur: .95 }); snd('sacode'); buzz(20); emit('sacode'); } }
      else if (b === 'flecha') { if (!busy && !this.shootT && !this.preso && !this.corda) this.carga = 1e-6; }
      else if (b === 'rajada') { if (!busy && !this.preso && this.spend(ESFORCO.rajada)) this.start({ k: 'rajada', dur: .46 }); }
      else if (b === 'especial') { if (this.foco >= 100 && (!busy || this.act.k === 'golpe')) this.start({ k: 'vendaval', dur: 1.3, tick: 0 }); }
      else if (b === 'asa') {
        this.asaT = 0; this.flare = false;
        if (this.mode === 'fall' && !busy) { this.setMode('hover'); this.v.y = Math.max(this.v.y, 6); this.flap = 1; snd('asa'); }
        else if (this.mode === 'hover' && !busy) { this.freia = null; this.batida(); }
        else if (this.mode === 'fly' && !busy) this.impulsoAsa();
      } else if (b === 'voo' && !busy) {
        if (this.podeRolar) this.rolamento();
        else if (this.mode === 'fly') this.freada();
        else if (this.semVoo || this.tv < .1) G.toast('Asas cansadas, planando o voo recarrega', 'ruim');
        else if (this.mode === 'ground') {
          if (this.spend(ESFORCO.decola)) { this.v.copy(fwd(this.yaw)).multiplyScalar(12).y = 9; this.p.y += .6; this.setMode('fly'); emit('decola'); this.beat(true); }
        } else {
          const s = this.stickDir(); if (s.length() > .3) this.v.copy(s).multiplyScalar(13); else if (Math.hypot(this.v.x, this.v.z) < 8) this.v.copy(fwd(this.yaw)).multiplyScalar(12).y = 2;
          this.setMode('fly'); this.beat();
        }
      }
    }
  }
  // Mirando para cima o impulso dá só altura. Para a frente, só velocidade. Mergulhando, a queda passa do limite normal.
  get mira() { return clamp(Math.max(this.pitch, this.lock ? 0 : (G.opt.inverter ? -1 : 1) * I.sy * .7) / .6, 0, 1); }
  impulso() {
    const f = this.ritmo;
    if (this.mira > .35) { this.lift = Math.min(12, this.lift + lerp(7, 9.5, this.mira) * f * forcaAsa(this)); emit('sobe'); return; }
    if (this.pitch < -.22) { this.embalo = Math.min(1, this.embalo + .55); this.speed = Math.min(this.limite, this.speed + 9 * f); emit('mergulha'); G.shake = Math.max(G.shake, .15); }
    else this.speed = Math.max(this.speed, Math.min(this.limite, this.speed + 7 * f));
    emit('acelera');
  }
  // Anel e vibração são só do impulso, e só na primeira batida quando ele vem emendado.
  impulsoAsa(emenda) {
    if (!this.spend(Math.round(lerp(ESFORCO.impulso, CUSTO, this.mira) * peso(this)))) return;
    const alto = this.mira > .35; this.impulso(); emit('bate'); this.stall = this.queda = 0;
    if (alto) { this.bate = { t: 0 }; snd('asa'); } else { this.flap = 1; snd('asa'); }
    if (!emenda) { buzz(12); wave(this.c, '#ffe08a', 2, .35, this.h.root.quaternion); }
    burst(V().copy(this.c).addScaledVector(this.v, -.06), '#e9fff8', 9, 5, .09, .4, 0);
  }
  // Segurar o botão para subir emenda uma batida na outra, até cansar. Cansada, ela plana até recuperar um terço do fôlego.
  segurando(dt) {
    const sobe = this.mode === 'hover' ? this.v.y < 4 && !this.freia : this.mode === 'fly' && this.mira > .35 && this.queda <= 0;
    if (this.bate || !sobe || this.p.y > this.teto - .5) return;
    if ((this.espera -= dt) > 0) return;
    if (this.fol < this.gasto(CUSTO * peso(this)) && !this.cansada) { this.cansada = true; G.toast('Sem fôlego', 'ruim'); }
    if (this.cansada && this.fol < this.folMax * .33) return;
    this.cansada = false; if (this.mode === 'hover') this.batida(); else this.impulsoAsa(true);
  }
  // Uma batida pairando ou planando. Tocar de novo no meio dela já deixa a próxima pedida.
  batida() {
    if (this.bate && this.bate.t < ARMAR + PUXAR * .7) { this.pede = true; return; }
    if (this.p.y > this.teto - .5) return G.toast('Altura máxima');
    if (this.spend(CUSTO * peso(this))) { this.bate = { t: 0, sobe: true }; this.pede = false; emit('bate'); }
  }
  beat(big) { this.flap = 1; snd('asa'); wave(this.c, '#ffffff', big ? 4 : 2, .35, this.h.root.quaternion); }
  // A trava prende só a câmera. Quem leva a elfa até o inimigo é o jogador.
  pickLock(range, minDot) {
    let best = null, score = 1e9; const f = fwd(G.cam.yaw, -G.cam.pitch), d = V();
    for (const e of G.enemies) if (e.alive && e !== this.preso && !(e.aliado > 0)) { d.copy(e.c).sub(this.c); const l = d.length() || .1, dot = d.dot(f) / l, s = l * (1.6 - dot); if (l < range && dot > minDot && s < score) { score = s; best = e; } }
    return best;
  }
  toggleLock() {
    if (this.lock) { this.lock = null; this.solta = true; G.toast('Câmera livre'); return; }
    this.solta = this.lockAuto = false; this.lock = this.pickLock(90, -1); if (!this.lock) G.toast('Nenhum alvo por perto');
  }
  switchLock(side) {
    const ang = e => angDiff(G.cam.yaw, this.faceTo(e)) * -side; let best = null, b = 1e9; const now = this.lock ? ang(this.lock) : 0;
    for (const e of G.enemies) if (e.alive && e !== this.lock && e.c.distanceTo(this.c) < 70) { let a = ang(e) - now; if (a <= 0) a += PI2; if (a < b) { b = a; best = e; } }
    if (best) { this.lock = best; this.solta = this.lockAuto = false; }
  }
  start(a) { if (this.freia) { this.freia = null; this.v.multiplyScalar(.5); } if (a.k === 'lanca') this.esforca(ESFORCO.lanca); else if (a.k === 'arremesso') this.cansa(ESFORCO.arremesso); else if (a.nome === 'rolamento') this.cansa(ESFORCO.rolamento); else if (a.k === 'contra' || a.k === 'vendaval') this.fraco = false; this.act = { t: 0, ...a }; this.spinX = this.spinY = this.spinZ = 0; return this.act; }

  // Esquiva: toque usa o direcional, deslizar escolhe a manobra.
  dodge(dir) {
    if (this.nada && !this.dead && !this.act) { if (this.braca < .3 && this.spend(ESFORCO.surto)) { this.braca = 1; this.nadoF = .3; respinga(this.p, .3); snd('esquiva'); } return; } // nadando, a esquiva vira uma braçada forte
    if (this.dead || (this.act && ['manobra', 'vendaval', 'dor', 'mergulho'].includes(this.act.k))) return;
    let side = dir === 'dir' ? 1 : dir === 'esq' ? -1 : 0;
    const go = (nome, o) => {
      if (this.voo < ABRE[nome]) { G.toast(`Libera no voo nível ${ABRE[nome]}`); return false; }
      if (this.mode === 'fly' && this.speed < VMIN[nome] * this.ritmo) { G.toast('Precisa de mais velocidade'); return false; }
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
    if (go('surto', { dur: .48, side, v, i: [.02, .38] }) && this.mode !== 'fall') this.setMode('hover');
  }

  // ---------- armas e objetos ----------
  get arqueira() { return this.ars.conj.id === 'arco'; }
  trocaArma(n) {
    if (this.carrega) return G.toast('Use ou coloque o objeto antes');
    const m = CONJUNTOS.length; this.corda = null; this.carga = 0; this.ars.muda((this.ars.sel + n + m) % m, true); G.opt.arma = this.ars.sel; G.guardaOpt?.(); G.toast(this.ars.conj.nome); emit('troca');
  }
  puxa() { if (this.carrega) return G.toast('Use ou coloque o objeto antes'); if (this.corda || this.act || this.preso || this.shootT) return; if (!this.ars.naMao && !this.ars.ocupado) this.ars.alterna(); this.guard = 0; this.corda = { t: 0, solto: false }; snd('guarda'); }
  // Direção do tiro de arco: o alvo travado ou à frente. Em primeira pessoa, para onde ela olha.
  mira3() { const t = this.target(70); return t ? V().copy(t.c).sub(this.c).normalize() : G.fp ? fwd(G.cam.yaw, -G.cam.pitch) : fwd(this.yaw, this.mode === 'fly' ? this.pitch : 0); }
  // Corda: pega a flecha, encaixa e puxa enquanto o botão está preso. Soltou cedo, ela completa um tiro curto.
  tensiona(dt) {
    this.folga = Math.max(0, (this.folga || 0) - dt);
    const c = this.corda; if (!c) return; if (this.act && this.act.k !== 'pouso') { this.corda = null; this.carga = 0; return; }
    if (this.ars.ocupado || !this.ars.naMao) return;
    const t0 = c.t; c.t += dt * (c.solto ? 1.9 : 1); this.carga = Math.max(1e-6, c.t - .18); if (t0 <= .3 && c.t > .3) snd('corda');
    const d = c.d = this.mira3(); if (this.mode !== 'fly' && !G.fp) this.yaw = dampAng(this.yaw, yawOf(d), 14, dt);
    if (c.solto && c.t > .46) {
      const f = clamp((c.t - .4) / .45, 0, 1), t = this.target(70); this.corda = null; this.carga = 0; this.folga = .28; this.miraF = d;
      this.esforca(lerp(...ESFORCO.arco, f));
      shoot({ p: V().copy(this.c).addScaledVector(d, .9).add(V(0, .38, 0)), v: V().copy(d).multiplyScalar(lerp(42, 72, f) + (this.mode === 'fly' ? this.speed * .5 : 0)), dmg: Math.round(lerp(10, 38, f) * (this.fraco ? .55 : 1)), friendly: true, home: t, turn: lerp(6, 3, f), color: f > .9 ? '#fff0a8' : '#e9fff4', size: lerp(.14, .3, f), seen: f > .9 ? new Set() : null });
      this.shootT = .22; snd('solta'); snd('flecha'); buzz(f > .9 ? 22 : 12); if (f > .9) { emit('flechaforte'); emit('arco_forte'); wave(V().copy(this.c).addScaledVector(d, 1).add(V(0, .38, 0)), '#fff0a8', 1.6, .25, G.camera.quaternion); } emit('flecha');
    }
  }
  interage(o) { if (ESFORCO[o.tipo]) this.cansa(ESFORCO[o.tipo]); this.guard = 0; this.carga = 0; this.corda = null; this.start({ k: 'interage', dur: 99, a: comeca(this, o) }); }
  ganha(i) {
    if (i.ganho === 'vida') this.hp = Math.min(100, this.hp + 25); else if (i.ganho === 'mana') this.mana = Math.min(this.manaMax, this.mana + 45); else this.fol = Math.min(this.folMax, this.fol + 40);
    G.toast(`${i.nome}: +${i.ganho}`, 'bom'); snd('perfeita'); burst(this.c, '#c9ffe9', 10, 4, .08, .5, -2);
  }

  // ---------- magias ----------
  get magia() { return this.magias[this.mag % this.magias.length]; }
  // A mão que conjura é a esquerda, a não ser que ela esteja ocupada com o arco ou um objeto.
  get maoMagia() { return this.carrega ? this.carrega.lado === 'L' ? 'R' : 'L' : this.arqueira && this.ars.naMao ? 'R' : 'L'; }
  get conjurando() { return (this.carga > .12 && !this.corda) || this.magT > .06 || !!this.tk; }
  // Quanto os olhos brilham, de 0 a 1: crescem com a carga, ficam cheios ao lançar e somem aos poucos.
  get olhar() { return this.dead ? 0 : this.magT > 0 || this.tk ? 1 : this.carga > .12 && !this.corda ? clamp(this.carga / .55, .35, 1) : 0; }
  rumo() { return this.mode === 'fly' && !G.fp ? fwd(this.yaw, this.pitch) : G.fp ? fwd(G.cam.yaw, -G.cam.pitch) : fwd(G.cam.yaw, clamp(-G.cam.pitch + .18, -.6, .9)); }
  trocaMagia(n) { this.carga = 0; solta(this); this.mag = (this.mag + n + this.magias.length) % this.magias.length; G.opt.magia = this.magia; G.guardaOpt?.(); G.toast(MAGIAS[this.magia].nome); emit('trocamagia'); }
  lancaMagia(forte) {
    const d = conjura(this, this.magia, forte); if (!d) return; if (this.mode !== 'fly') this.yaw = yawOf(d);
    this.shootT = this.magT = .3; if (forte && this.air && this.mode !== 'fly') this.v.addScaledVector(d, -4); // o coice empurra quem está pairando
  }

  attack() {
    if (this.nada && !this.tk && !this.preso) { this.buf = 0; if (!this.carrega) return G.toast('Aqui não dá pé: use magia ou volte ao raso'); }
    const a = this.act, cancela = a?.perfeita && a.t > .16 && !['looping', 'reversao'].includes(a.nome);
    if (a && !cancela && !(a.k === 'golpe' && a.t > a.m.hit + .05) && !(a.k === 'estocada' && a.t > .26) && a.k !== 'pouso') return;
    if (this.preso) { this.buf = this.guard = this.carga = 0; return this.start({ k: 'arremesso', dur: .36 }); }
    if (this.tk) { this.buf = 0; const d = conjura(this, 'telecinese'); if (d) { if (this.mode !== 'fly') this.yaw = yawOf(d); this.shootT = this.magT = .3; } return; }
    if (this.carrega) { this.buf = 0; this.carrega.usa ??= 0; return; }
    if (this.arqueira) { this.buf = 0; if (a?.k === 'pouso') this.act = null; this.puxa(); if (this.corda && !this.atkHeld) this.corda.solto = true; return; }
    if (this.ars.ocupado || !this.ars.naMao) { if (!this.ars.ocupado) this.ars.alterna(); this.buf = .28; return; } // de mãos vazias, atacar já saca a arma
    this.buf = 0; this.guard = 0; this.carga = 0;
    if (this.contra > 0) {
      const t = this.contraDe?.alive && this.contraDe.c.distanceTo(this.c) < 7 ? this.contraDe : this.target(6, true);
      if (t) { this.contra = 0; if (this.mode === 'fly') this.setMode('hover'); this.yaw = this.faceTo(t); G.slow = Math.max(G.slow, .5); this.start({ k: 'contra', dur: .62, alvo: t, n: 0 }); snd('corte'); G.toast('Contragolpe!', 'bom'); return; }
    }
    if (this.mode === 'fly') {
      if (this.pitch < -.75) return this.meteor();
      this.esforca(ESFORCO.rasante); this.start({ k: 'rasante', dur: .4, seen: new Set() }); snd('corte'); return;
    }
    // Correndo ou avançando no ar, o primeiro golpe é uma estocada para onde ela já vai.
    if (!a && (G.fp ? I.sy : this.stickDir().length()) > .7 && !this.trilho && !this.ars.tem('machado') && Math.hypot(this.v.x, this.v.z) > 6) { this.yaw = yawOf(this.stickDir()); this.esforca(ESFORCO.estocada); this.start({ k: 'estocada', dur: .42, seen: new Set() }); snd('corte'); snd('esquiva'); return; }
    const mach = this.ars.tem('machado'), list = mach ? this.air ? MACHADO_AR : MACHADO : this.air ? AIR : GROUND, n = a && a.k === 'golpe' && a.air === this.air ? (a.n + 1) % list.length : 0, t = this.target(4.8), m = list[n];
    if (t) this.yaw = this.faceTo(t); else if (G.fp) this.yaw = G.cam.yaw; else if (this.stickDir().length() > .3) this.yaw = yawOf(this.stickDir());
    this.esforca((mach ? ESFORCO.machado : ESFORCO.espada)[n]); this.start({ k: 'golpe', n, m, alvo: t, air: this.air, dur: m.end }); snd('corte');
  }
  meteor() { this.esforca(ESFORCO.mergulho); this.start({ k: 'mergulho', dur: 9, y0: this.p.y, seen: new Set() }); this.setMode('hover'); this.beat(true); }
  // Agarra um inimigo colado nela. Dá para voar com ele e arremessar com ATACAR.
  agarra() {
    if (this.preso) return this.solte();
    const t = this.target(4.2); this.start({ k: 'agarra', dur: .3 });
    if (!t || t.c.distanceTo(this.c) > t.r + 2.7) return G.toast('Chegue mais perto para agarrar');
    this.yaw = this.faceTo(t); if (t.boss) return G.toast('Pesado demais!', 'ruim');
    if (!this.spend(ESFORCO.agarra[t.type === 'golem' || t.type === 'ogro' ? 1 : 0])) return; this.preso = t; t.st = 'preso'; t.t = 3.5; snd('bate'); buzz(25); emit('agarra');
  }
  solte() { const e = this.preso; this.preso = null; if (e?.alive && e.st === 'preso') { e.st = 'tonto'; e.t = .4; e.v.set(0, 0, 0); } }

  strike(range, dmg, o = {}, seen) {
    if (this.fraco) dmg = Math.round(dmg * .55); const f = fwd(this.yaw), d = V(); let n = 0;
    for (const e of [...G.enemies]) {
      if (!e.alive || seen?.has(e) || e === this.preso || e.aliado > 0 || e === this.tk?.o) continue;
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
        a.perfeita = true; this.contra = 1.5; this.contraDe = src || null; G.slow = 1.7; this.gain(22); this.fol = Math.min(this.folMax, this.fol + 25); snd('perfeita'); G.toast('Esquiva perfeita!', 'bom'); emit('perfeita');
        wave(this.c, '#8dffe4', 7, .6, G.camera.quaternion);
      }
      return 'esquivou';
    }
    if (this.inv > 0 || ['vendaval', 'mergulho', 'contra'].includes(a?.k)) return 'nada';
    const d = V().copy(this.c).sub(from).setY(0).normalize();
    if (this.guard > 0) {
      if (this.mode !== 'fly') this.yaw = yawOf(d) + Math.PI;
      const escudo = this.ars.tem('escudo'); // com escudo, a janela para aparar é maior e o bloqueio não deixa passar dano
      if (this.guard < (escudo ? .32 : .24)) {
        G.stop = .1; G.shake = .3; this.contra = 1.2; this.contraDe = src || null; this.gain(18); this.fol = Math.min(this.folMax, this.fol + 15); this.guard = .1; snd('apara'); buzz(35); G.toast('Aparou!', 'bom'); emit('apara');
        burst(V().copy(this.c).addScaledVector(d, -.8), '#ffe9a0', 18, 9, .1, .4); src?.stun(1.8); return 'aparou';
      }
      const peso = Math.min(dmg * (escudo ? ESFORCO.escudo : ESFORCO.bloqueio), escudo ? 22 : 34), cede = this.fol < this.gasto(peso); this.cansa(peso); if (cede) G.toast('Sem fôlego: guarda fraca', 'ruim'); // golpe forte cansa mais, e sem fôlego a guarda deixa passar
      const passa = (escudo ? 0 : lerp(.25, .12, (this.nivel - 1) / 9)) + (cede ? .35 : 0); // a guarda melhora com o nível
      if (passa) this.hp = Math.max(1, this.hp - dmg * passa); snd('apara'); this.v.addScaledVector(d, escudo ? 2.5 : 5); if (escudo) emit('escudo'); burst(this.c, '#ffe9a0', 6, 5, .08, .3);
      return 'bloqueou';
    }
    this.solte(); solta(this); this.carga = 0; this.hp -= dmg; this.inv = .8; G.shake = .5; G.combo = 0; snd('dor'); buzz(60); G.flash?.(); burst(this.c, '#ff6a5e', 12, 6, .1, .5);
    if (this.mode === 'fly') this.setMode('hover');
    this.pitch = 0; this.start({ k: 'dor', dur: .38 }); this.v.copy(d).multiplyScalar(9); if (this.air) this.v.y = -2;
    this.morre(); return 'acertou';
  }
  morre() { if (this.hp > 0 || this.dead) return; this.hp = 0; this.dead = true; this.act = null; this.lock = null; this.guard = 0; if (this.air) this.setMode('fall'); G.onDeath?.(); }
  // Jogada para longe por um golpe muito forte: sai girando e só se segura se abrir as asas.
  arremessada(d, cima, longe) {
    if (G.mode === 'menu') return; this.guard = 0; this.trilho = null; this.setMode('fall'); this.p.y += .1; this.v.set(d.x * longe, cima, d.z * longe); this.jogada = cima > 18 ? 1e-6 : 0; if (this.jogada) { snd('vento'); emit('jogada'); }
  }
  rodopia(dt) {
    if (this.mode !== 'fall') { this.jogada = 0; this.spinX = 0; return emit('recupera'); }
    const antes = this.jogada; this.jogada += dt; if (!this.act) this.spinX -= dt * 7.5; if (Math.random() < .4) burst(this.c, '#eef6ff', 1, 1, .1, .5, 0);
    if (!this.dead && antes < .7 && this.jogada >= .7) G.toast('Abra as asas!', 'ruim');
  }
  // Bateu no chão sem abrir as asas: quanto mais rápido, mais machuca.
  espatifa(v) {
    this.jogada = 0; this.spinX = 0; this.act = null; this.land(true); burst(this.p, '#e9dcc0', 24, 8, .18, .7, 10); wave(V(this.p.x, this.p.y + .1, this.p.z), '#fff2c4', 3.5, .4); snd('meteoro'); G.shake = Math.max(G.shake, .5); if (this.dead) return;
    const dano = Math.max(0, v - 12) * 1.7; if (dano > 0) { this.hp -= dano; G.flash?.(); snd('dor'); buzz(80); this.morre(); if (!this.dead) G.toast('Caiu de mau jeito', 'ruim'); }
  }

  land(hard) {
    if (this.mode === 'hover' && !this.dead) { emit('pousa'); snd('passo'); }
    this.mode = 'ground'; this.pitch = 0; this.flare = false; this.freia = null;
    burst(V(this.p.x, this.p.y + .1, this.p.z), '#e9dcc0', hard ? 14 : 6, hard ? 6 : 3, .12, .5, 3);
    if (hard && !this.act) this.start({ k: 'pouso', dur: .28 });
  }

  update(dt) {
    this.soltaTrilho(); this.input();
    const st = this.trilho ? 0 : Math.min(1, Math.hypot(I.sx, I.sy)), held = !!I.held.asa, drag = I.drag.asa || 0;
    this.inv = Math.max(0, this.inv - dt); this.shootT = Math.max(0, this.shootT - dt); this.magT = Math.max(0, this.magT - dt); this.flap = Math.max(0, this.flap - dt * 2);
    if (this.guard > 0) this.guard += dt;
    if (held) this.asaT += dt;
    if ((this.manaWait -= dt) <= 0) this.mana = Math.min(this.manaMax, this.mana + dt * (3.5 + this.manaMax * .025));
    this.folWait -= dt; if (this.folWait <= 0) this.fol = Math.min(this.folMax, this.fol + dt * (this.guard ? 5 : this.mode === 'ground' ? (this.agua > .45 ? 55 : Math.hypot(this.v.x, this.v.z) > 5 ? 14 : 30) : lerp(5.5, 12, (this.nivel - 1) / 9))); // correr recupera mais devagar; planar descansa, e descansa mais rápido com a experiência
    this.tempoDeVoo(dt);
    this.contra = Math.max(0, this.contra - dt); if (this.carga && !this.corda) { this.carga += dt; if (this.carga > .55 && this.carga - dt <= .55 && MAGIAS[this.magia].forte) { snd('alerta'); buzz(15); } }
    if (this.preso && this.preso.st !== 'preso') this.preso = null;
    // Trava automática: espera um pouco depois de cada inimigo caído, para a câmera não saltar.
    if (this.lock && !this.lock.alive) { this.lock = null; this.lockT = .9; }
    this.lockT -= dt; if (G.opt.trava && !G.opt.olhos && G.mode === 'combate' && !this.lock && !this.solta && !this.dead && this.lockT <= 0) { this.lock = this.pickLock(34, .35); this.lockAuto = true; this.lockT = .3; }
    if (this.buf > 0 && !this.dead) { this.attack(); this.buf -= dt; }
    if (this.jogada) this.rodopia(dt); this.tensiona(dt); this.alvoUso = this.mode === 'ground' && !this.nada && !this.act && !this.dead && !this.corda ? perto(this) : null;

    if (this.bate) { const b = this.bate, t0 = b.t; b.t += dt; if (t0 <= ARMAR && b.t > ARMAR && b.sobe) { snd('asa'); } if (b.t > ARMAR + PUXAR) { this.bate = null; this.espera = .17; if (this.pede && this.mode === 'hover' && !this.act) this.batida(); this.pede = false; } }
    if (held && drag <= .4 && !I.held.descer && !this.act && !this.dead) this.segurando(dt); else if (!held) this.cansada = false;
    const a = this.act;
    if (a) {
      const pulo = this.mode === 'fall' && !['manobra', 'mergulho', 'vendaval'].includes(a.k), x = this.v.x, y = this.v.y, z = this.v.z;
      a.t += dt; this.runAct(a, dt);
      // Golpe no meio do pulo: a gravidade continua valendo e ela volta ao chão. Só o botão da asa faz voar.
      if (pulo && this.mode === 'fall') { if (!['estocada', 'dor'].includes(a.k)) { this.v.x = x; this.v.z = z; } this.v.y = Math.max(-32, y - 24 * dt); }
      if (this.act === a && a.t >= a.dur) { this.finish(a); this.act = null; this.spinX = this.spinY = this.spinZ = 0; }
    }
    if (!this.act || this.act.k === 'pouso') this.move(dt, st, held, drag);

    const x0 = this.p.x, z0 = this.p.z, y0 = this.p.y;
    this.alto = this.air && this.p.y > this.teto - 3; if (this.p.y > this.teto && this.v.y > 0 && !this.jogada) this.v.y *= Math.exp(-10 * dt * (this.p.y - this.teto));
    this.p.addScaledVector(this.v, dt);
    if (collide(this.p) && this.mode === 'fly' && !this.act) this.speed = damp(this.speed, 11, 5, dt);
    // Voando, a água é piso para roçar. De outro jeito ela entra: o piso é o fundo, até onde dá pé.
    const alto = Math.max(this.p.y, y0), fl = this.mode === 'fly' ? floorAt(this.p.x, this.p.z, alto) : pisoDe(this, this.p.x, this.p.z, alto), molha = naAgua(this.p.x, this.p.z, fl), vq = this.v.y;
    if (molha && this.mode !== 'ground' && this.p.y < WATER - .3 && y0 >= WATER - .3 && this.mode !== 'fly' && !this.sacou) { this.sacou = true; if (vq < -2) respinga(this.p, clamp(-vq / 24, .15, 1)); } else if (this.p.y > WATER) this.sacou = false;
    if (this.mode === 'ground') {
      this.walked += Math.hypot(this.p.x - x0, this.p.z - z0); if (this.walked > 8) { emit('anda'); this.walked = -1e9; }
      if (this.p.y - fl > 1.1 + Math.abs(this.boia)) this.setMode('fall'); else this.p.y = Math.max(fl + this.boia, ground(this.p.x, this.p.z));
      this.v.y = 0;
    } else if (this.mode === 'fly') {
      // Voo rasante: roça o chão sem cair.
      if (molha && this.p.y < fl + .5 && this.v.y < -13 && !this.act) { this.segueReto(); this.setMode('ground'); this.pitch = 0; this.v.multiplyScalar(.4).y = 0; mergulha(this, vq); this.p.y = fl - .3; }
      else if (this.p.y < fl + .5 && this.v.y < -13 && !this.act) { this.p.y = fl; this.tombo(-this.v.y); }
      else if (this.p.y < fl + .5) {
        this.p.y = fl + .5; if (this.act?.k !== 'manobra') this.pitch = Math.max(this.pitch, 0); if (Math.random() < .5) burst(this.p, fl <= WATER ? '#d5fbff' : '#d8cf9a', 1, 3, .1, .4, 4);
      }
    } else if (this.p.y <= fl) {
      const vy = this.v.y, desce = I.held.descer || (I.held.asa && (I.drag.asa || 0) > .4); this.p.y = fl; this.rente = vy <= 0 && !(I.held.asa && !desce) ? this.rente + dt : 0;
      if (molha && this.act?.k !== 'mergulho') { if (vy < -1 || this.mode === 'fall' || desce || this.rente > .25) { if (this.act?.nome === 'rolamento') this.act = null; this.spinX = 0; mergulha(this, vy); this.mode = 'ground'; this.pitch = 0; this.flare = false; this.freia = null; if (vy < -1) emit('pousa'); } }
      else if (this.jogada) this.espatifa(-vy); else if (this.act?.k === 'mergulho') { if (molha) mergulha(this, vy); this.impact(this.act); } else if (this.freia && !this.act && vy < -1 && Math.hypot(this.v.x, this.v.z) > 7) { this.tombo(-vy); } else if (vy < -1 || this.mode === 'fall' || (vy <= 0 && desce) || this.rente > .25) this.land(vy < -18);
      this.v.y = Math.max(0, this.v.y);
    } else this.rente = 0;
    this.c.copy(this.p).y += 1; molhaAtor(this, dt); this.braca = Math.max(0, this.braca - dt * 1.3);
    if (this.nada) { this.guard = 0; this.corda = null; if (this.ars.naMao && !this.ars.ocupado) this.ars.alterna(); } // nadar pede as mãos livres
    // Experiência de voo: conta o tempo no ar em movimento.
    if (this.air && !this.dead && this.mode !== 'fall') { const m = this.v.length(); if (m > 3) G.ganhaVoo?.(dt * (this.mode === 'fly' ? 1 : .5)); }
    this.checkRings(); this.animate(dt, held);
  }

  move(dt, st, held, drag) {
    const g = this.guard > 0;
    if (this.mode === 'ground') {
      const w = this.stickDir().normalize().multiplyScalar(this.dead || st < .08 ? 0 : (st < .6 ? lerp(.8, 1.8, st / .6) : lerp(1.8, 7.8, clamp((st - .6) / .32, 0, 1))) * (g || this.act ? .4 : this.corda ? .55 : 1) * lerp(1, .46, Math.min(1, this.agua)) * (this.nada ? this.rema * (1 + this.braca * 1.1) : 1)); // meio curso do direcional = andar
      const tr = this.tropeco; // saindo do rolamento ela não para na hora: corre cambaleando até firmar
      if (tr > 0) { this.tropeco = Math.max(0, tr - dt / 1.6); if (st < .08 && !this.dead) w.copy(fwd(this.yaw)).multiplyScalar(7 * Math.min(1, tr * 1.3)); w.addScaledVector(right(this.yaw), Math.sin(this.ph * PI2) * 1.6 * tr); }
      const pega = lerp(9, 3.5, tr); this.v.x = damp(this.v.x, w.x, pega, dt); this.v.z = damp(this.v.z, w.z, pega, dt);
      if (this.dead) return;
      if (G.fp) this.yaw = dampAng(this.yaw, G.cam.yaw, 16, dt); else if (g && this.lock) this.yaw = dampAng(this.yaw, this.faceTo(this.lock), 12, dt); else if (st > .1) this.yaw = dampAng(this.yaw, yawOf(w), 12, dt);
      if (held && this.asaT > .42) {
        this.asaT = 1; I.held.asa = 1;
        const custo = ESFORCO.decola * peso(this); if (this.fol >= this.gasto(custo)) { this.spend(custo); if (this.agua > .2) respinga(this.p, .7); burst(this.p, '#e9dcc0', 18, 8, .14, .6, 3); wave(V(this.p.x, this.p.y + .1, this.p.z), '#fff', 5); this.v.y = 17 * forcaAsa(this); this.p.y += .3; this.setMode('hover'); emit('decola'); this.beat(true); }
      }
    } else if (this.mode === 'fall') {
      const w = this.stickDir().multiplyScalar(this.dead ? 0 : 8); this.v.x = damp(this.v.x, w.x, 3, dt); this.v.z = damp(this.v.z, w.z, 3, dt); this.v.y = Math.max(-32, this.v.y - 24 * dt);
      if (st > .1 && !this.dead) this.yaw = dampAng(this.yaw, yawOf(w), 8, dt);
    } else if (this.mode === 'hover' && this.freia) this.freando(dt, held);
    else if (this.mode === 'hover') {
      const w = (this.flare && this.trilho ? fwd(this.yaw) : this.stickDir()).multiplyScalar(this.flare ? 5 : 9 * (g ? .45 : this.preso ? .75 : 1)), down = I.held.descer || (held && drag > .4);
      // Parada, ela se segura no lugar. Indo para qualquer lado, plana e perde altura: quem recupera é a batida.
      const up = down || this.flare ? (this.alt < 3.5 || this.flare ? -4.5 : -10) : -SOLTA * clamp(Math.hypot(this.v.x, this.v.z) / 5, 0, 1), b = this.bate;
      if (b?.sobe && !down && b.t > ARMAR) this.v.y = Math.min(8.5, this.v.y + 7.6 * forcaAsa(this) / PUXAR * dt * clamp((this.teto - this.p.y) / 3, 0, 1));
      const solta = this.flare ? 2.4 : lerp(4, .7, this.embala); this.v.x = damp(this.v.x, w.x, solta, dt); this.v.z = damp(this.v.z, w.z, solta, dt); this.v.y = damp(this.v.y, up, !down && this.v.y > up ? 2.6 : 4, dt);
      if (G.fp) this.yaw = dampAng(this.yaw, G.cam.yaw, 12, dt); else if (this.lock) this.yaw = dampAng(this.yaw, this.faceTo(this.lock), 9, dt); else if (st > .1) this.yaw = dampAng(this.yaw, yawOf(w), 7, dt);
      this.speed = this.v.length();
    } else this.fly(dt, st, held, g);
  }

  // Voar rápido cansa: quando o tempo acaba ela passa a planar com o embalo que tinha, sem cair.
  tempoDeVoo(dt) {
    this.embala = Math.max(0, this.embala - dt / 2.2);
    if (this.mode !== 'fly') { this.tv = Math.min(1, this.tv + dt / (this.mode === 'ground' ? 5 : 9)); if (this.tv > .3) this.semVoo = false; return; }
    const total = tempoAt(this.nivel), antes = this.tv; this.tv = Math.max(0, this.tv - dt / total);
    if (this.tv * total <= 4 && antes * total > 4) { G.toast('Voo acabando'); snd('alerta'); buzz(20); }
    if (this.tv <= 0 && !this.act) { this.semVoo = true; this.segueReto(); this.setMode('hover'); this.embala = 1; G.toast('Planando até recuperar as asas'); snd('estol'); }
  }

  // Frear rente ao chão, em velocidade: pés no chão, rolamento para a frente e corrida ainda desequilibrada.
  get podeRolar() {
    if (this.act || this.dead) return false;
    if (ground(this.p.x, this.p.z) < WATER - .4) return false; // sobre a água não tem onde rolar
    if (this.mode === 'fly') return this.speed >= 9.5 * this.ritmo && this.alt < Math.max(3.2, -this.v.y * .45);
    return this.mode === 'hover' && this.flare && this.alt < 6 && this.flareV >= 9.5 * this.ritmo && G.time - this.flareT < .9;
  }
  rolamento() {
    const sp = clamp(this.mode === 'fly' ? this.speed : this.flareV * (1 - .35 * (G.time - this.flareT)), 9, 24), y = Math.min(-13, this.v.y); if (this.mode === 'fly') this.segueReto();
    this.setMode('hover'); this.v.y = y; this.flap = 0; this.guard = 0; snd('esquiva'); this.start({ k: 'manobra', nome: 'rolamento', dur: 9, sp, desce: y, rumo: fwd(this.yaw), toque: 0, i: [0, .8] });
  }
  // Chegou ao chão antes de conseguir frear: rola do mesmo jeito, mas se rápido demais sai machucada. Nunca é fatal.
  tombo(queda) {
    this.flareV = Math.hypot(this.v.x, this.v.z); this.flareT = G.time; this.rolamento(); this.land();
    if (queda < 9) return;
    const dano = Math.min(15, Math.round(3 + (queda - 9) * .8)); this.act.torto = true; this.act.lado = Math.random() < .5 ? -1 : 1; this.hp = Math.max(1, this.hp - dano); this.inv = 1;
    snd('dor'); snd('bate'); buzz(60); G.flash?.(); G.shake = .6; G.number(this.c, dano, true); G.toast('Rápido demais!', 'ruim'); emit('tombo');
  }
  rolando(a, dt) {
    if (!a.toque) {
      this.v.copy(a.rumo).multiplyScalar(a.sp).y = a.desce;
      if (this.mode === 'ground') {
        a.toque = a.t; a.dur = a.t + (a.torto ? .95 : .68); a.sp = Math.min(a.sp, 20); snd('passo'); snd('pisa'); buzz(30); G.shake = Math.max(G.shake, .3); burst(this.p, '#e9dcc0', 16, 7, .14, .5, 3);
      } else if (a.t > .9) this.act = null;
      return;
    }
    if (this.mode !== 'ground') { this.act = null; this.spinX = 0; return; }
    const q = clamp((a.t - a.toque - .1) / (a.dur - a.toque - .1), 0, 1); a.q = q; // rola sempre para onde vinha voando
   
    this.v.copy(a.rumo).multiplyScalar(lerp(a.sp, 8.5, smooth(0, 1, q))); this.spinX = PI2 * smooth(0, 1, q); if (a.torto) { this.spinZ = a.lado * Math.sin(q * Math.PI) * 1.1; this.spinY = a.lado * Math.sin(q * Math.PI) * .7; }
    this.drop = damp(this.drop, -.42 * Math.sin(clamp(q * 1.15, 0, 1) * Math.PI) - .12 * (1 - q), 25, dt); if (q > 0 && q < .8 && Math.random() < .5) burst(this.p, '#d8cf9a', 1, 3, .1, .4, 4);
  }

  // Pairar em velocidade: as pernas passam à frente e ela bate as asas contra o vento até parar.
  // Quanto mais rápido vinha, mais batidas. Atacar, esquivar ou voar interrompe.
  freada() {
    const x = this.speed / this.ritmo, forca = clamp((x - 11) / 12, 0, 1), dir = V().copy(this.v).normalize(), duro = this.embalo; this.segueReto();
    this.setMode('hover'); if (x < 9.5) { this.v.multiplyScalar(.7); this.beat(); return; }
    this.freia = { t: 0, n: 2 + Math.round(forca * 2 + duro), forca, duro, dir, v0: V(this.v.x, 0, this.v.z), bateu: 0 }; this.flap = 0; this.leanV = 0; snd('esquiva'); buzz(15); emit('freada');
    // Vindo de um mergulho com impulso, a freada custa fôlego e ela ainda desce bastante antes de parar.
    if (duro > .2) { const custo = this.gasto(ESFORCO.freada * duro); this.freia.fraca = this.fol < custo; this.fol = Math.max(0, this.fol - custo); this.folWait = .6; if (this.freia.fraca) G.toast('Sem fôlego para frear', 'ruim'); }
  }
  freando(dt, held) {
    const b = this.freia; b.t += dt; const w = this.stickDir().multiplyScalar(9), u = (b.t - ARMA) / BATE, q = u - Math.floor(u), pulso = u > 0 && q < DOWN ? Math.sin(q / DOWN * Math.PI) : 0;
    if (u > b.bateu) {
      b.bateu++; const g = lerp(.4, .8, b.forca) * (1 - (b.bateu - 1) / (b.n + 1)), frente = V().copy(this.c).addScaledVector(b.dir, 1.1);
      snd('asa'); buzz(12); wave(frente, '#ffffff', 1.1 + 1.1 * g, .28, this.h.root.quaternion); burst(frente, '#e9fff8', Math.round(4 + 8 * g), 4 + 4 * g, .08, .4, 0); G.shake = Math.max(G.shake, (.16 + .4 * b.duro) * g);
    }
    // Ela continua indo para a frente: cada batida tira um tanto da velocidade e o resto se perde no planeio.
    const feito = u < 0 ? 0 : clamp((Math.floor(u) + .45 * q + .55 * smooth(0, DOWN + .1, q)) / b.n, 0, 1), resta = (1 - .06 * clamp(b.t / ARMA, 0, 1)) * (1 - feito) ** (1.2 + 1.1 * b.duro), solta = feito * feito;
    this.v.x = b.v0.x * resta + w.x * solta; this.v.z = b.v0.z * resta + w.z * solta; // o direcional volta a mandar aos poucos
    if (w.length() > .1) this.yaw = dampAng(this.yaw, yawOf(w), 7 * solta, dt);
    const y = I.held.descer ? -6 : (pulso * 5 - 1) * lerp(.5, 1, b.forca); this.v.y = damp(this.v.y, y, b.fraca ? .8 : lerp(4, 1.3, b.duro), dt);
    this.speed = this.v.length(); this.mola = .7; if (b.duro) this.roll += Math.sin(G.time * 15) * 5 * b.duro * (1 - feito) * dt;
    if (u >= b.n) this.freia = null;
  }

  // Pouso em pé: abre as asas, joga as pernas para a frente e desce devagar.
  flareNow() { const s = Math.min(this.speed, 14); this.flareV = this.speed; this.flareT = G.time; this.segueReto(); this.setMode('hover'); this.v.copy(fwd(this.yaw)).multiplyScalar(s * .75).y = -4; this.flare = true; snd('asa'); }

  // Voo de verdade: a altura vira velocidade no mergulho e a subida cobra de volta.
  fly(dt, st, held, brake) {
    const f = this.ritmo, curve = x => x * (.4 + .6 * Math.abs(x)); // toque leve = ajuste fino
    const sx = curve(I.sx), sy = curve((G.opt.inverter ? -1 : 1) * I.sy), t = this.lock, down = !!I.held.descer;
    let turn = lerp(2.1, 1.5, clamp((this.speed - 10) / 22, 0, 1)), goal = Math.abs(sy) > .04 ? sy * .95 : PLANEIO; if (brake) turn *= 1.7;
    if (this.queda > 0) { this.queda -= dt; goal = -.65; }
    else if (down) goal = -.38;
    if (t && st > .15 && !down && this.queda <= 0) { // câmera presa no alvo: para cima vai até ele, para os lados circula
      const dy = angDiff(this.yaw, yawOf(this.stickDir())); if (Math.abs(dy) > .9) { turn *= 1.6; brake = true; }
      this.turn = damp(this.turn, clamp(dy * 3, -turn, turn), 7, dt); goal = clamp(pitchOf(V().copy(t.c).sub(this.c)), -.8, .7) * I.sy;
    } else { this.turn = damp(this.turn, t ? 0 : -sx * turn, 6, dt); if (t) goal = PLANEIO; }
    if (goal > 0) goal *= clamp((this.teto - this.p.y) / 6, 0, 1); // perto do teto o ar não segura mais
    this.yaw += this.turn * dt; this.pitch = damp(this.pitch, goal, 3, dt);
    this.roll = damp(this.roll, clamp(-this.turn * .85, -1.35, 1.35), 6, dt);

    const cruise = 12.5 * f;
    this.embalo = Math.max(0, this.embalo - (this.pitch < -.2 ? 0 : dt * .3));
    // Acima do cruzeiro a velocidade se perde aos poucos até a padrão. Subindo no impulso, a altura vem das asas e não freia nem acelera.
    let acc = -Math.sin(this.pitch) * (this.pitch > 0 ? 10 * (1 - clamp(this.lift / 4, 0, 1)) : 16) * f - (this.speed - cruise) * (this.speed > cruise ? lerp(.38, .5, clamp(-this.pitch * 2, 0, 1)) : 1);
    const ar = clamp((this.teto - this.p.y) / 5, 0, 1); this.lift = damp(this.lift, 0, 1.7, dt);
    if (this.treme > 0) { this.treme -= dt; this.turn += Math.sin(G.time * 17) * 5 * dt; this.roll += Math.sin(G.time * 19) * 7 * dt; }
    if (brake || down) acc -= Math.max(0, this.speed - 9) * 2;
    if (this.queda > 0) acc += 6;
    this.speed = clamp(this.speed + acc * dt, 4.5, this.limite);

    // Sustentação: primeiro avisa, só depois o nariz cai. Nunca tira o voo da mão do jogador.
    const low = this.speed < 7.6 * f && this.pitch > .2 && this.queda <= 0 && this.lift < 2;
    // aviso 1 (amarelo): subindo sem força e perdendo velocidade. aviso 2 (vermelho): prestes a cair.
    const fraca = this.lift < 2 && this.pitch > .2 && acc < -.4 && this.speed < 11.5 * f && this.queda <= 0, antes = this.aviso;
    this.aviso = this.queda > 0 ? 3 : low ? 2 : fraca ? 1 : 0; if (this.aviso === 1 && !antes) { snd('alerta'); buzz(20); }
    this.stall = clamp(this.stall + (low ? dt / 2 : -dt * 2.5), 0, 1);
    if (low && (this.beepT -= dt) <= 0) { this.beepT = .34 - this.stall * .18; snd('estol'); buzz(15); }
    if (this.stall >= 1) { this.stall = 0; this.queda = .85; snd('esquiva'); }
    this.v.copy(fwd(this.yaw, this.pitch)).multiplyScalar(this.speed).y += this.lift * ar;

    // Perto do chão, continuar descendo vira pouso em pé.
    // Só em velocidade de pouso: vindo rápido demais ninguém freia por ela, e o rolamento fica com o jogador.
    const calma = this.speed < 14.5 * f && this.embalo < .3;
    if (this.alt < Math.max(2.6, -this.v.y * .5) && this.queda <= 0 && ((down && this.embalo < .3) || (calma && (this.pitch < -.12 || this.alt < .8) && sy < -.08 && !t))) this.flareNow();
  }

  runAct(a, dt) {
    const k = clamp(a.t / a.dur, 0, 1);
    if (a.k === 'sacode') sacode(this, k, dt);
    else if (a.k === 'interage') { if (this.mode !== 'ground' || !age(this, a.a, dt)) this.act = null; }
    else if (a.nome === 'rolamento') this.rolando(a, dt);
    else if (a.k === 'manobra') {
      if (a.dir && this.mode === 'fly') a.firme = (a.firme || 0) + (this.segura(a) ? dt : 0);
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
        // Um passo curto, nunca um salto até o alvo: a distância é por conta do jogador.
        const d = t ? V().copy(t.c).sub(this.c) : fwd(this.yaw); if (!a.air) d.y = 0; const l = d.length() || 1, gap = t ? l - t.r - 1.3 : 9;
        if (t) this.yaw = dampAng(this.yaw, yawOf(d), 20, dt);
        const w = d.multiplyScalar((gap < .1 ? 0 : 4.5) / l); if (gap > 0) w.addScaledVector(this.stickDir(), 2.5); this.v.lerp(w, 1 - Math.exp(-14 * dt));
      } else this.v.multiplyScalar(Math.exp(-9 * dt));
      if (m.giro) this.spinY = PI2 * clamp(a.t / (m.hit + .12), 0, 1);
      if (!a.done && a.t >= m.hit) {
        a.done = true;
        const n = this.strike(m.r || 2.9, m.d, { kb: m.kb, spike: m.spike, hang: a.air, around: m.giro, stop: m.stop || (m.kb || m.spike ? .1 : .055) });
        if (m.racha) { const p = V(this.p.x, this.p.y + .12, this.p.z).addScaledVector(fwd(this.yaw), 1.6); wave(p, '#fff2c4', 4.2, .4); burst(p, '#d9c79c', 18, 8, .18, .6, 12); snd('meteoro'); buzz(35); G.shake = Math.max(G.shake, .4); emit('racha'); }
        if (n && m.spike) emit('comboaereo');
      }
      // Segurar o ataque muda o golpe: no chão lança o inimigo, no ar vira meteoro.
      if (this.atkHeld && a.t > Math.max(.27, m.hit + .1) && a.n === 0) { if (a.air && this.air) this.meteor(); else if (!a.air) this.start({ k: 'lanca', dur: .5 }); }
    } else if (a.k === 'lanca') {
      if (!a.done && a.t > .2) { a.done = true; if (this.strike(3.2, 12, { launch: 17, stop: .09 })) emit('lanca'); snd('corte'); snd('asa'); this.p.y += .2; this.setMode('hover'); this.flap = 1; }
      this.v.set(0, a.done ? 17 * (1 - k * .7) : 0, 0);
    } else if (a.k === 'estocada') {
      this.v.copy(fwd(this.yaw)).multiplyScalar(k < .75 ? 15 : 7); if (this.air) { const t = this.target(4.5); if (t) this.v.y = clamp((t.c.y - this.c.y) * 5, -5, 5); }
      if (a.t > .08 && a.t < .32 && this.strike(2.3, 14, { kb: 7, stop: .07 }, a.seen)) emit('estocada');
      if (this.atkHeld && a.t > .34) { if (this.air) this.meteor(); else this.start({ k: 'lanca', dur: .5 }); }
    } else if (a.k === 'contra') {
      this.v.multiplyScalar(Math.exp(-10 * dt)); if (a.alvo.alive) this.yaw = dampAng(this.yaw, this.faceTo(a.alvo), 20, dt); this.spinY = PI2 * 2 * k;
      if (a.n < 3 && a.t > [.1, .24, .42][a.n]) { a.n++; const fim = a.n === 3; this.strike(3.8, fim ? 24 : 10, { around: true, kb: fim ? 12 : 0, stop: fim ? .13 : .05 }); snd('corte'); wave(this.c, '#ffe08a', fim ? 6 : 3.5, .3, G.camera.quaternion); if (fim) emit('contra'); }
    } else if (a.k === 'rajada') {
      if (this.mode === 'fly') this.v.copy(fwd(this.yaw, this.pitch)).multiplyScalar(this.speed *= Math.exp(-1.2 * dt)); else this.v.multiplyScalar(Math.exp(-5 * dt));
      if (!a.done && a.t > .15) {
        a.done = true; const t = this.target(12), d = this.mode === 'fly' ? fwd(this.yaw, this.pitch) : t ? V().copy(t.c).sub(this.c).normalize() : fwd(this.yaw); if (this.mode !== 'fly') this.yaw = yawOf(d);
        let n = blowShots(this.c, d); snd('vento'); snd('asa'); G.shake = .25; emit('rajada');
        for (const e of [...G.enemies]) { const q = V().copy(e.c).sub(this.c), l = q.length(); if (e.alive && e !== this.preso && l < 11 && q.dot(d) / l > .5) { n++; e.gust(d, 26 - l); } }
        for (let i = 0; i < 26; i++) burst(V().copy(this.c).addScaledVector(d, 1 + i * .35).add(V((Math.random() - .5) * i * .22, (Math.random() - .5) * i * .22, (Math.random() - .5) * i * .22)), '#e2fff6', 1, 4, .13, .45, 0);
        const w = V().copy(this.c).addScaledVector(d, 2), qt = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), d); wave(w, '#e2fff6', 3, .3, qt); wave(w.addScaledVector(d, 4), '#e2fff6', 6, .45, qt);
        if (n) this.gain(6); if (this.mode === 'hover') this.v.addScaledVector(d, -9);
      }
    } else if (a.k === 'agarra') this.v.multiplyScalar(Math.exp(-6 * dt));
    else if (a.k === 'arremesso') {
      if (this.mode === 'fly') this.v.copy(fwd(this.yaw, this.pitch)).multiplyScalar(this.speed); else this.v.multiplyScalar(Math.exp(-6 * dt));
      const e = this.preso;
      if (!a.done && a.t > .13) {
        a.done = true; this.preso = null;
        if (e?.alive) {
          const o = this.lock && this.lock !== e && this.lock.alive ? this.lock : null; // mira em outro travado, senão para a frente. Puxar o direcional para baixo joga no chão
          const d = I.sy < -.5 && this.mode === 'hover' ? fwd(this.yaw).multiplyScalar(.35).setY(-1).normalize() : o ? V().copy(o.c).sub(this.c).normalize() : fwd(this.yaw, this.mode === 'fly' ? this.pitch : .08);
          if (this.mode !== 'fly' && o) this.yaw = yawOf(d);
          e.st = 'solto'; e.t = 1.8; e.jogado = true; e.v.copy(d).multiplyScalar(31); snd('corte'); snd('asa'); G.shake = .2; emit('arremessa');
        }
      }
    } else if (a.k === 'rasante') { // golpe em voo: ela segue pilotando enquanto corta
      this.fly(dt, Math.min(1, Math.hypot(I.sx, I.sy)), !!I.held.asa, false); if (this.mode !== 'fly') { this.act = null; return; }
      a.sp = this.speed; this.dashHit(a);
    } else if (a.k === 'mergulho') {
      if (a.t < .26) { this.v.multiplyScalar(Math.exp(-8 * dt)); this.v.y = 5; this.spinX = PI2 * clamp(a.t / .26, 0, 1); a.y0 = Math.max(a.y0, this.p.y); }
      else {
        this.spinX = 0; const h = this.stickDir().multiplyScalar(13); this.v.set(h.x, -48, h.z); // o jogador mira a queda com o direcional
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
    if (this.strike(3, Math.round(12 + a.sp), { dir: fwd(this.yaw, this.pitch), kb: 12, stop: .11 }, a.seen)) { emit('rasante'); snd('corte'); if (a.sp > 29) G.toast('Rasante veloz!', 'bom'); }
  }
  impact(a) {
    const fall = Math.max(0, a.y0 - this.p.y), r = 5 + Math.min(4.5, fall * .1);
    this.strike(r, Math.round(18 + Math.min(45, fall)), { around: true, kb: 9, launch: 7, stop: .12 }); emit('meteoro'); snd('meteoro'); buzz(70); G.shake = .8;
    const p = V(this.p.x, this.p.y + .15, this.p.z); wave(p, '#fff2c4', r * 1.3, .55); wave(p, '#8dffe4', r, .4); burst(p, '#d9c79c', 34, 13, .24, .8, 14);
    this.mode = 'ground'; this.pitch = 0; this.v.set(0, 0, 0); this.start({ k: 'pouso', dur: .42 }); this.inv = .4;
  }
  segura(a) { return ({ dir: I.sx, esq: -I.sx, cima: I.sy, baixo: -I.sy })[a.dir] > .45; }
  finish(a) {
    if (a.nome === 'rolamento') { this.tropeco = 1; this.ph = 0; emit('rolamento'); }
    if (a.nome === 'looping') { this.pitch = 0; this.speed = Math.min(this.limite, a.sp + 2); }
    if (a.nome === 'reversao') { this.yaw += Math.PI; this.pitch = 0; this.roll = 0; this.speed = Math.min(this.limite, a.sp + 1); }
    // Acrobacia pede controle: segurar o direcional para o lado da manobra. A experiência de voo perdoa mais.
    if (a.k === 'manobra' && a.dir && this.mode === 'fly') {
      if (a.firme / a.dur >= lerp(.6, .35, (this.voo - 1) / 9)) { this.speed = Math.min(this.limite, this.speed + 3); this.gain(8); this.fol = Math.min(this.folMax, this.fol + 8); G.toast(NOME[a.nome] + (a.nome === 'reversao' ? ' limpa!' : ' limpo!'), 'bom'); emit(a.nome + '_ok'); G.ganhaVoo?.(6); }
      else { this.speed *= a.nome === 'tonneau' ? .85 : .62; if (a.nome !== 'tonneau') { this.treme = .8; G.shake = .25; } G.toast('Saiu torto, segure o direcional', 'ruim'); G.ganhaVoo?.(2); }
    }
    if (a.k === 'rasante') this.speed = Math.min(this.limite, a.sp);
    if (a.k === 'vendaval') { this.strike(8, 26, { around: true, kb: 18, launch: 9, stop: .14 }); this.foco = 0; wave(this.c, '#fff', 11, .6); G.shake = .7; snd('meteoro'); }
    if (this.mode === 'fly') this.v.copy(fwd(this.yaw, this.pitch)).multiplyScalar(this.speed);
  }

  checkRings() {
    for (const r of rings) if (r.cd <= 0 && r.m.position.distanceTo(this.c) < 3.6) {
      r.cd = 14; emit('anel'); if (G.fp) emit('olhos'); snd('anel'); this.fol = this.folMax; this.gain(6); G.ganhaVoo?.(5); if (this.mode === 'fly') this.speed = Math.min(this.limite, this.speed + 6);
      wave(r.m.position, '#ffe08a', 7, .5, r.m.quaternion); burst(this.c, '#ffe08a', 14, 8, .12, .5, 0);
    }
  }

  // Mãos por cima da pose: armas, arco, escudo e objetos.
  maos(dt) {
    const a = this.act, c = this.corda, luta = !!a && ['golpe', 'estocada', 'lanca', 'contra', 'mergulho', 'rasante', 'dor'].includes(a.k), ocupa = !!a && !luta && !['pouso', 'interage'].includes(a.k);
    if (this.guard > 0 && this.ars.tem('escudo') && !a) { // escudo à frente, de face para o perigo
      const f = fwd(this.yaw, this.mode === 'fly' ? this.pitch : 0); this.corpo.pede('L', V(this.c.x, this.c.y + (G.fp ? -.08 : .2), this.c.z).addScaledVector(f, G.fp ? .5 : .42).addScaledVector(right(this.yaw), G.fp ? -.24 : -.06), { k: 26, q: olhaPara(V().copy(right(this.yaw)), UP), polo: V(1, -.8, 0) });
    }
    if (!a || a.k === 'pouso') usaItem(this, dt);
    this.ars.atualiza(dt, { luta, deitada: ocupa || this.dead || !!this.preso || (this.mode === 'fly' && !luta) || (a?.k === 'interage'), puxa: c && this.ars.naMao && !this.ars.ocupado ? clamp(c.t / .85, 0, 1) : null, mira: c?.d || (this.folga > 0 && !a ? this.miraF : null) });
    const l = this.maoMagia, voa = this.mode === 'fly';
    if (this.conjurando && (voa || l === 'R' || this.tk)) this.corpo.pede(l, V().copy(this.c).addScaledVector(this.rumo(), voa ? 1.05 : .75).addScaledVector(right(this.yaw), l === 'L' ? -.2 : .2).add(V(0, voa ? -.02 : G.fp ? .22 : .32, 0)), { k: 20 });
    this.escondeMaos(dt); this.corpo.aplica(dt); const alvoO = this.olhar; this.luzO = Math.max(0, damp(this.luzO || 0, alvoO ? alvoO : -.06, alvoO ? 14 : 2.2, dt)); this.h.roupeiro.brilhaOlhos(this.luzO, this.luzO ? G.camera.position.distanceTo(this.c) : 0); this.h.root.updateMatrixWorld(true); mantem(this, dt); brilho(this, this.magia, this.dead || !this.conjurando || this.magT > .06 ? 0 : this.tk ? .8 : clamp(this.carga / .55, 0, 1) + (this.carga > .55 ? .5 : 0), l);
  }
  // Em primeira pessoa as mãos ficam fora da vista e só sobem quando têm o que fazer.
  escondeMaos(dt) {
    const a = this.act, s = this.ars, J = this.h.J, voa = this.mode === 'fly', perigo = G.enemies.some(e => e.alive && !e.d.treino && e.c.distanceTo(this.c) < 16);
    if (a && ['golpe', 'estocada', 'lanca', 'contra', 'mergulho', 'rasante', 'vendaval'].includes(a.k) || this.guard > 0 || this.corda || (s.ocupado && s.naMao)) this.bate0 = 6; else this.bate0 -= dt;
    const luta = this.bate0 > 0 || (perigo && !voa), magia = this.preso || ['rajada', 'agarra', 'arremesso', 'vendaval'].includes(a?.k), troca = [...(s.passo?.itens || []), ...s.fila.flatMap(f => f.itens)];
    for (const l of ['L', 'R']) {
      const quer = !G.fp || !!magia || (this.conjurando && l === this.maoMagia) || this.tk?.lado === l || this.carrega?.lado === l || (a?.k === 'interage' && a.a.fase !== 'chega' && a.a.maos.includes(l)) || (luta && !s.livre(l)) || !!this.corda || troca.some(i => s.itens[i].m.mao === l || s.itens[i].m.duas);
      this.vis[l] = G.fp ? damp(this.vis[l], quer ? 1 : 0, quer ? 13 : 6, dt) : 1; const v = this.vis[l], arm = J['arm' + l];
      arm.visible = v > .04; if (G.fp && voa) arm.position.set(l === 'R' ? -.34 : .34, .52, .3); else arm.position.set(l === 'R' ? -.185 : .185, .29, 0);
      arm.position.y -= (1 - v) * .6; // recolhe para baixo da vista
    }
  }

  animate(dt, held) {
    const h = this.h, a = this.act, t = G.time, m = this.mode, sp = Math.hypot(this.v.x, this.v.z);
    // wy: asa para trás, wz: asa para cima, wf: dobra da ponta
    let pose, k = 13, lean = 0, wy = 1.2, wz = .95, wf = -1.25, wk = 9, low = 0, tip, desl = 0; this.bob = 0; let asym = 0;
    if (m === 'ground' && this.nada && !this.dead) { const n = poseNado(this, sp, dt); pose = n.pose; lean = n.lean; this.bob = n.sobe; this.rema = n.impulso; k = 14; this.ph = 0; this.roll = damp(this.roll, 0, 8, dt); { const d = clamp((lean - .12) / 1.26, 0, 1); wy = lerp(1.2, .22, d); wz = lerp(.95, .5, d); wf = lerp(-1.25, -1.5, d); } // nadando, as asas deitam ao longo das costas
      if (held && this.asaT > .1) { wz = 1.2; wf = -.5; wy = .5; } }
    else if (m === 'ground') {
      if (sp > .35 && !this.dead) {
        const u = this.ph % 1, fw = this.v.dot(fwd(this.yaw)) / sp, lado = this.v.dot(right(this.yaw)) / sp, a = passada(u, sp / h.esc, fw, lado); this.ph += dt * gait(sp / h.esc).hz;
        pose = a.pose; k = 38; this.bob = -a.dip; desl = a.desl; if (Math.floor(this.ph * 2) > Math.floor((this.ph - dt * gait(sp / h.esc).hz) * 2) && sp > (this.agua ? 1 : 2.5) && !this.act) { snd(this.agua > .05 ? 'agua' : 'pisa'); if (sp > 6 && !this.agua) burst(this.p, '#d8cf9a', 2, 1.6, .07, .35, 2); }
      } else { pose = POSES.idle(t); this.ph = 0; }
      if (!a) this.spinZ = 0;
      if (this.tropeco > 0 && !a && sp > .35) { // corrida desengonçada: tronco adiantado, braços rodando e asas buscando equilíbrio
        const c = Math.min(1, this.tropeco * 1.25), o = this.ph * PI2, mexe = (n, v) => { pose[n] = [0, 1, 2].map(i => lerp((pose[n] || [0, 0, 0])[i], v[i], c)); };
        mexe('armL', [-.7 + Math.sin(t * 12) * 1.2, 0, 1.15 + Math.cos(t * 12) * .35]); mexe('elbowL', [-.35, 0, 0]); mexe('armR', [-.5 + Math.cos(t * 10) * 1.1, 0, -1.15 - Math.sin(t * 10) * .35]); mexe('elbowR', [-.35, 0, 0]);
        pose.chest = [pose.chest[0] + .36 * c, pose.chest[1], pose.chest[2] + Math.sin(o) * .28 * c]; pose.head = [pose.head[0] - .22 * c, pose.head[1], pose.head[2] - Math.sin(o) * .2 * c];
        lean = (.32 + Math.sin(t * 7) * .16) * c; this.spinZ = Math.sin(o) * .2 * c; this.bob -= .05 * c * (1 + Math.sin(t * 7)); wy = lerp(wy, .35, c); wz = lerp(wz, .5 + Math.sin(t * 9) * .4, c); wf = lerp(wf, -.45, c); asym = Math.sin(o) * .6 * c;
      }
      const gira = angDiff(this.girou, this.yaw) / Math.max(dt, .001); this.roll = damp(this.roll, clamp(-gira * sp * .012, -.32, .32), 8, dt); // entra na curva
      if (held && this.asaT > .1 && !a) { pose = POSES.crouch(); low = -.38; wz = 1.2; wf = -.5; wy = .5; }
    } else if (m === 'fall') { pose = this.jogada ? POSES.hurt() : POSES.jump(); wy = .5; wz = .5; wf = this.jogada ? -1.1 : -.5; }
    else {
      // Cada batida empurra o corpo: ele sobe quando a asa desce.
      const cai = m === 'hover' ? !this.flare && this.v.y < -2.5 : this.pitch < -.16 || !!I.held.descer;
      // As asas só batem sozinhas quando ela está parada no ar. Em movimento ficam abertas e firmes, até o jogador bater.
      const prev = this.wp, parada = m === 'hover' ? 1 - clamp((Math.hypot(this.v.x, this.v.z) - 1) / 2.5, 0, 1) : 0;
      if (this.bate) this.fase = faseBatida(this.bate.t);
      this.sobe = damp(this.sobe, this.bate ? 1 : 0, this.bate ? 26 : 6, dt); this.desce = damp(this.desce, cai && !this.bate ? 1 : 0, 5, dt);
      const want = this.flare ? 1.15 : cai ? 0 : m === 'hover' ? .85 * parada : this.queda > 0 ? .3 : 0;
      this.amp = damp(this.amp, want, 5, dt); this.wp += dt * (this.flare ? 2.7 : m === 'hover' ? 1.75 : 1.45);
      if (Math.floor(this.wp) > Math.floor(prev) && this.amp > .4) snd('asa');
      let s = stroke(this.wp) * this.amp, lag = stroke(this.wp - .13) * this.amp, rise = this.wp % 1 > DOWN ? Math.sin((this.wp % 1 - DOWN) / (1 - DOWN) * Math.PI) * this.amp : 0;
      if (this.flap > 0) { // impulso: arma as asas lá no alto e bate com tudo
        const q = 1 - this.flap, b = x => x < .22 ? Math.sin(x / .22 * Math.PI / 2) * 1.5 : x < .52 ? 1.5 * Math.cos((x - .22) / .3 * Math.PI) : -1.5 * (1 - (x - .52) / .48);
        s = b(q); lag = b(Math.max(0, q - .09)); rise = 0; this.wp = .5;
      }
      this.bob = -s * .13; wk = 42;
      if (m === 'hover') {
        const go = this.v.dot(fwd(this.yaw)); pose = POSES.hover(t); lean = clamp(go * .125, -.8, 1.12) + s * .07;
        wz = .3 + s * .72; wy = .3 - s * .4; tip = -.1 - lag * .3; wf = -.12 - rise * .75 + (lag - s) * .35;
        // Em movimento a batida vira remada: asa recolhida vai à frente, abre e puxa o vento para trás. De ré, o contrário.
        const rem = clamp(Math.hypot(this.v.x, this.v.z) / 7, 0, 1) * Math.min(1, this.amp * 1.3), dir = go < -2 ? -.75 : 1;
        if (rem > .02) { wy = lerp(wy, .1 - s * 1.05 * dir, rem); tip = lerp(tip, -lag * .75 * dir, rem); wz = lerp(wz, .12 + rise * .5, rem); wf = lerp(wf, .02 - rise * 1.45, rem); lean += -s * .1 * rem * dir; }
        if (!cai && !this.flare) { const q = (1 - Math.min(1, this.amp * 1.2)) * (1 - parada); wy = lerp(wy, .14, q); wz = lerp(wz, .3, q); wf = lerp(wf, .03, q); tip = lerp(tip, Math.sin(t * 1.7) * .03, q); asym = clamp(this.v.dot(right(this.yaw)) / 9, -1, 1) * q; }
        if (cai) { const q = 1 - Math.min(1, this.amp * 1.4); wy = lerp(wy, .4, q); wz = lerp(wz, .58, q); wf = lerp(wf, -.78, q); lean += .24 * q; tip = lerp(tip, .15, q); asym = clamp(this.v.dot(right(this.yaw)) / 9, -1, 1) * q; }
        pose.legL[0] += clamp(go, 0, 9) * .06; pose.legR[0] += clamp(go, 0, 9) * .04; pose.head = [-.05 - lean * .55, 0, 0];
        if (this.sobe > .01) { // escalando o ar, corpo levemente para cima
          const c = this.sobe, g = degrau(this.fase), e = encolhe(this.fase); this.bob = lerp(this.bob, -g * .2, c);
          wz = lerp(wz, .22 + g * 1.02 + e * .12, c); wy = lerp(wy, .1 - g * .3 + e * .45, c); wf = lerp(wf, .06 - e * 1.75, c); tip = lerp(tip, -degrau(this.fase - .08) * .3, c); lean -= (.07 + g * .03) * c;
          const deita = clamp(lean / 1.42, 0, 1) * c; wy = lerp(wy, .1 + g * 1.05, deita); wz = lerp(wz, .26 + g * .14, deita); // deitada, a asa puxa para baixo e não para trás
          if (c > .5) { pose.chest = [-.09 - g * .05, 0, 0]; pose.head = [-.08 - lean * .5, 0, 0]; pose.legL = [-.32 + g * .14, 0, .05]; pose.kneeL = [.62 - g * .2, 0, 0]; pose.legR = [.1 + g * .1, 0, -.05]; }
        }
        if (this.flare || (I.held.descer && this.alt < 3.5)) { pose = POSES.pousa(); lean = -.38 + s * .06; wy = -.1 - s * .5; }
        if (this.freia) { // pernas lá na frente, tronco para trás e asas em concha empurrando o vento
          const b = this.freia, u = (b.t - ARMA) / BATE, g = lerp(.65, 1, b.forca) * lerp(1, .55, clamp(u / b.n, 0, 1)), arma = Math.sin(clamp(b.t / ARMA, 0, 1) * Math.PI / 2);
          s = u < 0 ? arma : stroke(u); lag = u < 0 ? arma : stroke(Math.max(0, u - .12)); rise = u > 0 && u % 1 > DOWN ? Math.sin((u % 1 - DOWN) / (1 - DOWN) * Math.PI) : 0;
          pose = POSES.freia(g, s); k = 17; lean = -.8 * g + s * .17 * g; this.bob = -s * .13 * g; this.wp = .5; this.amp = 1;
          wy = -.05 + s * 1.05; wz = .22 + rise * .45; wf = .04 - rise * 1.1; tip = lag * .7; asym = 0;
        }
      } else {
        const fast = clamp((this.speed - 16) / 16, 0, 1), dive = clamp(-this.pitch, 0, 1), glide = 1 - Math.min(1, this.amp), r = this.roll;
        lean = 1.42 + s * .13; pose = POSES.fly(t, fast);
        wy = .12 + s * .85 + dive * .3; tip = lag * .62; wz = .2 - dive * .2; wf = .03 - rise * .95 - dive * .2; wz += s * .24;
        // Nivelada, asas esticadas. Descendo, elas se encolhem e o corpo aponta de leve para baixo.
        const d = this.desce * glide; wy += -dive * .18 * d + Math.sin(t * 1.7) * .03 * glide * (1 - d); wz -= d * (.34 + fast * .12); wf -= d * (.5 + fast * .2); lean += d * .15;
        if (this.sobe > .01) {
          const c = this.sobe, g = degrau(this.fase), e = encolhe(this.fase); this.bob = lerp(this.bob, -g * .2, c);
          wy = lerp(wy, .1 + g * 1.12, c); wz = lerp(wz, .24 + g * .12 - e * .1, c); wf = lerp(wf, .05 - e * 1.6, c); tip = lerp(tip, degrau(this.fase - .08) * .4, c); lean = lerp(lean, 1.42 + Math.max(0, this.pitch) * .22 - g * .04, c); // o corpo sobe menos inclinado do que o caminho
        }
        if (cai) asym = clamp(r, -1, 1) * glide;
        // O corpo entra na curva: tronco torce, cabeça procura o destino, pernas acompanham.
        pose.chest = [-.12 - s * .12 - this.pitch * .2, r * .3, -r * .22]; pose.head = [-.85, -r * .2, r * .5]; pose.pelvis = [s * .08, r * .15, r * .18];
        pose.legL = [pose.legL[0] + s * .16, 0, .03 + r * .12]; pose.legR = [pose.legR[0] + s * .16, 0, -.03 + r * .12];
        if (this.guard || I.held.descer) { wy = -.35 + s * .3; wz = .4; wf = .05; lean = .75; }
        const shake = Math.max(this.stall, this.aviso === 1 ? .25 : 0) * Math.sin(t * 48); wz += shake * .22; wf += shake * .3; this.bob += shake * .05;
      }
    }
    if (this.guard > 0 && m !== 'fly') { pose = { ...pose, ...(m === 'ground' && sp > .35 ? soTronco(POSES.guard()) : POSES.guard()) }; k = 30; wy = -.75; wz = .1; wf = -.75; wk = 20; }
    if (!this.act || this.act.k === 'pouso') { // cada arma muda o jeito de carregar os braços
      const s = this.ars, corre = m === 'ground' && sp > .35 && !this.nada, bal = corre && pose.armL ? pose.armL[0] - .1 : 0;
      if (!this.nada && !s.itens.espada.mao && !s.itens.machado.mao) pose = { ...pose, ...(corre ? { armR: [.1 - bal, 0, -.16], elbowR: [Math.min(-.3, pose.elbowL?.[0] ?? -.3), 0, 0] } : m === 'ground' ? { armR: [.04, 0, -.2], elbowR: [-.28, 0, 0] } : {}), handR: [0, 0, 0] };
      if (s.itens.escudo.mao && m !== 'fly') pose = { ...pose, armL: [(corre ? -.35 : -.25) + bal * .3, 0, .3], elbowL: [-1.15, 0, 0] };
      if (s.itens.arco.mao && m !== 'fly') pose = { ...pose, armL: [(corre ? -.2 : -.1) + bal * .4, 0, .3], elbowL: [-.5, 0, 0], handL: [.1, 0, 0] };
    }
    if (this.corda) { // tronco de lado, como arqueira: ombro esquerdo para o alvo
      const q = smooth(.1, .45, this.corda.t), tr = m === 'fly' ? .35 : 1; pose = { ...pose, ...(m === 'ground' && sp <= .35 ? { legL: [-.32, 0, .1], kneeL: [.2, 0, 0], legR: [.28, -.5, -.12], kneeR: [.22, 0, 0], footR: [-.1, 0, 0] } : {}), chest: [(pose.chest?.[0] || 0) * .4, -.95 * q * tr, 0], head: [(pose.head?.[0] || 0) * (m === 'fly' ? 1 : .4), .88 * q * tr, 0] }; k = Math.max(k, 22);
    }
    if (this.preso) pose = { ...pose, armL: [-1.35, 0, .25], elbowL: [-.25, 0, 0], armR: [-1.35, 0, -.25], elbowR: [-.25, 0, 0], handR: [1.2, 0, 0] };
    if (this.conjurando && m !== 'fly' && this.maoMagia === 'L') { pose = { ...pose, ...(m === 'ground' && sp > .35 ? soTronco(POSES.cast()) : POSES.cast()) }; k = 34; }
    if (a) {
      if (a.k === 'interage') {
        const u = poseUso(this, a.a); if (u) { pose = u.pernas || sp <= .35 ? { ...pose, ...u.pose } : { ...pose, ...soTronco(u.pose) }; low = u.low; lean = u.lean || 0; k = u.k; }
      }
      if (a.k === 'golpe') { pose = SLASH[a.m.s][a.t < a.m.hit * .72 ? 0 : 1]; k = 30; if (a.air) lean = .25; }
      if (a.k === 'estocada') { pose = { ...SLASH.dir[1], chest: [.1, .5, 0], armR: [-1.55, 0, .05], elbowR: [0, 0, 0], handR: [1.5, 0, 0] }; k = 34; lean = a.air || m !== 'ground' ? .9 : .45; }
      if (a.k === 'contra') { pose = SLASH[a.n % 2 ? 'esq' : 'dir'][1]; k = 34; wy = .5; wz = .5; wf = -.6; }
      if (a.k === 'rajada') { const v = a.t < .14; pose = { ...pose, chest: [v ? -.4 : .35, 0, 0], armL: v ? [.7, 0, 1] : [-1.4, 0, .5], armR: v ? [.7, 0, -1] : [-1.4, 0, -.5] }; k = 28; wk = 34; wy = v ? 1.15 : -1.25; wz = .25; wf = v ? -.3 : .1; tip = v ? .5 : -.7; asym = 0; }
      if (a.k === 'agarra') { pose = { ...pose, armL: [-1.5, 0, a.t < .12 ? .8 : 0], armR: [-1.5, 0, a.t < .12 ? -.8 : 0], chest: [.25, 0, 0] }; k = 30; }
      if (a.k === 'arremesso') { pose = { ...pose, ...(a.t < .13 ? { chest: [-.4, -.6, 0], armL: [-2.6, 0, .2], armR: [-2.6, 0, -.2] } : { chest: [.5, .5, 0], armL: [-1, 0, .1], armR: [-1, 0, -.1] }) }; k = 30; }
      if (a.k === 'lanca') { pose = SLASH.sobe[a.t < .16 ? 0 : 1]; k = 30; if (a.t < .16) low = -.25; }
      if (a.k === 'rasante') { pose = { ...POSES.fly(t, 1), ...armOnly(SLASH.dir[a.t > .1 ? 1 : 0]) }; k = 26; lean = 1.15; }
      if (a.k === 'mergulho') { pose = SLASH.mergulho[a.t < .26 ? 0 : 1]; k = 24; lean = a.t < .26 ? 0 : .9; wy = 1.1; wz = .9; wf = -1.1; }
      if (a.k === 'vendaval') { pose = { ...POSES.star(), armL: [0, 0, 1.5], armR: [0, 0, -1.5] }; wz = .1; wf = 0; wy = 0; }
      if (a.k === 'sacode') { const u = Math.sin(clamp(a.t / a.dur, 0, 1) * Math.PI), w = Math.sin(a.t * 44); pose = { ...pose, chest: [.3 * u, w * .14 * u, w * .07 * u], head: [.15 * u, -w * .3 * u, w * .16 * u], armL: [-.35 * u, 0, .2 + .5 * u], armR: [-.35 * u, 0, -.2 - .5 * u], elbowL: [-.6, 0, 0], elbowR: [-.6, 0, 0] }; k = 30; wy = lerp(1.2, .55, u); wz = lerp(.95, .5 + w * .32, u); wf = lerp(-1.25, -.45 + w * .3, u); wk = 40; }
      if (a.k === 'dor') { pose = POSES.hurt(); k = 24; }
      if (a.k === 'pouso') { pose = POSES.crouch(); k = 22; low = -.38; }
      if (a.k === 'manobra') {
        k = 24; wk = 18;
        if (a.nome === 'tonneau') { wy = .8; wz = -.1; wf = -.7; }
        else if (a.nome === 'looping' || a.nome === 'reversao') { pose = { ...POSES.fly(t, 1), chest: [-.35, 0, 0], armL: [.2, 0, 1.1], armR: [.2, 0, -1.1] }; wy = -.1; wz = .15; wf = 0; }
        else if (a.nome === 'rolamento') {
          const q = a.q || 0;
          if (!a.toque) { pose = POSES.pousa(); pose.legL = [-1.05, 0, .1]; pose.legR = [-.75, 0, -.1]; lean = -.4; wy = -.15; wz = .5; wf = .02; k = 18; }
          else if (q < .08) { pose = POSES.crouch(); lean = .25; wy = .9; wz = .9; wf = -1; k = 34; }
          else if (a.torto) { pose = POSES.hurt(); wy = .4; wz = .5 + Math.sin(t * 22) * .4; wf = -.5; k = 20; }
          else if (q < .78) { pose = POSES.tuck(); wy = 1.15; wz = .7; wf = -1.3; k = 30; }
          else { pose = POSES.crouch(); wy = .5; wz = .7; wf = -.6; k = 22; }
        }
        else if (a.estrela) pose = POSES.star(); else if (a.nome === 'mortal' && a.s < 0 && a.t < .22) pose = POSES.arch(); else { pose = POSES.tuck(); wy = 1.1; }
      }
    }
    if (G.fp) { // vista de dentro: as asas avançam para aparecer nos cantos e a espada fica à mão
      if (m === 'fly') { lean = Math.max(lean, 1.42); wz += .4; wy = wy * .62 + .1; if (a?.k === 'rasante') pose = { ...pose, chest: [-.1, 0, 0], armR: a.t < .1 ? [-2.5, 0, -.7] : [-2.7, 0, .8], elbowR: [-.1, 0, 0], handR: [.55, 0, 0] }; }
      else if (!a && !this.freia && !this.preso && this.guard <= 0 && !this.conjurando) pose = { ...pose, armR: [-.95, 0, -.12], elbowR: [-.75, 0, 0], handR: [1, .25, 0] };
    }
    if (this.dead) { pose = POSES.hurt(); lean = m === 'ground' ? -1.45 : -.6; if (m === 'ground') low = -.8; }
    if (a?.nome !== 'rola' && !a?.toque) this.drop = damp(this.drop, low, 16, dt);
    this.girou = this.yaw; if (m !== 'fly') { this.pitch = damp(this.pitch, 0, 8, dt); if (m !== 'ground') this.roll = damp(this.roll, m === 'hover' ? clamp(this.v.dot(right(this.yaw)) * .075, -.65, .65) : 0, 7, dt); }
    // Na freada o corpo balança como mola: passa do ponto, volta e assenta.
    this.mola = Math.max(0, this.mola - dt);
    if (this.mola > 0 && m === 'hover' && !a) { this.leanV += ((lean - this.leanX) * 95 - this.leanV * 10) * dt; this.leanX += this.leanV * dt; }
    else { this.leanX = damp(this.leanX, lean, 9, dt); this.leanV = 0; }
    h.pose(pose, k, dt); h.J.pelvis.position.x = damp(h.J.pelvis.position.x, a ? 0 : desl, k, dt); this.asym = damp(this.asym, asym, 7, dt); h.setWing(wy, wz, wf, wk, dt, tip, this.asym); h.flow(this.v.length(), m !== 'ground', this.leanX, dt);
    h.lean.rotation.x = this.leanX; h.root.position.copy(this.c).y += h.esc - 1 + (this.drop + this.bob) * h.esc;
    h.root.rotation.set(-this.pitch + this.spinX, this.yaw + this.spinY, this.roll * (G.fp && m === 'fly' ? G.opt.calma ? .1 : .42 : 1) + this.spinZ);
    h.root.visible = !(this.inv > 0 && !a && !this.dead && Math.sin(t * 45) > .4);
    { const voa = G.fp && m === 'fly'; h.dentro(G.fp, voa, voa && a?.k !== 'rasante'); } if (G.fp && a?.k === 'manobra' && ['rola', 'mortal', 'rolamento'].includes(a.nome)) h.root.visible = false; // o corpo girando taparia a vista
    h.root.updateMatrixWorld(true); this.maos(dt); h.root.updateMatrixWorld(true);
    this.swordTrail.update(!!a && ['golpe', 'lanca', 'rasante', 'mergulho', 'vendaval', 'estocada', 'contra'].includes(a.k), ...(this.ars.fio || this.tips0).map(o => o.getWorldPosition(V())));
    this.tips.forEach((tr, i) => {
      const p = G.opt.asas ? h.wings[i].tip.getWorldPosition(V()) : V().copy(this.c).addScaledVector(right(this.yaw), i ? .5 : -.5);
      tr.update(m === 'fly' && (this.speed > 17 || a?.k === 'manobra'), p, V(p.x, p.y + .07, p.z));
    });
    const gy = floorAt(this.p.x, this.p.z, this.p.y); this.blob.visible = this.p.y > gy - .1; this.alt = this.p.y - gy; this.blob.position.set(this.p.x, gy + .07, this.p.z);
    this.blob.scale.setScalar(1 + clamp(this.alt * .05, 0, 2)); this.blob.material.opacity = m === 'ground' && G.sun.castShadow ? .22 : .42;
  }
}
