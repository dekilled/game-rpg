// Corpo articulado de um personagem, asas, cabelo e o misturador de poses. As formas vêm de personagens/.
import { T, G, damp, merge, toon } from './core.js';
import { Roupeiro, pena } from './roupeiro.js';
import elfa from '../personagens/elfa.js';
import { ROUPAS } from '../personagens/roupas/indice.js';

const cap = (r, l) => new T.CapsuleGeometry(r, l, 4, 10), feather = pena;

// O modelo foi desenhado com 1,79 m. A altura escolhida vira escala, e passada, alcance e armas acompanham.
export const MODELO = 1.79;
export function makeHero(scene, { ficha = elfa, altura = ficha.altura } = {}) {
  const mat = toon(), wingMat = toon({ side: T.DoubleSide }), J = {};
  const root = new T.Group(), lean = new T.Group(), body = new T.Group();
  root.rotation.order = 'YXZ'; root.add(lean); lean.add(body); body.position.y = -1; root.scale.setScalar(altura / MODELO); scene.add(root);
  for (const k in ficha.juntas) for (const lado of k.endsWith('*') ? ['L', 'R'] : ['']) {
    const [pai, x, y, z] = ficha.juntas[k], g = J[k.replace('*', '') + lado] = new T.Group(); g.position.set(lado === 'R' ? -x : x, y, z); (pai ? J[pai.replace('*', lado)] : body).add(g);
    if (k === 'leg*') g.rotation.order = 'ZXY'; // dobra primeiro, abre para o lado depois
  }
  const { chest, head } = J, roupeiro = new Roupeiro(J, mat, wingMat, ficha);
  const wings = [];
  for (const s of [1, -1]) {
    const mirror = new T.Group(); mirror.scale.x = s; mirror.position.set(s * .06, .24, -.13); chest.add(mirror);
    const a = new T.Group(), b = new T.Group(); mirror.add(a); a.add(b); b.position.x = .62;
    const tip = new T.Object3D(); tip.position.set(1.45, -.35, 0); b.add(tip);
    const malha = g => { const m = new T.Mesh(undefined, wingMat); m.castShadow = true; g.add(m); return m; };
    wings.push({ mirror, a, b, tip, malhas: [malha(a), malha(b)] });
  }
  roupeiro.asas = wings;
  // As duas asas usam a mesma malha, pintada com as cores da peça escolhida.
  roupeiro.pintaAsas = ({ osso: W1, clara: W2, escura: W3, ponta }) => {
    const P1 = [{ g: cap(.036, .56), c: W1, p: [.31, 0, 0], r: [0, 0, 1.57] }], P2 = [{ g: cap(.028, .5), c: W1, p: [.28, 0, 0], r: [0, 0, 1.57] }];
    for (let i = 0; i < 7; i++) P1.push({ g: feather(.62 + i * .035, .1), c: W3, c2: W2, p: [.05 + i * .095, 0, -.012 - i * .003], r: [0, 0, .04 + i * .02] });
    for (let i = 0; i < 6; i++) P1.push({ g: feather(.34, .09), c: W2, c2: W1, p: [.05 + i * .11, .01, .008 + i * .002], r: [0, 0, .05] });
    for (let i = 0; i < 10; i++) P2.push({ g: feather(.86 + Math.sin(i / 9 * 2.6) * .32, .092), c: i > 6 ? ponta : W3, c2: W2, p: [.02 + i * .058, 0, -.012 - i * .003], r: [0, 0, .16 + i * .128] });
    for (let i = 0; i < 7; i++) P2.push({ g: feather(.42, .085), c: W2, c2: W1, p: [.02 + i * .08, .01, .008 + i * .002], r: [0, 0, .12 + i * .15] });
    [P1, P2].forEach((p, i) => { const g = merge(p); wings[0].malhas[i].geometry.dispose(); for (const w of wings) w.malhas[i].geometry = g; });
  };
  // Alternativa sem asas: voo por magia, com halos de runas.
  const magic = new T.Group(), halos = [], hm = new T.MeshBasicMaterial({ color: '#8dffe4', transparent: true, opacity: .85, side: T.DoubleSide, depthWrite: false });
  chest.add(magic); magic.position.set(0, .22, -.3);
  [[.42, 0], [.62, 1], [.8, 2]].forEach(([r, i]) => {
    const h = new T.Group(); h.add(new T.Mesh(new T.TorusGeometry(r, .009, 4, 48), hm));
    for (let k = 0; k < 6 + i * 2; k++) { const a = k / (6 + i * 2) * 6.283, l = new T.Mesh(feather(.2, .05), hm); l.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); l.rotation.z = a - Math.PI / 2; h.add(l); }
    magic.add(h); halos.push(h);
  });

  const names = Object.keys(J), cur = {}; names.forEach(n => cur[n] = [0, 0, 0]);
  const wing = { y: 1.2, z: .95, f: -1.25, t: .3 };
  roupeiro.veste(Object.fromEntries(Object.entries(ficha.roupa).map(([l, id]) => [l, ROUPAS.find(p => p.id === id) || null])));
  let hairLag = 0, molhado = 0;
  return {
    root, lean, J, wings, head, ficha, roupeiro, esc: altura / MODELO, alt: altura,
    // Em primeira pessoa somem a cabeça e, voando, o tronco, que ficariam colados na câmera.
    dentro(cabeca, tronco, bracos) { head.visible = !cabeca; roupeiro.dentro(cabeca, tronco, bracos); if (roupeiro.malhas.chest) roupeiro.malhas.chest.visible = !tronco; if (roupeiro.capa[0]) roupeiro.capa[0].visible = !cabeca; J.armL.visible = J.armR.visible = !bracos; if (tronco) J.armR.position.set(-.34, .52, .3); else J.armR.position.set(-.185, .29, 0);
      wings.forEach((w, i) => { const l = i ? -1 : 1; if (tronco) w.mirror.position.set(l * .76, .88, .12); else w.mirror.position.set(l * .06, .24, -.13); }); },
    // pose: { junta: [x, y, z] }. O que faltar volta para zero.
    pose(p, k, dt) {
      for (const n of names) { const t = p[n] || [0, 0, 0], c = cur[n]; for (let i = 0; i < 3; i++) c[i] = damp(c[i], t[i], k, dt); J[n].rotation.set(...c); }
    },
    setWing(y, z, f, k, dt, tip = y * .25, asym = 0) {
      wing.y = damp(wing.y, y, k, dt); wing.z = damp(wing.z, z, k, dt); wing.f = damp(wing.f, f, k, dt); wing.t = damp(wing.t, tip, k, dt);
      // asym: na curva sem bater, a asa de dentro recolhe e a de fora se estende
      wings.forEach((w, i) => { const q = i ? asym : -asym, dentro = Math.max(0, q); w.mirror.visible = G.opt.asas; w.a.rotation.set(0, wing.y + dentro * .3, wing.z - q * .22); w.b.rotation.set(0, wing.t, wing.f - dentro * .75 - q * .1); });
    },
    // 0 seco, 1 encharcado: escurece um pouco e o cabelo pesa
    molha(q) { if (Math.abs(q - molhado) < .01 && (q || !molhado)) return; molhado = q; mat.color.setScalar(1 - .2 * q); roupeiro.pele?.color.setScalar(1 - .1 * q); wingMat.color.setScalar(1 - .16 * q); roupeiro.usa.corpo?.modelo?.forEach(m => m.mat.color.set(m.tinta).multiplyScalar(1 - .16 * q)); },
    flow(speed, airborne, leanX, dt) {
      hairLag = damp(hairLag, Math.min(1, speed / 14), 6, dt);
      const t = G.time;
      for (const { elos, solto } of roupeiro.fios) elos.forEach((h, i) => {
        const cai = i ? .02 + hairLag * .05 : solto ? .04 + hairLag * (.95 - leanX * .8) : .3 + hairLag * (1.15 - leanX * .85);
        h.rotation.x = cai + Math.sin(t * (5 + hairLag * 7) - i * .9) * (solto ? .015 + hairLag * .06 : .05 + hairLag * .09) * (1 - molhado * .7);
        h.rotation.z = Math.sin(t * 3.1 - i * .8) * ((solto ? .012 : .04) + hairLag * (solto ? .03 : .06));
      });
      roupeiro.moveSaiao(hairLag, t, dt);
      roupeiro.capa.forEach((g, i) => { // a capa abre com a velocidade e cai reta quando ela para
        g.rotation.x = (i ? .015 + hairLag * .07 : .12 + hairLag * (1 - leanX * .7) * .85) * (1 - molhado * .5) + Math.sin(t * (3 + hairLag * 8) - i * .8) * (.012 + hairLag * .06); g.rotation.z = Math.sin(t * 2.3 - i * .6) * (.01 + hairLag * .02);
      });
      roupeiro.saia.forEach(({ g, a }, i) => {
        const legs = Math.max(0, -(Math.sin(a) > 0 ? cur.legL[0] : cur.legR[0]) * Math.cos(a));
        g.rotation.x = -.25 - legs * .8 - hairLag * .15 * (1 - Math.cos(a)) + Math.sin(t * 9 + i * 2) * .07 * hairLag;
      });
      magic.visible = !G.opt.asas;
      magic.scale.setScalar(Math.max(.001, damp(magic.scale.x, airborne ? 1 : .001, 6, dt)));
      halos.forEach((h, i) => { h.rotation.z += dt * (i % 2 ? -1 : 1) * (1.2 + hairLag * 4 - i * .3); });
    },
  };
}

// ---------- passada ----------
// Cada pé segue um caminho no chão e a perna se resolve por cinemática inversa: o pé de apoio não escorrega.
const COXA = .42, CANELA = .4, QUADRIL = .91;
const mix = (a, b, k) => a + (b - a) * k;
// Voo do pé, de trás para a frente: [tempo, z, altura do tornozelo]
const ANDA = [[0, -.4, .19], [.3, -.26, .26], [.6, .08, .16], [.85, .35, .16], [1, .34, .1]];
const CORRE = [[0, -.6, .3], [.28, -.5, .62], [.55, .02, .56], [.8, .46, .4], [1, .44, .13]];
function caminho(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, z0, y0] = keys[i], [t1, z1, y1] = keys[i + 1], q = (t - t0) / (t1 - t0);
  const tan = (n, c) => { const a = keys[Math.max(0, n - 1)], b = keys[Math.min(keys.length - 1, n + 1)]; return (b[c] - a[c]) / (b[0] - a[0]) * (t1 - t0); };
  const h = (a, b, c) => { const q2 = q * q, q3 = q2 * q; return a * (2 * q3 - 3 * q2 + 1) + tan(i, c) * (q3 - 2 * q2 + q) + b * (3 * q2 - 2 * q3) + tan(i + 1, c) * (q3 - q2); };
  return [h(z0, z1, 1), h(y0, y1, 2)];
}
// Medidas da passada para uma velocidade: quanto o apoio dura e quantos ciclos por segundo.
export function gait(sp) {
  const r = Math.min(1, Math.max(0, (sp - 2.2) / 4.6)), apoio = mix(.6, .3, r), passo = mix(.74, 1.04, r), amp = Math.min(1, sp / 1.3);
  return { r, apoio, amp, hz: sp * apoio / (passo * Math.max(.2, amp)) };
}
// u: fase do ciclo (0 = pé direito toca o chão), fw: 1 para a frente, -1 de ré, lado: passo lateral
export function passada(u, sp, fw, lado) {
  // Quadril: sobe do lado que apoia, desce do outro e desliza para cima do pé de apoio. O tronco compensa em S.
  // O auge é no meio do passo, quando a perna que avança cruza a de apoio.
  const { r, apoio, amp } = gait(sp), ginga = Math.cos((u - apoio / 2) * 6.283) * amp * Math.abs(fw), bacia = -ginga * mix(.2, .22, r), desl = -ginga * mix(.055, .04, r), torce = Math.cos(u * 6.283) * mix(.13, .17, r) * amp * Math.abs(fw);
  // Andando, o corpo sobe sobre a perna esticada; correndo, afunda nela.
  const c = Math.cos(u * 6.283), dip = mix(.044, .085, r) + mix(-.02, .04, r) * Math.cos((u * 2 - apoio) * 6.283), pose = {};
  for (const [k, off, s] of [['R', 0, -1], ['L', .5, 1]]) {
    const p = (u + off) % 1; let z, y, pe;
    if (p < apoio) { const q = p / apoio; z = mix(mix(.34, .44, r), mix(-.4, -.6, r), q); y = mix(mix(.1, .13, r), .09, Math.min(1, q * 4)) + mix(.1, .21, r) * Math.max(0, q - .5) ** 2 * 4; pe = -.22 * Math.max(0, 1 - q * 4) + mix(.5, .85, r) * Math.max(0, q - .5) * 2; }
    else { const q = (p - apoio) / (1 - apoio), a = caminho(ANDA, q), b = caminho(CORRE, q); z = mix(a[0], b[0], r); y = mix(a[1], b[1], r); pe = mix(.5, .95, r) * (1 - q) ** 1.5 - .22 * q * q; }
    z *= amp * fw; y = .09 + (y - .09) * amp;
    // Os pés caem quase na mesma linha, e a perna que passa abre um pouco para não bater na outra.
    const linha = mix(.105, p < apoio ? mix(.07, .055, r) : mix(.07, .055, r) + .035 * Math.sin((p - apoio) / (1 - apoio) * Math.PI), amp * Math.abs(fw));
    const dy = QUADRIL - dip - y + s * .085 * Math.sin(bacia), dz = z + s * .085 * Math.sin(torce), dx = s * linha - desl - s * .085 - z * Math.sin(torce), D = Math.min(COXA + CANELA - .004, Math.hypot(dx, dz, dy)), abre = Math.atan2(dx, Math.max(.45, dy)) - bacia, acos = v => Math.acos(Math.max(-1, Math.min(1, v)));
    const coxa = -(Math.atan2(dz, Math.hypot(dx, dy)) + acos((COXA ** 2 + D * D - CANELA ** 2) / (2 * COXA * D))), joelho = Math.PI - acos((COXA ** 2 + CANELA ** 2 - D * D) / (2 * COXA * CANELA));
    pose['leg' + k] = [coxa, 0, abre - lado * Math.cos(p * 6.283) * .45 * amp]; pose['knee' + k] = [joelho, 0, 0]; pose['foot' + k] = [pe * amp * Math.max(0, fw) - coxa - joelho, 0, 0];
  }
  const a = amp * Math.abs(fw);
  // Braços e ombros contra as pernas; a espada vai baixa, para trás.
  pose.pelvis = [0, torce, bacia]; pose.chest = [mix(.05, .3, r) * fw, -c * mix(.17, .38, r) * a, -bacia * mix(1.2, 1.45, r)]; pose.head = [-mix(.03, .24, r) * fw, c * mix(.07, .22, r) * a, bacia * mix(.2, .4, r)];
  pose.armL = [-c * mix(.5, .95, r) * a + .1, 0, .16]; pose.elbowL = [-mix(.35, 1.5, r) + c * .2 * a, 0, 0]; pose.armR = [c * mix(.35, .7, r) * a + mix(.05, .3, r), 0, -.24]; pose.elbowR = [-mix(.3, .75, r), 0, 0]; pose.handR = [mix(.6, 1.1, r), 0, 0];
  return { pose, dip, desl };
}

// Poses. Braço e perna: x negativo vai para a frente. Cotovelo: x negativo dobra. Joelho: x positivo dobra.
export const POSES = {
  idle: t => ({ chest: [.02 + Math.sin(t * 2) * .02, .12, 0], head: [0, -.1, 0], armR: [-.15, 0, -.22], elbowR: [-.4, 0, 0], handR: [.5, 0, 0], armL: [.05, 0, .2], elbowL: [-.3, 0, 0], legL: [-.12, .1, .06], kneeL: [.12, 0, 0], legR: [.12, -.2, -.06], kneeR: [.12, 0, 0], footR: [-.2, 0, 0] }),
  jump: () => ({ chest: [-.05, 0, 0], legL: [-.9, 0, .05], kneeL: [1.2, 0, 0], legR: [.15, 0, -.05], kneeR: [.5, 0, 0], footL: [.5, 0, 0], footR: [.6, 0, 0], armL: [-.5, 0, 1], elbowL: [-.4, 0, 0], armR: [.2, 0, -.9], elbowR: [-.4, 0, 0], handR: [.8, 0, 0] }),
  hover: t => { const s = Math.sin(t * 2.4) * .08; return { chest: [-.08, 0, 0], head: [-.05, 0, 0], legL: [-.55 + s, 0, .05], kneeL: [.95 - s, 0, 0], legR: [.05 - s, 0, -.05], kneeR: [.4 + s, 0, 0], footL: [.6, 0, 0], footR: [.7, 0, 0], armL: [-.3, 0, .55 + s], elbowL: [-.55, 0, 0], armR: [-.2, 0, -.55 - s], elbowR: [-.5, 0, 0], handR: [.6, 0, 0] }; },
  fly: (t, k) => ({ chest: [-.12, 0, 0], head: [-.85, 0, 0], legL: [.08 + Math.sin(t * 4) * .05, 0, .03], kneeL: [.12, 0, 0], legR: [.05 - Math.sin(t * 4) * .05, 0, -.03], kneeR: [.32, 0, 0], footL: [.9, 0, 0], footR: [.9, 0, 0], armL: [.35 - k * .1, 0, .35], elbowL: [-.2, 0, 0], armR: [.4, 0, -.3], elbowR: [-.15, 0, 0], handR: [1.4, 0, 0] }),
  pousa: () => ({ chest: [.1, 0, 0], head: [.15, 0, 0], legL: [-.75, 0, .08], kneeL: [.45, 0, 0], legR: [-.35, 0, -.08], kneeR: [.6, 0, 0], footL: [-.1, 0, 0], armL: [-.4, 0, 1.1], elbowL: [-.3, 0, 0], armR: [-.3, 0, -1.1], elbowR: [-.3, 0, 0], handR: [.9, 0, 0] }),
  // g: força da freada, s: batida (1 asa atrás, -1 asa à frente)
  freia: (g, s) => ({ pelvis: [-.15 * g, 0, 0], chest: [.42 * g - s * .16, 0, 0], head: [.3 * g + s * .1, 0, 0], legL: [-1.2 * g - s * .22, 0, .1], kneeL: [.28 + (1 - s) * .16, 0, 0], legR: [-.92 * g - s * .22, 0, -.12], kneeR: [.42 + (1 - s) * .2, 0, 0], footL: [-.15, 0, 0], footR: [.1, 0, 0], armL: [-.75 * g + s * .3, 0, 1.05], elbowL: [-.35, 0, 0], armR: [-.6 * g + s * .3, 0, -1.05], elbowR: [-.35, 0, 0], handR: [.9, 0, 0] }),
  tuck: () => ({ chest: [.7, 0, 0], head: [.5, 0, 0], legL: [-1.9, 0, .05], kneeL: [2.1, 0, 0], legR: [-1.8, 0, -.05], kneeR: [2.1, 0, 0], armL: [-1.2, 0, .2], elbowL: [-1.5, 0, 0], armR: [-1, 0, -.4], elbowR: [-1.2, 0, 0], handR: [1, 0, 0] }),
  star: () => ({ legL: [0, 0, .7], legR: [0, 0, -.7], footL: [.6, 0, 0], footR: [.6, 0, 0], armL: [0, 0, 2.5], armR: [0, 0, -2.5], handR: [1.3, 0, 0] }),
  arch: () => ({ chest: [-.55, 0, 0], head: [-.45, 0, 0], legL: [.45, 0, .06], kneeL: [.5, 0, 0], legR: [.25, 0, -.06], kneeR: [.8, 0, 0], footL: [.9, 0, 0], footR: [.9, 0, 0], armL: [-2.4, 0, .5], armR: [-2.2, 0, -.6], handR: [1.2, 0, 0] }),
  crouch: () => ({ pelvis: [.35, 0, 0], chest: [.35, 0, 0], head: [-.5, 0, 0], legL: [-1.45, 0, .12], kneeL: [1.7, 0, 0], legR: [-.85, 0, -.15], kneeR: [1.9, 0, 0], footL: [-.4, 0, 0], armL: [.7, 0, .5], armR: [.8, 0, -.5], elbowR: [-.2, 0, 0], handR: [.8, 0, 0] }),
  guard: () => ({ pelvis: [0, -.3, 0], chest: [.12, .1, 0], head: [-.05, .2, 0], armR: [-1.35, 0, .55], elbowR: [-.9, 0, 0], handR: [.4, 1.1, 0], armL: [-1.25, 0, -.35], elbowL: [-1.2, 0, 0], legL: [-.5, 0, .1], kneeL: [.7, 0, 0], legR: [.25, 0, -.12], kneeR: [.45, 0, 0] }),
  hurt: () => ({ chest: [-.5, .3, 0], head: [-.4, 0, 0], armL: [-.7, 0, 1], armR: [-.6, 0, -1.1], legL: [-.6, 0, .1], kneeL: [.8, 0, 0], legR: [-.2, 0, -.1], kneeR: [.7, 0, 0] }),
  cast: () => ({ chest: [0, -.55, 0], head: [0, .5, 0], armL: [-1.55, 0, -.1], elbowL: [-.05, 0, 0], armR: [.3, 0, -.7], elbowR: [-.6, 0, 0], handR: [.4, 0, 0], legL: [-.35, 0, .05], kneeL: [.4, 0, 0], legR: [.3, 0, -.05], kneeR: [.4, 0, 0] }),
};
const L1 = { legL: [-.65, 0, .1], kneeL: [.75, 0, 0], legR: [.55, 0, -.1], kneeR: [.35, 0, 0], armL: [.5, 0, .6], elbowL: [-.8, 0, 0] };
const L2 = { legL: [.45, 0, .1], kneeL: [.5, 0, 0], legR: [-.7, 0, -.1], kneeR: [.8, 0, 0], armL: [-.4, 0, .8], elbowL: [-.6, 0, 0] };
// Cada golpe: [preparação, corte]
export const SLASH = {
  dir: [{ ...L2, pelvis: [0, -.4, 0], chest: [0, -.9, 0], head: [0, 1, 0], armR: [-1.9, 0, -1.4], elbowR: [-1, 0, 0], handR: [.4, 0, 0] }, { ...L1, pelvis: [.05, .3, 0], chest: [.15, .85, 0], head: [0, -.8, 0], armR: [-1.15, 0, .7], elbowR: [-.1, 0, 0], handR: [1.4, 0, 0] }],
  esq: [{ ...L1, pelvis: [0, .4, 0], chest: [0, .95, 0], head: [0, -1, 0], armR: [-1.6, 0, 1], elbowR: [-1, 0, 0], handR: [.6, 0, 0] }, { ...L2, pelvis: [0, -.3, 0], chest: [0, -.8, 0], head: [0, .8, 0], armR: [-1.45, 0, -1.35], elbowR: [-.1, 0, 0], handR: [1.4, 0, 0] }],
  cima: [{ ...L2, chest: [-.4, -.2, 0], armR: [-3, 0, -.2], elbowR: [-.9, 0, 0], handR: [.2, 0, 0] }, { ...L1, pelvis: [.2, 0, 0], chest: [.6, .25, 0], head: [-.5, 0, 0], armR: [-.75, 0, .1], elbowR: [-.05, 0, 0], handR: [1.4, 0, 0] }],
  sobe: [{ ...L1, pelvis: [.2, -.3, 0], chest: [.5, -.5, 0], armR: [.7, 0, -.4], elbowR: [-.1, 0, 0], handR: [1.3, 0, 0] }, { chest: [-.4, .2, 0], head: [-.4, 0, 0], armR: [-2.9, 0, -.1], elbowR: [0, 0, 0], handR: [1.4, 0, 0], armL: [.3, 0, .8], legL: [.2, 0, .05], kneeL: [.3, 0, 0], legR: [-.8, 0, 0], kneeR: [1.3, 0, 0] }],
  mergulho: [{ chest: [-.4, 0, 0], armR: [-3, 0, -.1], armL: [-2.9, 0, .1], elbowL: [-.3, 0, 0], legL: [.3, 0, 0], kneeL: [1.3, 0, 0], legR: [.3, 0, 0], kneeR: [1.5, 0, 0] }, { chest: [.3, 0, 0], head: [-.4, 0, 0], armR: [-1.3, 0, .15], armL: [-1.3, 0, -.25], handR: [1.5, 0, 0], legL: [.4, 0, 0], kneeL: [.9, 0, 0], legR: [.2, 0, 0], kneeR: [.6, 0, 0] }],
};
