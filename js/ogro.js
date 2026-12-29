// O ogro: 3 metros, bruto e dono do pedaço. Avisa, bate o pé e, se ela não sair, vem com chute, soco e martelo de tronco. Contra quem voa, pedra arrancada do chão.
import { T, G, V, clamp, damp, dampAng, rnd, fwd, yawOf, angDiff, smooth, lerp, merge, toon, solid } from './core.js';
import { floorAt, collide } from './world.js';
import { burst, wave, snd, buzz } from './fx.js';
import { corpoDe } from './criatura.js';

const PASSO = 2.75; // giro da passada por metro andado: com isso o pé não escorrega
// O martelo: um tronco atravessado num cabo, amarrado com corda. Preso à mão direita, gira dentro do punho.
let geoM; const casca = '#5b3d28', casca2 = '#8d6743', corte = '#c79a62', corda = '#c9b48a';
function fazMartelo(m) {
  const cil = (a, b, h, n = 9) => new T.CylinderGeometry(a, b, h, n), deita = [Math.PI / 2, 0, 0];
  geoM ??= merge([
    { g: cil(.03, .038, 1.12, 7), c: casca, c2: casca2, p: [0, 0, .36], r: deita }, { g: cil(.05, .05, .05, 7), c: corda, p: [0, 0, -.19], r: deita },
    { g: cil(.125, .14, .52, 9), c: casca, c2: casca2, p: [0, 0, .86] }, { g: cil(.112, .112, .53, 9), c: corte, p: [0, .003, .86] },
    { g: cil(.142, .146, .035, 9), c: corda, p: [0, .1, .86] }, { g: cil(.147, .151, .035, 9), c: corda, p: [0, -.1, .86] }, { g: cil(.02, .035, .14, 5), c: casca, p: [.13, .14, .9], r: [.3, 0, -1] },
  ], true);
  m.clava = new T.Group(); m.clava.position.set(-.03, -.115, .035); m.matM = toon(); m.clava.add(solid(geoM, m.matM, .01)); m.J.handR.add(m.clava); m.cl = [0, 0, 0];
}
export function corpoOgro() {
  const m = corpoDe('ogro', rnd(.92, 1)); m.cur = {}; for (const k in m.J) m.cur[k] = [0, 0, 0]; m.bar = V(); m.barV = V(); fazMartelo(m);
  m.blob = new T.Mesh(new T.CircleGeometry(1.05, 20), new T.MeshBasicMaterial({ color: '#18202e', transparent: true, opacity: .38, depthWrite: false })); m.blob.rotation.x = -Math.PI / 2; m.blob.position.y = .05; m.g.add(m.blob);
  m.solta = () => { m.matM.dispose(); m.esq.dispose(); m.blob.geometry.dispose(); m.blob.material.dispose(); }; return m;
}

// ---------- decisões ----------
// Como um gigante de Skyrim: quem fica longe é ignorado; quem chega perto leva dois avisos; quem insiste, encosta ou ataca, apanha.
const AVISA = 15, INSISTE = 6, LARGA = 42, CEU = 42; // metros: onde começa o aviso, onde ele perde a paciência, onde desiste. CEU: velocidade com que a martelada joga para cima
// Sem defesa, uma martelada ou uma varrida do ogro mata no nível 1. A evolução dela vai tirando esse peso.
const forca = (e, P, dano) => dano * e.pow * (P.alvo ? .35 : lerp(1, .4, (G.nivel - 1) / 9));
const LEVA = { chute: [.55, .6], soco: [.55, .55], varre: [.7, .65], marreta: [.95, .85], carga: [.9, 1.7], pedra: [1.15, .5] }; // aviso e duração
export function pensaOgro(e, dt, P, to, dist, flat, y) {
  if (e.aliado > 0) e.raiva = true; const alto = to.y > 3.2 * e.k, perto = flat < 3.6 * e.k; let vai = 0, rumo = e.yaw;
  const avisa = kind => { e.kind = kind; e.warn(LEVA[kind][0]); e.bateu = false; e.t0 = e.t; if (kind === 'marreta' || kind === 'carga') snd('urro'); };
  const pega = (dano, de, max, abre) => flat < max * e.k && Math.abs(to.y) < 2.7 * e.k && Math.abs(angDiff(e.yaw, y)) < abre ? P.hurt(forca(e, P, dano), e.c, e) : 'nada';
  if (!e.raiva && e.st === 'livre') { // na dele: passeia perto de casa
    e.vigia = Math.max(0, (e.vigia || 0) - dt);
    if (dist < INSISTE * e.k + 1) enfurece(e);
    else if (dist < AVISA) { e.yaw = dampAng(e.yaw, y, 4, dt); if (e.t <= 0 && Math.abs(angDiff(e.yaw, y)) < .5) { if ((e.avisos = (e.avisos || 0) + 1) > 2) enfurece(e); else { e.st = 'ameaca'; e.t = e.dura = 2.3; e.bateu = false; snd('urro'); if (e.avisos === 1) G.toast('O ogro quer você longe', 'ruim'); } } }
    else {
      if (dist > AVISA + 6) e.avisos = 0;
      if (e.t <= 0) { e.t = rnd(3, 6); e.passeio = Math.random() < .6 ? V(e.home.x + rnd(-8, 8), 0, e.home.z + rnd(-8, 8)) : null; }
      if (e.passeio) { const d = V().copy(e.passeio).sub(e.p).setY(0); if (d.length() > 1) { e.yaw = dampAng(e.yaw, yawOf(d), 2, dt); vai = 1.5; } else e.passeio = null; }
    }
  } else if (e.st === 'ameaca') {
    e.yaw = dampAng(e.yaw, y, 3, dt); const t = e.dura - e.t; // bate o pé, depois o martelo
    if (!e.bateu && t > .5) { e.bateu = true; const p = V().copy(e.p).addScaledVector(fwd(e.yaw), e.avisos > 1 ? 2.3 : .5); p.y += .12; wave(p, '#e9dcc0', e.avisos > 1 ? 4 : 2.6, .45); burst(p, '#c9b79a', 16, 6, .16, .6, 10); snd('meteoro'); G.shake = Math.max(G.shake, .28 * clamp(1.4 - dist / 20, .2, 1)); e.m.barV.y -= 2; }
    if (dist < INSISTE * e.k) enfurece(e); else if (e.t <= 0) { e.st = 'livre'; e.t = 1.3; } // o tempo que ela tem para se afastar
  } else if (e.st === 'livre') {
    e.yaw = dampAng(e.yaw, y, 3.4, dt); e.longe = dist > LARGA ? (e.longe || 0) + dt : 0; if (e.longe > 4 && !(e.aliado > 0)) { e.raiva = false; e.avisos = 0; e.home.copy(e.p); }
    if (!perto || alto) vai = flat > 1.8 ? flat > 7 ? 5.2 : 3.2 : 0;
    if (e.t <= 0 && dist < 60 && e.free()) {
      if (alto) { if (flat < 50) avisa('pedra'); }
      else if (perto) { const r = Math.random(); avisa(flat < 2.6 * e.k ? r < .42 ? 'chute' : r < .74 ? 'soco' : 'marreta' : r < .5 ? 'varre' : 'marreta'); }
      else if (flat > 7 && flat < 26) avisa('carga'); else if (flat >= 34) avisa('pedra');
    }
  } else if (e.st === 'prepara') {
    e.yaw = dampAng(e.yaw, y, e.kind === 'pedra' ? 6 : e.t > .2 ? 4.5 : 0, dt); // no fim do aviso ele já não corrige a mira: é a hora de sair
    if (e.t <= 0) { e.st = 'ataca'; e.t = e.dura = LEVA[e.kind][1]; if (e.kind === 'soco' || e.kind === 'varre' || e.kind === 'chute') snd('esquiva'); }
  } else if (e.st === 'ataca') {
    const t = e.dura - e.t, bate = !e.bateu && t > .1;
    if (e.kind === 'chute') { if (bate) { e.bateu = true; const r = pega(44, e.c, 3.3, 1); if (r === 'aparou') return; if (r === 'acertou') joga(e, P, 8, 13); } }
    else if (e.kind === 'soco') { vai = t < .2 ? 2.5 : 0; if (bate) { e.bateu = true; if (pega(48, e.c, 3.4, 1.2) === 'aparou') return; } }
    else if (e.kind === 'varre') { vai = t < .2 ? 2 : 0; if (bate) { e.bateu = true; const r = pega(100, e.c, 4.9, 1.4); if (r === 'aparou') return; if (r === 'acertou') joga(e, P, 6, 15); } }
    else if (e.kind === 'marreta') { if (bate) { e.bateu = true; if (martela(e, P, y)) return; } }
    else if (e.kind === 'carga') { // vem correndo e termina com a martelada
      if (!e.salta) { vai = 11.5; e.yaw = dampAng(e.yaw, y, 1.1, dt); if (Math.random() < .5) burst(e.p, '#c9b79a', 1, 3, .16, .5, 6); if (flat < 5 * e.k || e.t < .45) { e.salta = true; e.ts = 0; } }
      else { e.ts += dt; vai = e.ts < .22 ? 7 : 0; if (!e.bateu && e.ts > .3) { e.bateu = true; e.t = .75; if (martela(e, P, y)) return; } }
    } else if (bate) {
      e.bateu = true; const de = V().copy(e.c); de.y += 1.9 * e.k; de.addScaledVector(fwd(e.yaw), .9); const s = 33, mira = V().copy(P.c).addScaledVector(P.v, de.distanceTo(P.c) / s * .75);
      e.atira(P, { v: mira.sub(de).normalize().multiplyScalar(s), p: de, dmg: forca(e, P, 32), src: e, color: '#8d8296', size: .6 * e.k, home: P, turn: .5, rock: true });
    }
    if (e.t <= 0) { e.st = 'livre'; e.salta = false; e.t = rnd(.8, 1.7); }
  }
  if (e.st !== 'ataca') e.salta = false;
  const f = fwd(rumo = e.yaw), corre = e.kind === 'carga' && e.st === 'ataca' && !e.salta, q = corre ? 9 : 5; e.v.set(damp(e.v.x, f.x * vai, q, dt), 0, damp(e.v.z, f.z * vai, q, dt)); e.p.addScaledVector(e.v, dt);
  const chao = floorAt(e.p.x, e.p.z, e.p.y + 1, 1.4); e.p.y = e.p.y > chao + .2 ? Math.max(chao, e.p.y - 20 * dt) : chao;
  if (corre && collide(e.p, e.r * .8)) { burst(e.c, '#b9aecb', 18, 9, .2, .6, 12); snd('meteoro'); G.shake = Math.max(G.shake, .4); e.hit(20, V()); if (e.alive) { e.st = 'tonto'; e.t = 1.8; } } // bateu de cabeça na pedra
}
export function enfurece(e) { if (e.raiva) return; e.raiva = true; e.longe = 0; if (e.st === 'livre' || e.st === 'ameaca') { e.st = 'livre'; e.t = .35; } snd('urro'); if (!e.disse && !(e.aliado > 0)) { e.disse = true; G.toast('Segure Guarda ou esquive!', 'ruim'); } }
// Quem é acertado sai voando. Aberta a asa no ar, dá para virar isso a favor dela.
function joga(e, P, cima, longe) { if (P.alvo) return; P.arremessada(V().copy(P.c).sub(e.c).setY(0).normalize(), cima, longe); }
function martela(e, P, y) { // devolve true se ela aparou
  const p = V().copy(e.p).addScaledVector(fwd(e.yaw), 2.7 * e.k); p.y = floorAt(p.x, p.z, p.y + 1) + .15; wave(p, '#ff9a4a', 4.2 * e.k, .5); burst(p, '#c9b79a', 30, 11, .22, .7, 12); snd('meteoro'); G.shake = Math.max(G.shake, .5); buzz(35); e.m.barV.y -= 2.5;
  const l = Math.hypot(P.p.x - p.x, P.p.z - p.z); if (l > 3.9 * e.k || P.p.y - p.y > 1.7 * e.k) return false; // pular na hora certa escapa
  const cheio = l < 2.1 * e.k, r = P.hurt(forca(e, P, cheio ? 112 : 46), e.c, e); if (r === 'acertou' || (r === 'bloqueou' && cheio)) joga(e, P, cheio ? P.dead ? CEU * 1.35 : CEU : 11, cheio ? 5 : 9); return r === 'aparou'; // a guarda salva a vida, mas não segura ela no chão
}

// ---------- corpo ----------
// Uma passada pesada: o peso cai no pé de apoio, a bacia sobe do outro lado e o tronco gira contra as pernas.
function anda(o, f, a, corre) {
  for (const [l, s] of [['L', 1], ['R', -1]]) {
    const q = Math.sin(f) * s, sobe = Math.max(0, Math.cos(f) * s); o['leg' + l] = [-q * lerp(.4, .72, corre) * a - .05, 0, 0]; o['knee' + l] = [(.1 + sobe * lerp(.75, 1.25, corre)) * a, 0, 0]; o['foot' + l] = [(q * .22 - sobe * .25) * a, 0, 0];
    o['arm' + l] = [q * lerp(.38, .7, corre) * a, 0, -s * .12 * a]; o['elbow' + l] = [-(.22 + corre * .8) * a - .1, 0, 0];
  }
  const c = Math.cos(f), s = Math.sin(f); o.pelvis = [.04 * a, -s * .12 * a, c * .055 * a]; o.chest = [(.07 + corre * .4) * a, s * .2 * a, -c * .08 * a]; o.head = [-(.04 + corre * .3) * a, -s * .1 * a, c * .04 * a];
  o.baixa = (.03 + Math.abs(s) * .05) * a; o.lado = c * .045 * a;
}
const mais = (o, k, x, y = 0, z = 0) => { const p = o[k] ||= [0, 0, 0]; p[0] += x; p[1] += y; p[2] += z; };
const chato = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0));
export function desenhaOgro(e, dt) {
  e.m.blob.quaternion.copy(e.m.g.quaternion).invert().multiply(chato); e.m.blob.visible = !['solto', 'erguido', 'preso'].includes(e.st); // a sombra fica no chão, mesmo quando ele balança
  const m = e.m, o = { baixa: 0, lado: 0 }, t = G.time + e.ph0, vel = Math.hypot(e.v.x, e.v.z); let k = 10;
  const antes = e.fase; e.fase += vel * dt * PASSO / (e.k * (vel > 7 ? 1.7 : 1)); const corre = clamp((vel - 5) / 6, 0, 1);
  if (e.st !== 'solto' && e.st !== 'erguido') anda(o, e.fase, clamp(vel / 2.2, 0, 1), corre);
  if (vel > 1.5 && Math.floor(antes / Math.PI + .5) !== Math.floor(e.fase / Math.PI + .5) && e.st !== 'solto') { m.barV.y -= 1.1; const d = G.player.p.distanceTo(e.p); if (d < 14) { snd('pisa'); G.shake = Math.max(G.shake, (corre ? .16 : .07) * (1 - d / 14)); } }
  const r = Math.sin(t * 1.7); mais(o, 'chest', r * .025); mais(o, 'head', -r * .02); mais(o, 'armL', 0, 0, r * .025); mais(o, 'armR', 0, 0, -r * .025); // respira
  if (e.raiva ? e.st === 'livre' : e.st === 'livre' && e.c.distanceTo(G.player.c) < 22) { const y = angDiff(e.yaw, yawOf(V().copy(G.player.c).sub(e.c))); mais(o, 'head', 0, clamp(y, -.6, .6) * .7); }
  const q = 1 - clamp(e.t / (e.t0 || 1), 0, 1), g = smooth(0, .55, q), a = e.st === 'ataca' ? e.dura - e.t : 0;
  let cl = [.15, 0, 0]; const noOmbro = () => { o.armR = [-.35 + (o.armR?.[0] || 0) * .25, 0, -.22]; o.elbowR = [-1.75, 0, 0]; cl = [-.5, 0, 0]; }; // anda com o martelo no ombro
  if (e.st === 'livre' && !corre) noOmbro();
  if (e.st === 'ameaca') {
    k = 12; const u = e.dura - e.t, sobe = smooth(0, .3, u) * (1 - smooth(.42, .5, u)), bate = smooth(.44, .52, u) * (1 - smooth(.8, 1.1, u)), urra = smooth(.95, 1.25, u) * (1 - smooth(2, 2.3, u)), treme = Math.sin(u * 34) * .035 * urra;
    if (e.avisos > 1) { o.chest = [-.3 * sobe + .6 * bate, 0, 0]; o.pelvis = [.3 * bate, 0, 0]; o.head = [-.45 * bate, 0, 0]; o.armR = [-2.7 * sobe - .8 * bate, 0, .25 * sobe]; o.elbowR = [-.5 * sobe - .15 * bate, 0, 0]; cl = [.45 * bate, 0, 0]; o.legL = o.legR = [-.7 * bate, 0, 0]; o.kneeL = o.kneeR = [.8 * bate, 0, 0]; o.footL = o.footR = [-.35 * bate, 0, 0]; o.baixa = .13 * bate; }
    else { noOmbro(); o.legL = [-1.15 * sobe - .25 * bate, 0, .1]; o.kneeL = [1.25 * sobe + .3 * bate, 0, 0]; o.chest = [-.12 * sobe + .25 * bate, 0, -.1 * sobe]; o.pelvis = [0, 0, -.08 * sobe]; o.kneeR = [.15 * sobe + .3 * bate, 0, 0]; o.legR = [-.15 * bate, 0, 0]; o.baixa = .05 * bate; o.armL = [-.3 * sobe, 0, .5 * sobe]; }
    mais(o, 'chest', -.22 * urra + treme, treme); mais(o, 'head', -.28 * urra, Math.sin(u * 9) * .25 * urra); mais(o, 'armL', -.55 * urra, 0, 1 * urra); mais(o, 'elbowL', -.8 * urra); if (urra > .3) { o.armR = [-.55, 0, -1 * urra]; o.elbowR = [-.9, 0, 0]; cl = [-.3, 0, 0]; }
  }
  const marreta = (g, v) => { // g: quanto o martelo está no alto. v: quanto já desceu
    o.pelvis = [.35 * v, 0, 0]; o.chest = [-.32 * g + .72 * v, 0, 0]; o.head = [.12 * g - .6 * v, 0, 0]; o.armR = [-2.75 * g - .85 * v, 0, .35 * g + .2 * v]; o.armL = [-2.75 * g - .85 * v, 0, -.45 * g - .3 * v]; o.elbowL = o.elbowR = [-.6 * g - .2 * v, 0, 0]; cl = [.5 * v, 0, 0];
    o.legL = [-.18 * g - .95 * v, 0, .1 * v]; o.legR = [.12 * g - .95 * v, 0, -.1 * v]; o.kneeL = o.kneeR = [.2 * g + 1.05 * v, 0, 0]; o.footL = o.footR = [-.45 * v, 0, 0]; o.baixa = .18 * v;
  };
  if (e.st === 'prepara') {
    k = 11;
    if (e.kind === 'soco') { mais(o, 'chest', -.05 * g, .7 * g); mais(o, 'pelvis', 0, .25 * g); o.armL = [.45 * g, 0, .55 * g]; o.elbowL = [-1.5 * g, 0, 0]; o.armR = [-.2 * g, 0, 0]; o.elbowR = [-.7 * g, 0, 0]; mais(o, 'head', 0, -.6 * g); }
    else if (e.kind === 'varre') { mais(o, 'chest', -.05 * g, -.8 * g); mais(o, 'pelvis', 0, -.3 * g); o.armR = [.3 * g, -.5 * g, -.95 * g]; o.elbowR = [-.4 * g, 0, 0]; o.armL = [-.5 * g, 0, 0]; o.elbowL = [-.9 * g, 0, 0]; cl = [1.1 * g, 0, 0]; mais(o, 'head', 0, .65 * g); }
    else if (e.kind === 'chute') { noOmbro(); o.legR = [.75 * g, 0, 0]; o.kneeR = [1.15 * g, 0, 0]; o.legL = [-.08, 0, .04]; o.kneeL = [.2 * g, 0, 0]; o.chest = [.12 * g, -.2 * g, 0]; o.armL = [-.5 * g, 0, .6 * g]; o.elbowL = [-.6 * g, 0, 0]; }
    else if (e.kind === 'carga') { const b = Math.sin(q * 16) * .12; o.pelvis = [.1 * g, 0, 0]; o.chest = [.3 * g + b, 0, 0]; o.head = [-.35 * g - b, 0, 0]; o.armL = [.45 * g, 0, .5 * g]; o.elbowL = [-1 * g, 0, 0]; o.armR = [.35 * g, 0, -.45 * g]; o.elbowR = [-.6 * g, 0, 0]; o.legR = [.35 * g + b * 2, 0, 0]; o.kneeR = [.5 * g, 0, 0]; o.legL = [-.45 * g, 0, 0]; o.kneeL = [.5 * g, 0, 0]; o.baixa = .1 * g; }
    else if (e.kind === 'pedra' && q < .5) { const u = smooth(0, .3, q); o.pelvis = [.45 * u, 0, 0]; o.chest = [.75 * u, 0, 0]; o.head = [-.6 * u, 0, 0]; o.armL = [-.75 * u, 0, -.2 * u]; noOmbro(); o.legL = [-1.05 * u, 0, .12]; o.legR = [-1.05 * u, 0, -.12]; o.kneeL = o.kneeR = [1.1 * u, 0, 0]; o.footL = o.footR = [-.5 * u, 0, 0]; o.baixa = .2 * u; }
    else if (e.kind === 'pedra') { o.chest = [-.3 * g, .35 * g, 0]; o.armL = [-2.6 * g, 0, .1]; o.elbowL = [-.8 * g, 0, 0]; noOmbro(); o.legL = [.2 * g, 0, 0]; o.legR = [-.3 * g, 0, 0]; o.kneeL = o.kneeR = [.25 * g, 0, 0]; }
    else marreta(g, 0);
  } else if (e.st === 'ataca') {
    k = 26; const volta = 1 - smooth(e.dura * .55, e.dura, a);
    if (e.kind === 'soco') { mais(o, 'chest', .2 * volta, -.75 * volta); mais(o, 'pelvis', 0, -.25 * volta); o.armL = [-1.5 * volta, 0, -.35 * volta]; o.elbowL = [-.1, 0, 0]; o.armR = [.2 * volta, 0, 0]; o.elbowR = [-.8 * volta, 0, 0]; mais(o, 'head', 0, .55 * volta); o.legL = [-.45 * volta, 0, 0]; o.kneeL = [.35 * volta, 0, 0]; o.legR = [.3 * volta, 0, 0]; }
    else if (e.kind === 'varre') { mais(o, 'chest', .16 * volta, .85 * volta); mais(o, 'pelvis', 0, .3 * volta); o.armR = [-.35 * volta, 1.45 * volta, -.95 * volta]; o.elbowR = [-.15, 0, 0]; cl = [1.2 * volta, 0, 0]; o.armL = [.35 * volta, 0, .2]; mais(o, 'head', 0, -.6 * volta); }
    else if (e.kind === 'chute') { noOmbro(); o.legR = [-1.3 * volta, 0, 0]; o.kneeR = [.12, 0, 0]; o.footR = [.25 * volta, 0, 0]; o.kneeL = [.18 * volta, 0, 0]; o.pelvis = [-.18 * volta, .15 * volta, 0]; o.chest = [-.05 * volta, .2 * volta, 0]; o.armL = [.5 * volta, 0, .7 * volta]; }
    else if (e.kind === 'marreta') marreta(0, volta);
    else if (e.kind === 'pedra') { noOmbro(); o.pelvis = [.1 * volta, 0, 0]; o.chest = [.5 * volta, -.4 * volta, 0]; o.head = [-.4 * volta, 0, 0]; o.armL = [-1.1 * volta, 0, -.2]; o.legL = [-.4 * volta, 0, 0]; o.legR = [.35 * volta, 0, 0]; }
    else if (e.salta) { const v = smooth(.22, .32, e.ts) * (e.bateu ? 1 - smooth(.45, 0, e.t) : 1); marreta((1 - smooth(.2, .3, e.ts)) * smooth(0, .15, e.ts), v); if (!e.bateu) k = 20; }
    else { k = 14; o.armR = [.3 + (o.armR?.[0] || 0) * .3, 0, -.45]; o.elbowR = [-.5, 0, 0]; cl = [.5, 0, 0]; }
  } else if (e.st === 'tonto') { k = 7; o.chest = [.35, Math.sin(t * 3) * .12, Math.sin(t * 2.3) * .12]; o.head = [.35, Math.sin(t * 2.3 + 1) * .3, Math.sin(t * 3) * .2]; o.armL = [-.35, 0, -.15]; o.armR = [-.35, 0, .15]; o.legL = [-.3, 0, .08]; o.legR = [-.22, 0, -.08]; o.kneeL = o.kneeR = [.45, 0, 0]; o.footL = o.footR = [-.18, 0, 0]; o.baixa = .05; }
  else if (e.st === 'solto' || e.st === 'erguido' || e.st === 'preso') { k = 8; const b = Math.sin(t * 11); o.chest = [-.15, 0, b * .08]; o.head = [.3, 0, 0]; o.armL = [-.6 + b * .5, 0, .9]; o.armR = [-.6 - b * .5, 0, -.9]; o.elbowL = o.elbowR = [-.5, 0, 0]; o.legL = [-.5 + b * .4, 0, .1]; o.legR = [-.5 - b * .4, 0, -.1]; o.kneeL = o.kneeR = [.8, 0, 0]; }
  else if (e.st === 'gelado') k = 0;
  if (e.st === 'cai') { k = 7; const u = smooth(0, .5, e.tc); o.chest = [-.25 * u, 0, 0]; o.head = [-.3 * u + smooth(.6, .9, e.tc) * .25, .3 * u, 0]; o.armL = [-.5 * (1 - u), 0, .85 * u]; o.armR = [-.5 * (1 - u), 0, -.75 * u]; o.elbowL = o.elbowR = [-.25, 0, 0]; o.legL = [-.35 * u, 0, .1]; o.kneeL = [.6 * u, 0, 0]; o.legR = [-.08 * u, 0, -.12]; o.kneeR = [.15 * u, 0, 0]; }
  // Cada golpe levado aparece no corpo, mesmo quando não interrompe o que ele faz.
  if (e.dor > 0) { e.dor = Math.max(0, e.dor - dt * 3.6); const d = e.dor * e.dor, s = e.dorL; mais(o, 'chest', -.3 * d, s * .4 * d, s * .12 * d); mais(o, 'head', -.35 * d, s * .5 * d); mais(o, 'armL', -.3 * d, 0, .25 * d); mais(o, 'armR', -.3 * d, 0, -.25 * d); }
  const w = 1 - Math.exp(-k * dt); for (const n in m.J) { const c = m.cur[n], p = o[n]; for (let i = 0; i < 3; i++) c[i] += ((p ? p[i] : 0) - c[i]) * w; m.J[n].rotation.set(c[0], c[1], c[2]); }
  cl.forEach((v, i) => m.cl[i] += (v - m.cl[i]) * w); m.clava.rotation.set(...m.cl); if (e.st !== 'cai') m.matM.emissive.copy(m.mat.emissive);
  const b = m.base, pp = m.J.pelvis.position; if (k) { pp.y = damp(pp.y, b.y - o.baixa, k, dt); pp.x = damp(pp.x, b.x + o.lado, k, dt); }
  // A barriga é uma mola: atrasa quando ele para, pisa ou apanha.
  if (k) { const h = Math.min(dt, .033), B = m.bar, W = m.barV, ac = V().copy(e.v).sub(m.vAnt ||= V()).multiplyScalar(-.05 / Math.max(h, .008)).applyAxisAngle(V(0, 1, 0), -e.yaw); m.vAnt.copy(e.v); ac.clampLength(0, 9); W.addScaledVector(ac, h).addScaledVector(B, -170 * h).multiplyScalar(Math.exp(-5.5 * h)); B.addScaledVector(W, h).clampLength(0, .07); m.J.barriga.position.copy(m.barB ||= m.J.barriga.position.clone()).add(B); }
}
// Tranco que um golpe dá no corpo dele.
export function doiOgro(e, dir, dmg) { const lado = Math.sign(dir.x * Math.cos(e.yaw) - dir.z * Math.sin(e.yaw)) || 1; e.dorL = Math.abs(dir.x) + Math.abs(dir.z) > .1 ? lado * rnd(.6, 1) : rnd(-1, 1); e.dor = Math.min(1.25, .6 + dmg * .03); const f = V().copy(dir).applyAxisAngle(V(0, 1, 0), -e.yaw); e.m.barV.addScaledVector(f, 1.1 + dmg * .03); e.m.barV.y += rnd(-.6, .9); }

// ---------- queda ----------
const caidos = [];
export function derruba(e) { e.st = 'cai'; e.tc = 0; e.v.multiplyScalar(.3).clampLength(0, 4); e.v.y = 0; e.yCai = e.p.y; caidos.push(e); snd('urro'); }
export function atualizaCaidos(dt) {
  for (let i = caidos.length - 1; i >= 0; i--) {
    const e = caidos[i]; e.tc += dt; const chao = floorAt(e.p.x, e.p.z, e.p.y + 1, 1.4); e.vy = (e.vy || 0) - 25 * dt; e.p.y = Math.max(chao, e.p.y + e.vy * dt); if (e.p.y <= chao) e.vy = 0; e.v.multiplyScalar(Math.exp(-3 * dt)); e.p.addScaledVector(e.v, dt);
    const q = clamp(e.tc / .75, 0, 1), cai = q * q; e.tilt = -1.5 * cai; e.flash = Math.max(0, e.flash - dt * 5); e.place(); e.c.y = e.p.y + lerp(e.d.cy, .5, cai); e.draw(dt); e.m.g.position.y += .42 * cai; e.m.blob.visible = q < .6;
    if (q >= 1 && !e.bumbo) { e.bumbo = true; const p = V().copy(e.p).addScaledVector(fwd(e.yaw), -1.5); p.y += .15; burst(p, '#c9b79a', 26, 8, .2, .7, 10); wave(p, '#fff2c4', 4, .4); snd('meteoro'); G.shake = Math.max(G.shake, .35); e.m.barV.set(0, 0, 2.4); }
    if (e.tc > 2.4) { const p = V().copy(e.p).addScaledVector(fwd(e.yaw), -1.5); p.y += .5; burst(p, '#c79bff', 26, 8, .2, .9, -2); burst(p, '#ffe08a', 12, 5, .13, .9, -2); snd('morre'); tira(i); }
  }
}
function tira(i) { const e = caidos[i]; G.scene.remove(e.m.g); e.m.mat.dispose(); e.m.solta(); caidos.splice(i, 1); }
export function limpaCaidos() { while (caidos.length) tira(0); }
