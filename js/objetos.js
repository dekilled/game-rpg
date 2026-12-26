// Coisas do mundo que se usam com as mãos: baú, itens em qualquer altura e porta.
// O ator precisa ter: p, v, yaw, corpo (Corpo), ars (Arsenal) e ganha(item). Assim qualquer personagem interage.
import { T, G, V, clamp, lerp, damp, dampAng, angDiff, smooth, fwd, yawOf, merge, toon, solid, emit } from './core.js';
import { caixas, ground, floorAt, WATER } from './world.js';
import { burst, snd, buzz } from './fx.js';

const GOLD = '#f2bf4b', WOOD = '#6b4030', WOOD2 = '#b07a48', PEDRA = '#8f879c', PEDRA2 = '#e0d6cc';
const box = (x, y, z) => new T.BoxGeometry(x, y, z), cyl = (a, b, h, n = 9) => new T.CylinderGeometry(a, b, h, n), oct = r => new T.OctahedronGeometry(r), sph = r => new T.SphereGeometry(r, 10, 8);
export const ITENS = {
  pocao: { nome: 'Poção', ganho: 'vida', partes: [{ g: sph(.085), c: '#d23c4a', c2: '#ff8f86', p: [0, .08, 0] }, { g: cyl(.03, .035, .08), c: '#e9f6f2', p: [0, .18, 0] }, { g: cyl(.036, .03, .04), c: WOOD2, p: [0, .235, 0] }] },
  fruta: { nome: 'Fruta do vento', ganho: 'fôlego', partes: [{ g: sph(.08), c: '#e8862e', c2: '#ffd36a', p: [0, .075, 0] }, { g: oct(.05), c: '#3f8f57', p: [.03, .165, 0], r: [0, 0, -.7], s: [.4, 1.2, .8] }] },
  cristal: { nome: 'Cristal', ganho: 'foco', partes: [{ g: oct(.1), c: '#2ba38e', c2: '#aefff0', p: [0, .11, 0], s: [.7, 1.3, .7] }, { g: oct(.06), c: '#2ba38e', c2: '#aefff0', p: [.06, .05, .02], r: [0, 0, -.5] }] },
};
const lista = [], moveis = []; let marca, mat; // moveis: onde dá para colocar coisas { x, z, hx, y, borda }
// frente: lado de onde se usa (ângulo para onde o ator olha). Sem frente, vale de qualquer lado.
const item = (id, x, y, z, frente, ev, dist = .5) => { const m = solid(merge(ITENS[id].partes), mat); m.position.set(x, y, z); G.scene.add(m); lista.push({ tipo: 'item', id, m, lar: V(x, y, z), p: V(x, y, z), casa: { p: V(x, y, z), frente, dist }, frente, dist, ev, acao: 'Pegar', some: 0 }); };

export function montaObjetos(scene) {
  mat = toon(); const est = [], par = (x, z, hx, hz, h, o = {}) => { const y = ground(x, z); caixas.push({ x, z, hx, hz, y0: y - 1, y1: y + h, ...o }); est.push({ g: box(hx * 2, h, hz * 2), c: PEDRA, c2: PEDRA2, p: [x, y + h / 2, z] }); };
  // Casinha de pedra sem teto, com a porta virada para a praça. O baú fica lá dentro.
  par(-20, 0, .25, 3.45, 2.7); par(-17, -3.2, 3, .25, 2.7); par(-17, 3.2, 3, .25, 2.7); par(-14, -2.05, .25, 1.4, 2.7); par(-14, 2.05, .25, 1.4, 2.7);
  est.push({ g: box(.6, .4, 1.9), c: PEDRA, c2: PEDRA2, p: [-14, 2.5, 0] }, { g: oct(.16), c: '#7dffe0', p: [-13.68, 2.5, 0], s: [.5, 1.2, 1] });
  for (const [x, z] of [[-20, -3.2], [-20, 3.2], [-14, -3.2], [-14, 3.2]]) est.push({ g: cyl(.42, .5, 3.1, 7), c: PEDRA, c2: PEDRA2, p: [x, 1.5, z] }, { g: new T.ConeGeometry(.5, .55, 7), c: '#2a6b5f', c2: '#62ad7d', p: [x, 3.3, z] });
  // Mesa (0,95 m), laje baixa (0,42 m) e um pano no chão.
  const mesa = [-6.5, -2.2], laje = [-9.8, -3.6];
  caixas.push({ x: mesa[0], z: mesa[1], hx: .85, hz: .4, y0: -1, y1: .95, rad: .3, baixo: true }, { x: laje[0], z: laje[1], hx: .75, hz: .42, y0: -1, y1: .42, rad: .3, baixo: true });
  moveis.push({ x: mesa[0], z: mesa[1], hx: .68, y: .95, borda: .2, prof: .4, dist: .5 }, { x: laje[0], z: laje[1], hx: .4, y: .42, borda: .24, prof: .42, dist: .5 });
  est.push({ g: box(1.7, .07, .8), c: WOOD, c2: WOOD2, p: [mesa[0], .915, mesa[1]] }, ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({ g: cyl(.045, .06, .9, 6), c: WOOD, p: [mesa[0] + a * .74, .45, mesa[1] + b * .3] })), { g: box(1.5, .05, .05), c: WOOD, p: [mesa[0], .3, mesa[1]] });
  est.push({ g: cyl(.8, .92, .42, 7), c: PEDRA, c2: PEDRA2, p: [laje[0], .21, laje[1]], s: [1, 1, .56] }, { g: cyl(.55, .6, .02, 12), c: '#a8483a', c2: '#cf6a4c', p: [-3.6, .02, -4.4] });
  // Baú: corpo fixo e tampa que gira atrás.
  const bau = V(-18.7, 0, 0), g = new T.Group(), tampa = new T.Group(); g.position.copy(bau); g.rotation.y = Math.PI / 2; scene.add(g); tampa.position.set(0, .42, -.26); g.add(tampa);
  g.add(solid(merge([{ g: box(.86, .42, .52), c: WOOD, c2: WOOD2, p: [0, .21, 0] }, ...[-.34, .34].map(x => ({ g: box(.07, .44, .55), c: GOLD, p: [x, .21, 0] })), { g: box(.78, .02, .44), c: '#2b1a1a', p: [0, .415, 0] }]), mat));
  tampa.add(solid(merge([{ g: new T.CylinderGeometry(.27, .27, .86, 12, 1, false, 0, Math.PI), c: WOOD2, c2: WOOD, p: [0, 0, .26], r: [0, 0, Math.PI / 2], s: [.75, 1, 1] }, ...[-.34, .34].map(x => ({ g: new T.CylinderGeometry(.285, .285, .07, 12, 1, false, 0, Math.PI), c: GOLD, p: [x, 0, .26], r: [0, 0, Math.PI / 2], s: [.75, 1, 1] })), { g: box(.12, .13, .04), c: GOLD, p: [0, 0, .54] }]), mat));
  const premio = solid(merge(ITENS.cristal.partes), mat); premio.position.set(0, .28, .02); premio.visible = false; g.add(premio);
  caixas.push({ x: bau.x, z: bau.z, hx: .28, hz: .45, y0: -1, y1: .6, rad: .3, baixo: true });
  lista.push({ tipo: 'bau', g, tampa, premio, abre: 0, p: V(bau.x + .27, .45, bau.z), frente: -Math.PI / 2, dist: .42, ev: 'bau', acao: 'Abrir', some: 0 });
  // Porta: gira na dobradiça para longe de quem empurra.
  const eixo = new T.Group(); eixo.position.set(-14, 0, -.65); scene.add(eixo);
  eixo.add(solid(merge([...[0, 1, 2, 3].map(i => ({ g: box(.09, 2.25, .31), c: WOOD, c2: WOOD2, p: [0, 1.14, .165 + i * .323] })), ...[.5, 1.75].map(y => ({ g: box(.12, .1, 1.26), c: GOLD, p: [0, y, .65] })), { g: new T.TorusGeometry(.07, .015, 6, 14), c: GOLD, p: [.07, 1.05, 1.12], r: [0, Math.PI / 2, 0] }, { g: new T.TorusGeometry(.07, .015, 6, 14), c: GOLD, p: [-.07, 1.05, 1.12], r: [0, Math.PI / 2, 0] }]), mat));
  const folha = { x: -14, z: 0, hx: .06, hz: .65, y0: -1, y1: 2.3, rad: .35 }; caixas.push(folha);
  lista.push({ tipo: 'porta', g: eixo, folha, ang: 0, quer: 0, p: V(-14, 1.1, 0), dist: .62, ev: 'porta', acao: 'Empurrar', some: 0 });
  item('pocao', mesa[0] - .35, .95, mesa[1] - .2, 0, 'pega_mesa', .5); item('fruta', mesa[0] + .35, .95, mesa[1] - .2, 0, 'pega_mesa', .5);
  item('cristal', laje[0], .42, laje[1] - .24, 0, 'pega_baixo', .5); item('fruta', -3.6, .03, -4.4, null, 'pega_chao', .42);
  const m = new T.Mesh(merge(est, true), new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.castShadow = m.receiveShadow = true; scene.add(m);
  marca = new T.Mesh(merge([{ g: new T.ConeGeometry(.07, .16, 4), c: '#ffe08a', r: [Math.PI, 0, 0] }]), new T.MeshBasicMaterial({ vertexColors: true })); marca.visible = false; scene.add(marca);
}
export function zeraObjetos() { for (const o of lista) { if (o.tipo === 'item') volta(o); if (o.tipo === 'bau') { o.abre = o.some = 0; o.premio.visible = false; o.quem = null; } if (o.tipo === 'porta') { o.ang = o.quer = 0; o.quem = null; } } }
const poe = (o, p, frente, dist) => { o.lar.copy(p); o.p.copy(p); o.frente = frente; o.dist = dist; };
function volta(o) { poe(o, o.casa.p, o.casa.frente, o.casa.dist); devolve(o); } // ao lugar de origem
function devolve(o) { o.some = 0; o.quem = null; o.mao = false; G.scene.add(o.m); o.m.position.copy(o.lar); o.m.quaternion.identity(); o.m.scale.set(1, 1, 1); o.m.visible = true; }

// O que dá para usar agora: perto, na mesma altura e mais ou menos à frente.
export function perto(ator) {
  let best = null, s = 1e9; const f = fwd(ator.yaw), cheia = ator.carrega;
  for (const o of lista) {
    if (o.quem || o.mao || o.some > 0 || (cheia && o.tipo !== 'porta') || (o.tipo === 'porta' && o.quer !== 0 && Math.abs(o.ang) < 1.6) || (o.tipo === 'porta' && !o.quer && o.ang) || (o.tipo === 'bau' && o.abre > 0)) continue;
    const dx = o.p.x - ator.p.x, dz = o.p.z - ator.p.z, d = Math.hypot(dx, dz), dot = (dx * f.x + dz * f.z) / (d || 1);
    if (d > 1.9 || Math.abs(ator.p.y - (o.tipo === 'item' ? (o.frente == null ? o.lar.y : 0) : 0)) > .8 || (dot < .1 && d > .7)) continue;
    if (o.frente != null && Math.sin(o.frente) * dx + Math.cos(o.frente) * dz < .1) continue; // do outro lado do móvel ou da parede
    const k = d * (1.6 - dot); if (k < s) { s = k; best = o; }
  }
  if (best?.tipo === 'porta') best.acao = best.quer ? 'Fechar' : 'Empurrar';
  return best || (cheia ? lugar(ator) : null);
}
// Onde colocar o que está na mão: na borda do móvel mais perto ou no chão à frente.
function lugar(ator) {
  const f = fwd(ator.yaw), s = ator.carrega.lado === 'L' ? 1 : -1, ocupado = p => lista.some(o => o.tipo === 'item' && !o.mao && !o.some && o.lar.distanceTo(p) < .24);
  for (const m of moveis) {
    const lado = Math.sign(ator.p.z - m.z) || 1, dz = Math.abs(ator.p.z - m.z) - m.prof, dx = ator.p.x - m.x; if (dz > 1 || Math.abs(dx) > m.hx + .45 || -lado * f.z < .3 || Math.abs(ator.p.y) > .5) continue;
    for (const k of [0, .25, -.25, .5, -.5, .75, -.75]) { const p = V(m.x + clamp(dx - s * lado * .13 + k, -m.hx, m.hx), m.y, m.z + lado * (m.prof - m.borda)); if (!ocupado(p)) return { tipo: 'poe', acao: 'Colocar', p, lar: p, frente: lado < 0 ? 0 : Math.PI, dist: m.dist }; }
  }
  const p = V().copy(ator.p).addScaledVector(f, .45), y = floorAt(p.x, p.z, ator.p.y + .3);
  if (y <= WATER + .05 || Math.abs(y - ator.p.y) > .25 || caixas.some(b => !b.fora && p.y < b.y1 - .05 && Math.abs(p.x - b.x) < b.hx + .12 && Math.abs(p.z - b.z) < b.hz + .12) || ocupado(p)) return null;
  p.y = y + .02; return { tipo: 'poe', acao: 'Colocar', p, lar: p, frente: null, dist: .45, chao: true };
}

// Uma interação por vez. a: ação do ator { o, fase, t }. Devolve false quando termina.
// a.pose: altura para o corpo se ajustar, lida por quem anima.
export function comeca(ator, o) {
  const a = { o, fase: 'chega', f: 0, alt: null }; o.quem = a;
  const porta = o.tipo === 'porta', lado = porta ? Math.sign(ator.p.x - o.p.x) || 1 : 0; a.lado = lado;
  a.yaw = porta ? -lado * Math.PI / 2 : o.frente ?? yawOf(V().copy(o.p).sub(ator.p));
  // Mão livre: a direita, se não houver arma nela. Sem nenhuma livre, guarda tudo antes.
  const cheia = ator.carrega?.lado, R = ator.ars.livre('R') && cheia !== 'R', L = ator.ars.livre('L') && cheia !== 'L', duas = o.tipo === 'bau';
  if (o.tipo === 'poe') a.maos = [cheia]; else {
  a.maos = duas ? ['L', 'R'] : porta ? ['L', 'R'].filter(l => l === 'L' ? L : R) : [R ? 'R' : 'L'];
  if (duas ? !(R && L) : !(R || L)) { if (duas || !a.maos.length || !(R || L)) { ator.ars.muda(ator.ars.sel, false); a.maos = (duas || porta ? ['L', 'R'] : ['R']).filter(l => l !== cheia); } }
  }
  a.maos = a.maos.length ? a.maos : ['R']; if (porta && o.quer) return preparaFechar(ator, a);
  // Gente grande para um pouco mais longe. Gente pequena que não alcança o alto dá um pulinho.
  const c = ator.corpo, e = c.esc; a.pulo = o.lar && !duas ? Math.max(0, o.lar.y + .09 - ator.p.y - c.ombro * e - .02) : 0;
  a.pe = V().copy(o.p).addScaledVector(fwd(a.yaw), -o.dist * (e > 1 ? e ** (o.lar ? .5 : .9) : porta ? Math.max(.66, e) : e < .75 ? .65 : 1)); if (porta) a.pe.z = o.p.z + .12;
  else if (!duas) a.pe.addScaledVector(V(-Math.cos(a.yaw), 0, Math.sin(a.yaw)), a.maos[0] === 'R' ? -.13 : .13); // o objeto fica na frente da mão que vai pegar
  return a;
}
const vai = (a, fase) => { a.fase = fase; a.f = 0; };
export function age(ator, a, dt) {
  const o = a.o, c = ator.corpo, f0 = a.f; a.f += dt; a.tot = (a.tot || 0) + dt; ator.yaw = dampAng(ator.yaw, a.yaw, 11, dt);
  if (a.fase === 'chega') {
    const d = V(a.pe.x - ator.p.x, 0, a.pe.z - ator.p.z), l = d.length(); ator.v.copy(d).multiplyScalar(l > .02 ? Math.min(2.4, l * 9) / l : 0);
    if ((l < .05 && Math.abs(angDiff(ator.yaw, a.yaw)) < .15 && !ator.ars.ocupado) || a.f > (a.fecha ? 2.2 : 1.3)) { ator.v.set(0, 0, 0); if (l > (a.fecha ? .3 : .5)) return false; if (a.via) { a.pe = a.via; a.via = null; a.f = 0; } else vai(a, 'pega'); }
    return true;
  }
  if (o.tipo === 'porta') return a.fecha ? fecha(ator, a, dt) : empurra(ator, a, dt);
  ator.v.set(0, 0, 0);
  if (o.tipo === 'poe') { // leva a mão até o lugar, solta e recolhe
    const lado = a.maos[0], it = ator.carrega?.o, alvo = V(0, .1, 0).add(o.lar); a.alt = alvo.y - ator.p.y;
    if (a.fase === 'pega') {
      if (!it) return false; a.k = smooth(0, .3, a.f); c.pede(lado, alvo, { k: 14 });
      if (a.f > .55) { a.erro = c.palma(lado).distanceTo(alvo); poe(it, o.lar, o.frente, o.chao ? .42 : o.dist); it.mao = false; G.scene.attach(it.m); it.pousa = 1; ator.carrega = null; snd('passo'); buzz(10); emit('coloca'); if (!o.chao) emit('coloca_movel'); vai(a, 'traz'); }
    } else { a.k = 1 - smooth(0, .32, a.f); if (a.f > .36) return false; }
    return true;
  }
  if (o.tipo === 'item') {
    const lado = a.maos[0], s = lado === 'L' ? 1 : -1, alvo = V(0, .09, 0).add(o.lar); a.alt = alvo.y - ator.p.y;
    if (a.fase === 'pega') {
      if (o.mao) return false; if (a.f > .12) c.pede(lado, alvo, { k: 17 }); a.k = smooth(0, .3, a.f);
      if (a.f > .52) { c.palma(lado, a.toque = V()); a.erro = a.toque.distanceTo(alvo); c.J['hand' + lado].attach(o.m); snd('pega'); buzz(12); vai(a, 'traz'); }
    } else { // levanta e fica com ele na mão
      a.k = 1 - smooth(.05, .4, a.f); c.pede(lado, V(s * .15, .1, .36), { local: true, k: 11 });
      if (a.f > .45) { o.quem = null; o.mao = true; ator.carrega = { o, lado }; G.toast(ITENS[o.id].nome); emit(o.ev); emit('usa'); return false; }
    }
    return true;
  }
  // Baú: as duas mãos na borda da tampa, empurra para trás e pega o que há dentro.
  a.alt = .5; a.k = 1; const borda = x => o.tampa.localToWorld(V(x, .02, .56));
  if (a.fase === 'pega') { a.k = smooth(0, .3, a.f); c.pede('L', borda(-.24), { k: 13 }); c.pede('R', borda(.24), { k: 13 }); if (a.f > .42) { a.erro = c.palma('R').distanceTo(borda(.24)); snd('tampa'); vai(a, 'abre'); } }
  else if (a.fase === 'abre') {
    const q = clamp(a.f / .6, 0, 1); o.abre = smooth(0, 1, q); a.alt = .5 + .35 * o.abre;
    if (q < .72) { c.pede('L', borda(-.24), { k: 40 }); c.pede('R', borda(.24), { k: 40 }); }
    if (q >= .55 && !o.premio.visible) { o.premio.visible = true; o.premio.position.set(0, .28, .02); o.premio.scale.setScalar(1); o.g.add(o.premio); burst(o.premio.getWorldPosition(V()), '#8dffe4', 16, 3, .07, .7, 1); }
    if (a.f > .72) vai(a, 'dentro');
  } else if (a.fase === 'dentro') { const p = o.premio.getWorldPosition(V()); p.y += .1; c.pede('R', p, { k: 13 }); c.pede('L', o.g.localToWorld(V(-.3, .45, .26)), { k: 12 }); a.alt = .45; if (a.f > .42) { c.J.handR.attach(o.premio); snd('pega'); buzz(15); vai(a, 'traz'); } }
  else { a.k = 1 - smooth(.05, .45, a.f); const q = smooth(.6, .85, a.f); c.pede('R', V(-.12 - .12 * q, .24 - .45 * q, .4 - .3 * q), { local: true, k: 10 }); o.premio.scale.setScalar(1 - smooth(.72, .9, a.f)); if (a.f > .92) { o.premio.visible = false; o.some = 30; o.quem = null; premia(ator, 'cristal', o.ev); return false; } }
  return true;
}
function empurra(ator, a, dt) {
  const o = a.o, c = ator.corpo, s = a.lado, y = Math.min(2.05, 1.25 * c.esc); a.alt = null; a.empurra = 1;
  // As mãos ficam na folha. A porta abre conforme o corpo avança, sempre para longe dele.
  const mao = z => o.g.localToWorld(V(s * .075, y, z)), k = a.maos.length > 1 ? [['L', .72 + s * .16], ['R', .72 - s * .16]] : [[a.maos[0], .78]];
  if (a.fase === 'pega') { ator.v.set(0, 0, 0); for (const [l, z] of k) c.pede(l, mao(z), { k: 15 }); if (a.f > .3) { a.erro = c.palma(k[0][0]).distanceTo(mao(k[0][1])); snd('porta'); vai(a, 'abre'); o.folha.fora = true; } return true; }
  const v = 1.7 * smooth(0, .3, a.f); ator.v.set(-s * v, 0, damp(ator.v.z, (o.p.z + .15 - ator.p.z) * 3, 8, dt));
  const x = (ator.p.x - o.p.x) * s; o.quer = s * clamp(1.75 * smooth(.62, -.35, x), .02, 1.75); // passou do batente: aberta por inteiro
  o.ang = damp(o.ang, o.quer, 16, dt); if (o.ang * s < 1.15) for (const [l, z] of k) c.pede(l, mao(z), { k: 30 });
  if (x < -.75 || a.f > 1.6) { o.quer = s * 1.75; o.quem = null; emit(o.ev); emit('usa'); return false; }
  return true;
}
// Fechar: a mão pega a ponta da folha e o corpo acompanha o arco. De fora, ela entra um passo, puxa e sai de costas.
// De dentro, contorna a ponta e empurra até o batente.
const FOLHA = .98;
function trilhoFechar(o, fi, dentro, esc) { // fi: abertura, 0 fechada
  const s = Math.sign(o.quer || o.ang) || 1, h = o.g.position, mao = V(h.x - s * Math.sin(fi) * FOLHA, 0, h.z + Math.cos(fi) * FOLHA); let pe; const e = clamp(esc, .7, 1.9); // braço curto chega mais perto
  if (dentro) { const b = Math.max(fi, .47), r = FOLHA + lerp(.3, .52, clamp(fi / 1.75, 0, 1)) * e; pe = V(h.x - s * Math.sin(b) * r, 0, h.z + Math.cos(b) * r); }
  else pe = V(mao.x + s * Math.cos(fi) * .56 * e, 0, mao.z + Math.sin(fi) * .56 * e);
  return { mao, pe };
}
function preparaFechar(ator, a) {
  const o = a.o, s = Math.sign(o.quer); a.fecha = true; a.dentro = (ator.p.x - o.p.x) * s < 0; a.fi = Math.abs(o.ang);
  const t = trilhoFechar(o, a.fi, a.dentro, ator.corpo.esc); a.pe = t.pe; if (!a.dentro) { a.via = t.pe; a.pe = V(o.p.x + s * .15, 0, .12); }
  if (a.maos.length > 1) a.maos = ['R']; a.yaw = yawOf(V().copy(t.mao).sub(t.pe)); return a;
}
function fecha(ator, a, dt) {
  const o = a.o, c = ator.corpo, s = Math.sign(o.quer || o.ang) || 1, y = Math.min(2, 1.1 * c.esc + .05), l = a.maos[0]; a.alt = null; a.empurra = .5;
  if (a.fase === 'abre') { a.fi = Math.max(0, a.fi - dt * 1.75 * smooth(0, .3, a.f)); o.ang = s * a.fi; }
  const t = trilhoFechar(o, a.fi, a.dentro, ator.corpo.esc), d = V(t.pe.x - ator.p.x, 0, t.pe.z - ator.p.z); ator.v.copy(d).multiplyScalar(a.fase === 'abre' ? 9 : 0); if (ator.v.length() > 3) ator.v.setLength(3);
  a.yaw = yawOf(V(t.mao.x - ator.p.x, 0, t.mao.z - ator.p.z)); t.mao.y = y; if (a.fi > .06 || !a.f) c.pede(l, t.mao, { k: a.fase === 'abre' ? 30 : 15 });
  if (a.fase === 'pega') { if (a.f > .32) { a.erro = c.palma(l).distanceTo(t.mao); snd('porta'); vai(a, 'abre'); } return true; }
  if (a.fi <= 0 && (d.length() < .06 || (a.fim = (a.fim || 0) + dt) > .25)) { o.ang = o.quer = 0; o.quem = null; o.folha.fora = false; snd('tampa'); buzz(15); G.shake = Math.max(G.shake, .08); emit('fecha'); emit('usa'); return false; }
  return a.f < 4;
}
// Bebe, come ou absorve o que está na mão. Chamado por quem anima, a cada quadro.
export function usaItem(ator, dt) {
  const u = ator.carrega; if (!u) return; const s = u.lado === 'L' ? 1 : -1, c = ator.corpo;
  if (u.usa == null) { c.pede(u.lado, G.fp ? V(s * .22, .24, .46) : V(s * .17, .03, .33), { local: true, k: 10 }); return; }
  u.usa += dt; c.pede(u.lado, G.fp ? V(s * .1, .3, .36) : V(s * .05, .43, .24), { local: true, k: 12, polo: V(s, -.4, .1) }); u.o.m.scale.setScalar(1 - smooth(.42, .62, u.usa));
  if (u.usa > .64) { u.o.m.visible = false; u.o.mao = false; u.o.some = 25; ator.carrega = null; premia(ator, u.o.id, 'usa_item'); }
}

// Para onde quem usa olha: o objeto ou a mão na porta.
export const olhar = (ator, a) => a.fase === 'chega' ? a.o.p : a.o.tipo === 'porta' ? (a.o.quem === a ? ator.corpo.palma(a.maos[0]) : a.o.p) : a.fase === 'traz' && a.o.tipo !== 'poe' ? null : a.o.lar || a.o.p;

// Pose do corpo durante o uso. pernas: se manda também nas pernas. low: quanto o corpo desce (negativo) ou sobe no pulinho, sem escala.
export function poseUso(ator, a) {
  if (a.alt != null) {
    const c = ator.corpo, q = a.k || 0, pe = c.quadril * 1.06 * c.esc, g = c.agacha(pe + (Math.min(a.alt, pe) - pe) * q), salta = a.pulo && a.fase === 'pega' ? Math.sin(clamp((a.f - .1) / .7, 0, 1) * Math.PI) * a.pulo / ator.corpo.esc : 0;
    return { pose: salta > .01 ? { ...g.pose, chest: [.35, 0, 0], legL: [.1, 0, .06], kneeL: [.5, 0, 0], legR: [.25, 0, -.06], kneeR: [.8, 0, 0], footL: [.6, 0, 0], footR: [.7, 0, 0] } : g.pose, pernas: true, low: salta - g.desce, k: 16 };
  }
  if (a.empurra) return { pose: a.fecha ? { chest: [.16, 0, 0], legL: [-.25, 0, .08], kneeL: [.3, 0, 0], legR: [.25, 0, -.08], kneeR: [.25, 0, 0] } : { chest: [.38, 0, 0], head: [-.25, 0, 0], legL: [-.45, 0, .08], kneeL: [.5, 0, 0], legR: [.4, 0, -.08], kneeR: [.3, 0, 0] }, low: 0, lean: .1, k: 20 };
  return null;
}
function premia(ator, id, ev) { emit(ev); emit('usa'); ator.ganha(ITENS[id]); }

export function atualizaObjetos(dt, ator, alvo) {
  for (const o of lista) {
    if (o.quem && ator.act?.a !== o.quem) { // interrompido no meio
      o.quem = null; if (o.tipo === 'item') devolve(o); if (o.tipo === 'bau') { o.g.add(o.premio); o.premio.visible = false; o.abre = 0; } if (o.tipo === 'porta') o.quer = Math.abs(o.ang) > .5 ? Math.sign(o.ang) * 1.75 : 0;
    }
    if (o.some > 0 && (o.some -= dt) <= 0) { if (o.tipo === 'item') volta(o); else o.fecha = true; }
    if (o.pousa) { o.pousa = Math.max(0, o.pousa - dt * 6); o.m.position.lerp(o.lar, 1 - o.pousa); o.m.quaternion.slerp(EM_PE, 1 - o.pousa); if (!o.pousa) { o.m.position.copy(o.lar); o.m.quaternion.identity(); o.m.scale.set(1, 1, 1); } }
    if (o.tipo === 'bau') { if (o.fecha) { o.abre = Math.max(0, o.abre - dt * 2); if (!o.abre) o.fecha = false; } o.tampa.rotation.x = -1.95 * o.abre; }
    if (o.tipo === 'porta' && !o.quem) {
      o.ang = damp(o.ang, o.quer, o.quer ? 7 : 3.5, dt); if (!o.quer && Math.abs(o.ang) < .02) o.ang = 0; o.folha.fora = o.ang !== 0;
    }
    if (o.tipo === 'porta') { o.g.rotation.y = -o.ang; o.g.traverse(m => { if (m.material?.side === T.BackSide) m.visible = !(G.fp && o.quem); }); } // de perto, o contorno taparia a vista
  }
  if (alvo?.tipo === 'poe' && alvo.chao) alvo = null; marca.visible = !!alvo; if (alvo) { const t = G.time; marca.position.set(alvo.p.x, (alvo.tipo === 'porta' ? 1.75 : alvo.p.y + (alvo.tipo === 'bau' ? .5 : .5)) + Math.sin(t * 4) * .05, alvo.p.z); marca.rotation.y = t * 2; marca.scale.setScalar(G.fp ? .4 : 1); }
}
const EM_PE = new T.Quaternion();
export const objetos = lista;
