// Magias de qualquer personagem. Quem conjura precisa ter: c, corpo (Corpo), magias (lista do que sabe), tk,
// mana, gastaMana(custo), rumo() (para onde olha), target(alcance) e carrega. Custos, dano e duração ficam todos nesta tabela.
import { T, G, V, clamp, rnd, smooth, merge, emit } from './core.js';
import { ground, collide, floorAt } from './world.js';
import { burst, wave, snd, buzz } from './fx.js';
import { shoot } from './enemies.js';
import { objetos } from './objetos.js';

// custo em mana: [toque, carregada]. forte: segurar o botão carrega uma versão mais forte.
export const MAGIAS = {
  luz: { nome: 'Flecha de luz', curto: 'Flecha', cor: '#9dffe0', custo: [8, 18], dano: [9, 34], forte: true, icone: 'M4 20L20 4M13 4h7v7M4 15v5h5' },
  fogo: { nome: 'Bola de fogo', curto: 'Fogo', cor: '#ff8a2e', custo: [14, 26], dano: [13, 26], raio: [3, 5.2], queima: [2.5, 4], forte: true, icone: 'M12 21c-4 0-7-3-7-7 0-5 5-6 5-11 4 2 9 6 9 11 0 4-3 7-7 7zM12 21c-2 0-3-1.500-3-3 0-2 3-3 3-5 2 1 3 3 3 5 0 1.500-1 3-3 3z' },
  gelo: { nome: 'Lança de gelo', curto: 'Gelo', cor: '#8fd8ff', custo: [12, 24], dano: [9, 14], lento: 3.5, congela: 2.8, forte: true, icone: 'M12 2v20M3.500 7l17 10M20.500 7l-17 10M9 3.500l3 3 3-3M9 20.500l3-3 3 3' },
  raio: { nome: 'Raio', curto: 'Raio', cor: '#c3b2ff', custo: [14, 26], dano: [12, 22], alcance: 26, saltos: [2, 4], forte: true, icone: 'M13 2L5 14h6l-1 8 9-13h-6z' },
  telecinese: { nome: 'Telecinese', curto: 'Mover', cor: '#ffd36a', custo: [8, 8], porSegundo: 5, alcance: 18, dano: [30, 30], tempo: 6, icone: 'M12 8l4 4-4 4-4-4zM4 9a9 9 0 0 1 16 0M20 15a9 9 0 0 1-16 0' },
  mente: { nome: 'Controle da mente', curto: 'Mente', cor: '#ff7ad9', custo: [26, 38], alcance: 26, dura: [8, 14], forte: true, icone: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 9a3 3 0 1 0 .1 0M12 1v2M12 21v2' },
};

const SEG = 72, trechos = [], M = new T.Matrix4(), Q = new T.Quaternion(), Z = V(0, 0, 1), S = V(), D = V();
const pedras = []; let raios, orbe, cur = 0;
export function montaMagias(scene) {
  raios = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#e4dcff' }), SEG); raios.frustumCulled = false; raios.visible = false; scene.add(raios);
  for (let i = 0; i < SEG; i++) { trechos.push({ t: 0, a: V(), b: V() }); raios.setMatrixAt(i, M.makeScale(0, 0, 0)); }
  orbe = new T.Mesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ transparent: true, opacity: .9 })); orbe.visible = false; scene.add(orbe);
  // Pedras soltas pela praça: servem de munição para a telecinese.
  const g = merge([{ g: new T.IcosahedronGeometry(.46, 0), c: '#6f6780', c2: '#c9bfcb', s: [1.1, .9, 1] }]), mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  for (const [x, z] of [[4.5, -3], [9, 7], [-4, 9], [-11, 5]]) { const m = new T.Mesh(g, mat), lar = V(x, ground(x, z) + .32, z); m.castShadow = true; m.position.copy(lar); scene.add(m); pedras.push({ tipo: 'pedra', m, p: m.position, c: m.position, v: V(), r: .5, lar, some: 0, voa: false }); }
}
export function zeraMagias() { for (const p of pedras) renasce(p); for (const o of trechos) o.t = 0; }
const renasce = p => { p.p.copy(p.lar); p.v.set(0, 0, 0); p.voa = false; p.some = 0; p.m.visible = true; p.m.rotation.set(0, 0, 0); };

const direcao = q => { const t = q.target(70); return [t, t ? V().copy(t.c).sub(q.c).normalize() : q.rumo()]; };
// Lança a magia. Devolve a direção em que o corpo deve olhar, ou null se não saiu.
export function conjura(quem, id, forte) {
  const m = MAGIAS[id], n = forte && m.forte ? 1 : 0;
  if (id === 'telecinese') return quem.tk ? arremessa(quem) : ergue(quem, m);
  if (id === 'mente') return domina(quem, m, n);
  if (id === 'raio') return descarrega(quem, m, n);
  if (!quem.gastaMana(m.custo[n])) return null;
  const [t, d] = direcao(quem), p = V().copy(quem.c).addScaledVector(d, 1).add(V(0, .3, 0)), solto = { p, friendly: true, home: t, src: quem };
  if (id === 'fogo') {
    shoot({ ...solto, v: V().copy(d).multiplyScalar(30 + quem.v.length() * .4), dmg: 0, turn: 3.5, color: m.cor, size: n ? .5 : .32, bola: true, toca() {}, fim(o) { explode(o.p, m, n); } });
    snd('fogo'); emit('fogo'); if (n) emit('fogoforte');
  } else if (id === 'gelo') {
    shoot({ ...solto, v: V().copy(d).multiplyScalar(46 + quem.v.length() * .5), dmg: m.dano[n], turn: 5, color: m.cor, size: n ? .36 : .22, toca(e, o) { e.hit(o.dmg, V().copy(o.v).normalize(), {}); if (n) { if (e.congela(m.congela)) emit('congela'); } else e.frio = m.lento; burst(e.c, '#dff4ff', 14, 6, .12, .5, 8); snd('gelo'); } });
    snd('flecha'); emit('gelo');
  } else {
    shoot({ ...solto, v: V().copy(d).multiplyScalar(48 + quem.v.length() * .5), dmg: m.dano[n], turn: n ? 3 : 7, color: n ? '#fff0a8' : m.cor, size: n ? .42 : .2, seen: n ? new Set() : null });
    snd('flecha'); emit(n ? 'flechaforte' : 'flecha'); if (n) { snd('perfeita'); wave(quem.c, '#fff0a8', 3, .3, G.camera.quaternion); }
  }
  return d;
}
function explode(p, m, n) {
  const r = m.raio[n], d = V(); snd('explode'); G.shake = Math.max(G.shake, n ? .4 : .2); buzz(n ? 30 : 15);
  burst(p, '#ffd36a', n ? 20 : 12, r * 2.6, .2, .45, -2); burst(p, '#ff5a2a', n ? 22 : 12, r * 2, .24, .6, -3); wave(p, '#ffb14a', r, .35, G.camera.quaternion);
  for (const e of [...G.enemies]) { if (!e.alive) continue; d.copy(e.c).sub(p); const l = d.length() - e.r; if (l > r) continue; e.hit(Math.round(m.dano[n] * (l < .8 ? 1 : .6)), d.normalize(), { kb: n ? 9 : 4 }); if (e.alive) { e.frio = 0; e.fogo = m.queima[n]; } G.stop = Math.max(G.stop, .04); }
}
// Raio: acerta na hora e salta de um inimigo para outro.
function descarrega(quem, m, n) {
  if (!quem.gastaMana(m.custo[n])) return null;
  let t = quem.target(m.alcance), de = quem.corpo.palma(quem.maoMagia || 'L'); const d = t ? V().copy(t.c).sub(quem.c).normalize() : quem.rumo(), feitos = new Set(); snd('raio'); buzz(n ? 35 : 18); emit('raio'); G.shake = Math.max(G.shake, n ? .3 : .15);
  if (!t) { const f = V().copy(quem.c).addScaledVector(d, m.alcance * .7); f.y = Math.max(f.y, floorAt(f.x, f.z, f.y)); risca(de, f, n); burst(f, m.cor, 8, 5, .1, .3); return d; }
  for (let i = 0; t && i <= m.saltos[n]; i++) {
    risca(de, t.c, n); feitos.add(t); const dir = V().copy(t.c).sub(de).normalize(); de = V().copy(t.c); t.hit(Math.round(m.dano[n] * .82 ** i), dir, { kb: 1 }); burst(de, m.cor, 8, 6, .1, .35, 0); if (t.alive) t.stun(n ? 1 : .5);
    if (i) emit('salto'); let prox = null, melhor = 11; for (const e of G.enemies) if (e.alive && !feitos.has(e) && !(e.aliado > 0)) { const l = e.c.distanceTo(de); if (l < melhor) { melhor = l; prox = e; } } t = prox;
  }
  G.stop = Math.max(G.stop, .05); return d;
}
function risca(a, b, n) {
  const l = a.distanceTo(b), k = clamp(Math.round(l / 1.6), 4, 12); let p = V().copy(a);
  for (let i = 1; i <= k; i++) { const q = V().lerpVectors(a, b, i / k); if (i < k) q.add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(Math.min(.55, l * .07))); const o = trechos[cur]; cur = (cur + 1) % SEG; o.a.copy(p); o.b.copy(q); o.t = o.d = rnd(.16, .28); o.w = (n ? .11 : .07) * (G.fp && a.distanceTo(G.player.c) < 1.6 && i < 4 ? .12 * i : 1); p = q; }
}
// Telecinese: ergue pedra ou inimigo à frente, puxa item até a mão. A segunda vez arremessa.
function ergue(quem, m) {
  const f = quem.rumo(), d = V(); let best = null, s = 1e9;
  const vê = (o, c, tipo) => { d.copy(c).sub(quem.c); const l = d.length(), dot = d.dot(f) / (l || 1); if (l > m.alcance || dot < .3) return; const k = l * (1.7 - dot) * (o === quem.lock ? .2 : 1); if (k < s) { s = k; best = { o, tipo }; } };
  for (const p of pedras) if (!p.some && !p.voa) vê(p, p.p, 'pedra');
  for (const e of G.enemies) if (e.alive && !e.boss && !(e.aliado > 0) && e !== quem.preso) vê(e, e.c, 'inimigo');
  if (!quem.carrega) for (const o of objetos) if (o.tipo === 'item' && !o.mao && !o.quem && !o.some) vê(o, o.lar, 'item');
  if (!best) { G.toast('Nada para mover à frente'); return null; }
  if (best.tipo === 'item') { const a = quem.ars; best.lado = a.livre('L') ? 'L' : a.livre('R') ? 'R' : null; if (!best.lado) { G.toast('Libere uma das mãos'); return null; } }
  if (!quem.gastaMana(m.custo[0])) return null;
  quem.tk = { ...best, t: 0, de: V().copy(best.o.c || best.o.lar), r: best.o.r || .1 }; if (best.tipo === 'inimigo') { best.o.descongela?.(); best.o.st = 'erguido'; best.o.dono = quem; } if (best.tipo === 'item') { best.o.quem = null; best.o.mao = true; }
  snd('tele'); buzz(15); emit('tk_pega'); return V().copy(quem.tk.de).sub(quem.c).normalize();
}
export function solta(quem) {
  const k = quem.tk; if (!k) return; quem.tk = null;
  if (k.tipo === 'inimigo') { if (k.o.alive && k.o.st === 'erguido') { k.o.st = 'solto'; k.o.t = 1; k.o.v.set(0, 0, 0); } } else if (k.tipo === 'pedra') { k.o.voa = true; k.o.v.set(0, 0, 0); } else { k.o.mao = false; k.o.m.position.copy(k.o.lar); }
}
function arremessa(quem) {
  const k = quem.tk; if (k.tipo === 'item') return null; quem.tk = null;
  const t = quem.target(45), d = t ? V().copy(t.c).sub(k.o.c).normalize() : quem.rumo(); if (t) d.y += .04;
  if (k.tipo === 'inimigo') { k.o.st = 'solto'; k.o.jogado = true; k.o.t = 1.6; k.o.v.copy(d).multiplyScalar(36); } else { k.o.voa = true; k.o.v.copy(d).multiplyScalar(40); k.o.gira = true; }
  snd('vento'); buzz(25); wave(k.o.c, '#ffd36a', 2, .3, G.camera.quaternion); emit('tk_lanca'); return d;
}
function domina(quem, m, n) {
  const f = quem.rumo(), d = V(); let best = null, s = 1e9, forte = false;
  for (const e of G.enemies) { if (!e.alive || e.d.treino || e.aliado > 0) continue; d.copy(e.c).sub(quem.c); const l = d.length(), dot = d.dot(f) / l; if (l > m.alcance || (dot < .1 && e !== quem.lock)) continue; if (e.boss) { forte = true; continue; } const k = l * (1.7 - dot) * (e === quem.lock ? .2 : 1); if (k < s) { s = k; best = e; } }
  if (!best) { G.toast(forte ? 'Mente forte demais!' : 'Nenhuma criatura à frente', forte ? 'ruim' : ''); return null; }
  if (!quem.gastaMana(m.custo[n])) return null;
  best.descongela(); best.aliado = m.dura[n]; best.fogo = 0; best.st = 'livre'; best.t = .5; if (quem.lock === best) quem.lock = null;
  snd('mente'); buzz(20); burst(best.c, m.cor, 18, 5, .13, .7, -1); wave(best.c, m.cor, 3, .5, G.camera.quaternion); emit('mente'); G.toast(`${best.name} luta por você`, 'bom'); return V().copy(best.c).sub(quem.c).normalize();
}

// A cada quadro, depois da pose: o que o conjurador segura no ar e o brilho na mão.
export function mantem(quem, dt) {
  const k = quem.tk, m = MAGIAS.telecinese; if (!k) return; k.t += dt;
  if (quem.dead || k.t > m.tempo || (k.tipo === 'inimigo' && (!k.o.alive || k.o.st !== 'erguido'))) return solta(quem);
  if (k.tipo === 'item') { // vem voando e pousa na palma
    const p = quem.corpo.palma(k.lado); p.y -= .09; const q = smooth(0, .55, k.t); k.o.m.position.lerpVectors(k.de, p, q).y += Math.sin(q * Math.PI) * .5; k.o.m.rotation.y += dt * 6; if (Math.random() < .4) burst(k.o.m.position, m.cor, 1, 1, .06, .3, 0);
    if (k.t > .55) { quem.tk = null; k.o.m.quaternion.identity(); k.o.m.position.copy(p); k.o.m.updateMatrixWorld(true); quem.corpo.J['hand' + k.lado].attach(k.o.m); quem.carrega = { o: k.o, lado: k.lado }; snd('pega'); emit('tk_item'); } return;
  }
  quem.mana = Math.max(0, quem.mana - m.porSegundo * dt); quem.manaWait = .5; if (quem.mana <= 0) { G.toast('Sem mana', 'ruim'); return solta(quem); }
  const e = k.o, q = V().copy(quem.c).addScaledVector(quem.rumo(), 2.9 + k.r).add(V(0, .55 + Math.sin(k.t * 3) * .12, 0)); q.y = Math.max(q.y, floorAt(q.x, q.z, q.y) + k.r); const s = 1 - Math.exp(-9 * dt);
  if (k.tipo === 'pedra') { e.p.lerp(q, s); e.m.rotation.y += dt * 2; e.m.rotation.x += dt; } else { q.y -= e.d.cy * e.k; e.p.lerp(q, s); }
  if (Math.random() < .35) burst(e.c, m.cor, 1, 2.5, .08, .4, -1);
}
export function brilho(quem, id, t, lado) { // t: 0 apagado, 1 pronto
  orbe.visible = t > 0; if (!t) return; const p = quem.corpo.palma(lado).addScaledVector(quem.rumo(), .14), m = MAGIAS[id]; orbe.position.copy(p); orbe.material.color.set(m.cor); orbe.scale.setScalar((.05 + .07 * Math.min(1, t)) * (1 + Math.sin(G.time * 24) * .12)); orbe.rotation.y = G.time * 5;
  if (Math.random() < .3 + t * .2) burst(p, m.cor, 1, 1.2, .045, .3, id === 'fogo' ? -3 : 0);
}
export function atualizaMagias(dt) {
  let vivo = false; trechos.forEach((o, i) => { if (o.t <= 0) return; o.t -= dt; const l = D.copy(o.b).sub(o.a).length(), w = Math.max(0, o.t / o.d) * o.w; if (o.t > 0) vivo = true; raios.setMatrixAt(i, M.compose(S.copy(o.a).add(o.b).multiplyScalar(.5), Q.setFromUnitVectors(Z, D.normalize()), V(w, w, o.t > 0 ? l : 0))); });
  if (vivo || raios.visible) raios.instanceMatrix.needsUpdate = true; raios.visible = vivo;
  for (const p of pedras) {
    if (p.some > 0) { if ((p.some -= dt) <= 0) { renasce(p); burst(p.p, '#ffd36a', 6, 2, .08, .4, -1); } continue; } if (!p.voa) continue;
    p.v.y -= (p.gira ? 9 : 20) * dt; p.p.addScaledVector(p.v, dt); p.m.rotation.x += dt * 9; const sp = p.v.length(); let quebra = false;
    if (sp > 12) for (const e of G.enemies) if (e.alive && !(e.aliado > 0) && e.c.distanceTo(p.p) < e.r + .6) { e.hit(MAGIAS.telecinese.dano[0], V().copy(p.v).normalize(), { kb: 12 }); G.stop = Math.max(G.stop, .07); quebra = true; break; }
    if (collide(p.p, .4) && sp > 12) quebra = true; const f = floorAt(p.p.x, p.p.z, p.p.y + .5) + .32;
    if (p.p.y <= f) { p.p.y = f; if (sp > 14) quebra = true; else { p.voa = p.gira = false; p.v.set(0, 0, 0); if (p.p.distanceTo(p.lar) > 60 || f < -3) quebra = true; } }
    if (quebra || p.p.length() > 230) { p.some = 6; p.voa = p.gira = false; p.m.visible = false; burst(p.p, '#b9aecb', 16, 8, .17, .6, 12); snd('meteoro'); G.shake = Math.max(G.shake, .2); }
  }
}
