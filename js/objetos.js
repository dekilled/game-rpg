// Coisas do mundo que se usam com as mãos: baú, itens em qualquer altura e porta.
// O ator precisa ter: p, v, yaw, corpo (Corpo), ars (Arsenal) e ganha(item). Assim qualquer personagem interage.
import { T, G, V, clamp, damp, dampAng, angDiff, smooth, fwd, yawOf, merge, toon, solid, emit } from './core.js';
import { caixas, ground } from './world.js';
import { burst, snd, buzz } from './fx.js';

const GOLD = '#f2bf4b', WOOD = '#6b4030', WOOD2 = '#b07a48', PEDRA = '#8f879c', PEDRA2 = '#e0d6cc';
const box = (x, y, z) => new T.BoxGeometry(x, y, z), cyl = (a, b, h, n = 9) => new T.CylinderGeometry(a, b, h, n), oct = r => new T.OctahedronGeometry(r), sph = r => new T.SphereGeometry(r, 10, 8);
export const ITENS = {
  pocao: { nome: 'Poção', ganho: 'vida', partes: [{ g: sph(.085), c: '#d23c4a', c2: '#ff8f86', p: [0, .08, 0] }, { g: cyl(.03, .035, .08), c: '#e9f6f2', p: [0, .18, 0] }, { g: cyl(.036, .03, .04), c: WOOD2, p: [0, .235, 0] }] },
  fruta: { nome: 'Fruta do vento', ganho: 'fôlego', partes: [{ g: sph(.08), c: '#e8862e', c2: '#ffd36a', p: [0, .075, 0] }, { g: oct(.05), c: '#3f8f57', p: [.03, .165, 0], r: [0, 0, -.7], s: [.4, 1.2, .8] }] },
  cristal: { nome: 'Cristal', ganho: 'foco', partes: [{ g: oct(.1), c: '#2ba38e', c2: '#aefff0', p: [0, .11, 0], s: [.7, 1.3, .7] }, { g: oct(.06), c: '#2ba38e', c2: '#aefff0', p: [.06, .05, .02], r: [0, 0, -.5] }] },
};
const lista = []; let marca, mat;
// frente: lado de onde se usa (ângulo para onde o ator olha). Sem frente, vale de qualquer lado.
const item = (id, x, y, z, frente, ev, dist = .5) => { const m = solid(merge(ITENS[id].partes), mat); m.position.set(x, y, z); G.scene.add(m); lista.push({ tipo: 'item', id, m, lar: V(x, y, z), p: V(x, y, z), frente, dist, ev, acao: 'Pegar', some: 0 }); };

export function montaObjetos(scene) {
  mat = toon(); const est = [], par = (x, z, hx, hz, h, o = {}) => { const y = ground(x, z); caixas.push({ x, z, hx, hz, y0: y - 1, y1: y + h, ...o }); est.push({ g: box(hx * 2, h, hz * 2), c: PEDRA, c2: PEDRA2, p: [x, y + h / 2, z] }); };
  // Casinha de pedra sem teto, com a porta virada para a praça. O baú fica lá dentro.
  par(-20, 0, .25, 3.45, 2.7); par(-17, -3.2, 3, .25, 2.7); par(-17, 3.2, 3, .25, 2.7); par(-14, -2.05, .25, 1.4, 2.7); par(-14, 2.05, .25, 1.4, 2.7);
  est.push({ g: box(.6, .4, 1.9), c: PEDRA, c2: PEDRA2, p: [-14, 2.5, 0] }, { g: oct(.16), c: '#7dffe0', p: [-13.68, 2.5, 0], s: [.5, 1.2, 1] });
  for (const [x, z] of [[-20, -3.2], [-20, 3.2], [-14, -3.2], [-14, 3.2]]) est.push({ g: cyl(.42, .5, 3.1, 7), c: PEDRA, c2: PEDRA2, p: [x, 1.5, z] }, { g: new T.ConeGeometry(.5, .55, 7), c: '#2a6b5f', c2: '#62ad7d', p: [x, 3.3, z] });
  // Mesa (0,95 m), laje baixa (0,42 m) e um pano no chão.
  const mesa = [-6.5, -2.2], laje = [-9.8, -3.6];
  caixas.push({ x: mesa[0], z: mesa[1], hx: .85, hz: .4, y0: -1, y1: .95, rad: .3, baixo: true }, { x: laje[0], z: laje[1], hx: .75, hz: .42, y0: -1, y1: .42, rad: .3, baixo: true });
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
export function zeraObjetos() { for (const o of lista) { if (o.tipo === 'item') devolve(o); if (o.tipo === 'bau') { o.abre = o.some = 0; o.premio.visible = false; o.quem = null; } if (o.tipo === 'porta') { o.ang = o.quer = 0; o.quem = null; } } }
function devolve(o) { o.some = 0; o.quem = null; G.scene.add(o.m); o.m.position.copy(o.lar); o.m.quaternion.identity(); o.m.scale.set(1, 1, 1); o.m.visible = true; }

// O que dá para usar agora: perto, na mesma altura e mais ou menos à frente.
export function perto(ator) {
  let best = null, s = 1e9; const f = fwd(ator.yaw);
  for (const o of lista) {
    if (o.quem || o.some > 0 || (o.tipo === 'porta' && o.ang !== 0) || (o.tipo === 'bau' && o.abre > 0)) continue;
    const dx = o.p.x - ator.p.x, dz = o.p.z - ator.p.z, d = Math.hypot(dx, dz), dot = (dx * f.x + dz * f.z) / (d || 1);
    if (d > 1.9 || Math.abs(ator.p.y - (o.tipo === 'item' ? ground(o.lar.x, o.lar.z) : 0)) > .8 || (dot < .1 && d > .7)) continue;
    if (o.frente != null && Math.sin(o.frente) * dx + Math.cos(o.frente) * dz < .1) continue; // do outro lado do móvel ou da parede
    const k = d * (1.6 - dot); if (k < s) { s = k; best = o; }
  }
  return best;
}

// Uma interação por vez. a: ação do ator { o, fase, t }. Devolve false quando termina.
// a.pose: altura para o corpo se ajustar, lida por quem anima.
export function comeca(ator, o) {
  const a = { o, fase: 'chega', f: 0, alt: null }; o.quem = a;
  const porta = o.tipo === 'porta', lado = porta ? Math.sign(ator.p.x - o.p.x) || 1 : 0; a.lado = lado;
  a.yaw = porta ? -lado * Math.PI / 2 : o.frente ?? yawOf(V().copy(o.p).sub(ator.p));
  // Mão livre: a direita, se não houver arma nela. Sem nenhuma livre, guarda tudo antes.
  const R = ator.ars.livre('R'), L = ator.ars.livre('L'), duas = o.tipo === 'bau';
  a.maos = duas ? ['L', 'R'] : porta ? ['L', 'R'].filter(l => l === 'L' ? L : R) : [R ? 'R' : 'L'];
  if (duas ? !(R && L) : !(R || L)) { if (duas || !a.maos.length || !(R || L)) { ator.ars.muda(ator.ars.sel, false); a.maos = duas || porta ? ['L', 'R'] : ['R']; } }
  // Gente grande para um pouco mais longe. Gente pequena que não alcança o alto dá um pulinho.
  const c = ator.corpo, e = c.esc; a.pulo = o.tipo === 'item' ? Math.max(0, o.lar.y + .09 - ator.p.y - c.ombro * e - .02) : 0;
  a.pe = V().copy(o.p).addScaledVector(fwd(a.yaw), -o.dist * (e > 1 ? e ** (o.tipo === 'item' ? .5 : .9) : porta ? Math.max(.66, e) : e < .75 ? .65 : 1)); if (porta) a.pe.z = o.p.z + .12;
  else if (!duas) a.pe.addScaledVector(V(-Math.cos(a.yaw), 0, Math.sin(a.yaw)), a.maos[0] === 'R' ? -.13 : .13); // o objeto fica na frente da mão que vai pegar
  return a;
}
const vai = (a, fase) => { a.fase = fase; a.f = 0; };
export function age(ator, a, dt) {
  const o = a.o, c = ator.corpo, f0 = a.f; a.f += dt; a.tot = (a.tot || 0) + dt; ator.yaw = dampAng(ator.yaw, a.yaw, 11, dt);
  if (a.fase === 'chega') {
    const d = V(a.pe.x - ator.p.x, 0, a.pe.z - ator.p.z), l = d.length(); ator.v.copy(d).multiplyScalar(l > .02 ? Math.min(2.4, l * 9) / l : 0);
    if ((l < .05 && Math.abs(angDiff(ator.yaw, a.yaw)) < .15 && !ator.ars.ocupado) || a.f > 1.3) { ator.v.set(0, 0, 0); if (l > .5) return false; vai(a, 'pega'); }
    return true;
  }
  if (o.tipo === 'porta') return empurra(ator, a, dt);
  ator.v.set(0, 0, 0);
  if (o.tipo === 'item') {
    const lado = a.maos[0], s = lado === 'L' ? 1 : -1, alvo = V(0, .09, 0).add(o.lar); a.alt = alvo.y - ator.p.y;
    if (a.fase === 'pega') {
      if (a.f > .12) c.pede(lado, alvo, { k: 17 }); a.k = smooth(0, .3, a.f);
      if (a.f > .52) { c.palma(lado, a.toque = V()); a.erro = a.toque.distanceTo(alvo); c.J['hand' + lado].attach(o.m); snd('pega'); buzz(12); vai(a, 'traz'); }
    } else { // levanta, mostra à frente do peito e guarda na cintura
      a.k = 1 - smooth(.05, .4, a.f); const q = smooth(.42, .68, a.f); c.pede(lado, V(s * (.14 + .12 * q), .16 - .38 * q, .36 - .28 * q), { local: true, k: 11 }); o.m.scale.setScalar(1 - smooth(.55, .72, a.f));
      if (a.f > .74) { o.m.visible = false; o.some = 25; o.quem = null; premia(ator, o.id, o.ev); return false; }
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
// Pose do corpo durante o uso. pernas: se manda também nas pernas. low: quanto o corpo desce (negativo) ou sobe no pulinho, sem escala.
export function poseUso(ator, a) {
  if (a.alt != null) {
    const c = ator.corpo, q = a.k || 0, pe = c.quadril * 1.06 * c.esc, g = c.agacha(pe + (Math.min(a.alt, pe) - pe) * q), salta = a.pulo && a.fase === 'pega' ? Math.sin(clamp((a.f - .1) / .7, 0, 1) * Math.PI) * a.pulo / ator.corpo.esc : 0;
    return { pose: salta > .01 ? { ...g.pose, chest: [.35, 0, 0], legL: [.1, 0, .06], kneeL: [.5, 0, 0], legR: [.25, 0, -.06], kneeR: [.8, 0, 0], footL: [.6, 0, 0], footR: [.7, 0, 0] } : g.pose, pernas: true, low: salta - g.desce, k: 16 };
  }
  if (a.empurra) return { pose: { chest: [.38, 0, 0], head: [-.25, 0, 0], legL: [-.45, 0, .08], kneeL: [.5, 0, 0], legR: [.4, 0, -.08], kneeR: [.3, 0, 0] }, low: 0, lean: .1, k: 20 };
  return null;
}
function premia(ator, id, ev) { emit(ev); emit('usa'); ator.ganha(ITENS[id]); }

export function atualizaObjetos(dt, ator, alvo) {
  for (const o of lista) {
    if (o.quem && ator.act?.a !== o.quem) { // interrompido no meio
      o.quem = null; if (o.tipo === 'item') devolve(o); if (o.tipo === 'bau') { o.g.add(o.premio); o.premio.visible = false; o.abre = 0; } if (o.tipo === 'porta') o.quer = Math.abs(o.ang) > .5 ? Math.sign(o.ang) * 1.75 : 0;
    }
    if (o.some > 0 && (o.some -= dt) <= 0) { if (o.tipo === 'item') devolve(o); else o.fecha = true; }
    if (o.tipo === 'bau') { if (o.fecha) { o.abre = Math.max(0, o.abre - dt * 2); if (!o.abre) o.fecha = false; } o.tampa.rotation.x = -1.95 * o.abre; }
    if (o.tipo === 'porta' && !o.quem) {
      const d = Math.hypot(ator.p.x - o.p.x, ator.p.z - o.p.z); if (o.quer && d > 5) { o.quer = 0; snd('porta'); }
      o.ang = damp(o.ang, o.quer, o.quer ? 7 : 3.5, dt); if (!o.quer && Math.abs(o.ang) < .02) o.ang = 0; o.folha.fora = o.ang !== 0;
    }
    if (o.tipo === 'porta') o.g.rotation.y = -o.ang;
  }
  marca.visible = !!alvo; if (alvo) { const t = G.time; marca.position.set(alvo.p.x, (alvo.tipo === 'porta' ? 1.75 : alvo.p.y + (alvo.tipo === 'bau' ? .5 : .5)) + Math.sin(t * 4) * .05, alvo.p.z); marca.rotation.y = t * 2; }
}
export const objetos = lista;
