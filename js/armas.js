// Armas e o jeito de carregá-las: sacar, guardar, empunhar com uma ou duas mãos e puxar a corda do arco.
// Nada aqui conhece a elfa: o Arsenal funciona com qualquer Corpo.
import { T, V, clamp, damp, lerp, smooth, merge, toon, solid } from './core.js';
import { prende, assenta, giro, olhaPara } from './corpo.js';
import { snd } from './fx.js';

const GOLD = '#f2bf4b', LEATHER = '#6b3f35', LEATHER2 = '#94604a', WOOD = '#7a4a2e', WOOD2 = '#c08a4e', LAMINA = '#dffdf4', JADE = '#54d8bd', GREEN = '#0f6b56', GREEN2 = '#35a67c';
const cap = (r, l) => new T.CapsuleGeometry(r, l, 4, 8), cyl = (a, b, h, n = 8) => new T.CylinderGeometry(a, b, h, n), oct = new T.OctahedronGeometry(.5), DEITA = [Math.PI / 2, 0, 0];
const E0 = { p: V(0, -.03, 0), q: giro(0, 0, 0) };

function lamina(forma) { const s = new T.Shape(); s.moveTo(...forma[0]); for (const p of forma.slice(1)) s.quadraticCurveTo(...p); const g = new T.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -.01); return g; }

// mao: em qual mão vai. costas/cinto: onde fica guardada (junta, posição, giro). Todas apontam para +Z a partir do punho.
const MODELOS = {
  espada: {
    mao: 'R', junta: 'pelvis', p: V(.2, .1, .1), q: giro(2.25, 0, 0), punho: E0, polo: V(-1, .1, -.2),
    faz: mat => solid(merge([
      { g: oct, c: LAMINA, p: [0, 0, .62], s: [.03, .085, 1.02] }, { g: oct, c: JADE, p: [0, 0, .55], s: [.045, .02, .75] },
      { g: cap(.017, .17), c: LEATHER, p: [0, 0, -.01], r: DEITA }, { g: new T.TorusGeometry(.085, .016, 5, 14, Math.PI), c: GOLD, p: [0, 0, .06], r: [0, Math.PI / 2, -Math.PI / 2] },
      { g: new T.SphereGeometry(.026, 10, 8), c: GOLD, p: [0, 0, -.13] }]), mat), fio: [.3, 1.12],
    bainha: [{ g: oct, c: LEATHER, c2: LEATHER2, p: [0, 0, .62], s: [.06, .115, 1.06] }, { g: cyl(.05, .05, .05), c: GOLD, p: [0, 0, .13], r: DEITA, s: [.6, 1, 1] }, { g: oct, c: GOLD, p: [0, 0, 1.08], s: [.07, .09, .16] }],
  },
  escudo: {
    mao: 'L', junta: 'chest', p: V(0, .12, -.2), q: giro(0, Math.PI / 2, 0), punho: { p: V(.05, .06, 0), q: giro(0, 0, 0) }, polo: V(1, .2, -.6),
    faz: mat => solid(merge([ // face para +X
      { g: new T.LatheGeometry([[0, .035], [.1, .03], [.3, -.012], [.33, 0], [.27, .03], [.12, .066], [0, .07]].map(p => new T.Vector2(...p)), 20), c: GREEN, c2: GREEN2, r: [0, 0, -Math.PI / 2] },
      { g: new T.TorusGeometry(.325, .02, 6, 24), c: GOLD, r: [0, Math.PI / 2, 0] }, { g: oct, c: '#7dffe0', p: [.075, 0, 0], s: [.06, .13, .1] },
      ...[0, 1, 2, 3].map(i => ({ g: oct, c: GOLD, p: [.05, Math.sin(i * 1.571 + .785) * .18, Math.cos(i * 1.571 + .785) * .18], r: [i * 1.571 + .785 - 1.571, 0, 0], s: [.03, .2, .06] })),
      { g: cap(.014, .14), c: LEATHER, p: [-.02, 0, 0] }]), mat),
  },
  machado: {
    mao: 'R', junta: 'chest', p: V(-.1, .02, -.2), q: giro(-1.25, -.55, 0), punho: E0, polo: V(-1, .6, -.3), cabo: [-.42, .28], duas: true, fio: [.45, .8],
    faz: mat => solid(merge([
      { g: cyl(.019, .023, 1.22), c: WOOD, c2: WOOD2, p: [0, 0, .14], r: DEITA }, { g: cyl(.03, .03, .26), c: LEATHER, p: [0, 0, -.28], r: DEITA }, { g: cyl(.027, .027, .2), c: LEATHER, p: [0, 0, .02], r: DEITA },
      ...[1, -1].map(s => ({ g: lamina([[.02, -.06], [.16, -.06, .3, -.22], [.37, 0, .3, .22], [.16, .06, .02, .06]]), c: '#a9c4c9', c2: LAMINA, p: [0, 0, .62], r: [0, -Math.PI / 2, s > 0 ? Math.PI / 2 : -Math.PI / 2] })),
      { g: oct, c: GOLD, p: [0, 0, .62], s: [.09, .1, .22] }, { g: oct, c: JADE, p: [0, 0, .78], s: [.05, .05, .2] }, { g: oct, c: GOLD, p: [0, 0, -.47], s: [.07, .07, .1] }]), mat),
  },
  arco: {
    mao: 'L', junta: 'chest', p: V(.04, .12, -.21), q: giro(-1.05, 0, -Math.PI / 2), punho: E0, polo: V(1, .5, -.4),
    faz: mat => {
      const g = new T.Group(), u = g.userData; g.add(solid(merge([{ g: cap(.021, .1), c: LEATHER, r: DEITA }, { g: cyl(.027, .027, .02), c: GOLD, p: [0, 0, .075], r: DEITA }, { g: cyl(.027, .027, .02), c: GOLD, p: [0, 0, -.075], r: DEITA }]), mat));
      u.pas = [1, -1].map(s => {
        const pa = new T.Group(); pa.position.z = s * .08; g.add(pa);
        const c = new T.CatmullRomCurve3([V(0, 0, 0), V(0, -.045, s * .16), V(0, .03, s * .36), V(0, .13, s * .52), V(0, .12, s * .6)]);
        pa.add(solid(merge([{ g: new T.TubeGeometry(c, 14, .016, 6), c: WOOD, c2: WOOD2 }, { g: oct, c: GOLD, p: [0, .125, s * .58], s: [.045, .045, .08] }]), mat));
        const ponta = new T.Object3D(); ponta.position.set(0, .135, s * .57); pa.add(ponta); return { pa, ponta, s };
      });
      const fm = new T.MeshBasicMaterial({ color: '#fff3cf' }), fio = new T.CylinderGeometry(.005, .005, 1, 4); fio.translate(0, .5, 0);
      u.fios = [new T.Mesh(fio, fm), new T.Mesh(fio, fm)]; g.add(...u.fios);
      u.flecha = solid(merge([{ g: cyl(.009, .009, .74, 5), c: WOOD2, p: [0, -.37, 0] }, { g: new T.ConeGeometry(.024, .09, 5), c: LAMINA, p: [0, -.77, 0], r: [Math.PI, 0, 0] }, ...[0, 2.09, 4.19].map(a => ({ g: oct, c: '#3fbf9c', p: [Math.sin(a) * .022, -.09, Math.cos(a) * .022], r: [0, a, 0], s: [.005, .13, .05] }))]), mat, false);
      u.flecha.visible = false; g.add(u.flecha); u.puxa = 0; u.vibra = 0; return g;
    },
  },
};
export const CONJUNTOS = [
  { id: 'espada', nome: 'Espada', itens: ['espada'] }, { id: 'escudo', nome: 'Espada e escudo', curto: 'Escudo', itens: ['espada', 'escudo'] },
  { id: 'machado', nome: 'Machado de duas mãos', curto: 'Machado', itens: ['machado'] }, { id: 'arco', nome: 'Arco', itens: ['arco'] },
];
const CORDA = .135, PUXADA = .4, NOCK = V();
const estica = (m, a, b) => { m.position.copy(a); const d = V().copy(b).sub(a), l = d.length(); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.multiplyScalar(1 / l)); };
const IDA = .24, VOLTA = .16; // tempo da mão até o encaixe e de volta

export class Arsenal {
  constructor(corpo) {
    this.c = corpo; this.mat = toon(); this.itens = {}; this.sel = 0; this.fila = []; this.passo = null; this.corda = 0;
    const J = corpo.J;
    for (const [id, m] of Object.entries(MODELOS)) {
      const obj = new T.Group(), enc = new T.Object3D(); obj.add(m.faz(this.mat)); enc.position.copy(m.p); enc.quaternion.copy(m.q); J[m.junta].add(enc);
      if (m.bainha) enc.add(solid(merge(m.bainha), this.mat));
      if (m.fio) obj.userData.fio = m.fio.map(z => { const o = new T.Object3D(); o.position.z = z; obj.add(o); return o; });
      this.itens[id] = { id, m, obj, enc, mao: null }; this.guarda(id, true);
    }
    // Aljava no quadril direito.
    this.aljava = new T.Object3D(); this.aljava.position.set(-.2, .1, -.06); this.aljava.rotation.set(.45, 0, -.12); J.pelvis.add(this.aljava);
    this.aljava.add(solid(merge([{ g: cyl(.06, .045, .4), c: LEATHER, c2: LEATHER2, p: [0, -.16, 0] }, { g: cyl(.065, .065, .03), c: GOLD, p: [0, .03, 0] }, ...[0, 1, 2, 3].flatMap(i => { const a = i * 1.7, x = Math.sin(a) * .026, z = Math.cos(a) * .026; return [{ g: cyl(.007, .007, .2, 4), c: WOOD2, p: [x, .1, z] }, { g: oct, c: '#3fbf9c', p: [x, .17, z], s: [.035, .11, .035] }]; })]), this.mat));
    this.arco = this.itens.arco.obj.children[0].userData; this.equipa(0, true);
  }
  get conj() { return CONJUNTOS[this.sel]; }
  get ocupado() { return !!this.passo || this.fila.length > 0; }
  get naMao() { return this.conj.itens.every(i => this.itens[i].mao); }
  livre(lado) { return !Object.values(this.itens).some(i => i.mao && (i.m.mao === lado || i.m.duas)); }
  tem(id) { return !!this.itens[id].mao; }
  guarda(id) { const i = this.itens[id]; i.mao = null; i.enc.add(i.obj); i.obj.position.set(0, 0, 0); i.obj.quaternion.identity(); i.obj.scale.set(1, 1, 1); i.obj.userData.enc = null; }
  empunha(id) { const i = this.itens[id], p = i.m.punho; i.mao = i.m.mao; this.c.J['hand' + i.mao].add(i.obj); i.obj.position.copy(p.p); i.obj.quaternion.copy(p.q); i.obj.userData.enc = null; }
  // Troca na hora, sem gesto: início de jogo.
  equipa(n, naMao) { this.fila.length = 0; this.passo = null; this.sel = n; for (const id in this.itens) naMao && this.conj.itens.includes(id) ? this.empunha(id) : this.guarda(id); this.mostra(); }
  // Só o que está em uso aparece no corpo: a espada no cinto e as peças do conjunto atual.
  mostra() { for (const id in this.itens) { const i = this.itens[id]; i.obj.visible = !!i.mao || id === 'espada' || this.conj.itens.includes(id) || this.fila.some(f => f.itens.includes(id)) || !!this.passo?.itens.includes(id); } this.aljava.visible = this.itens.arco.obj.visible; }
  // Leva as mãos aos encaixes: primeiro guarda o que sobra, depois saca o que falta.
  muda(n, naMao) {
    const quer = naMao ? CONJUNTOS[n].itens : [], tira = Object.keys(this.itens).filter(i => this.itens[i].mao && !quer.includes(i)), poe = quer.filter(i => !this.itens[i].mao);
    this.fila = []; if (this.passo && !this.passo.feito) this.passo = null; if (tira.length) this.fila.push({ itens: tira, poe: false, t: 0 }); if (poe.length) this.fila.push({ itens: poe, poe: true, t: 0 });
    this.sel = n; this.corda = 0; this.mostra();
  }
  alterna() { if (!this.ocupado) this.muda(this.sel, !this.naMao); else this.muda(this.sel, !(this.fila.at(-1) || this.passo).poe); }
  // Pontas da arma, para o rastro do corte.
  get fio() { return this.itens[this.conj.itens[0]].obj.userData.fio; }

  // Chamar antes de corpo.aplica. `luta`: a pose do golpe manda no braço direito. `puxa`: 0 a 1 com `mira` no mundo, ou null.
  atualiza(dt, { luta = false, deitada = false, puxa = null, mira = null } = {}) {
    const c = this.c, J = c.J; for (const id in this.itens) assenta(this.itens[id].obj, dt);
    if (!this.passo && this.fila.length) this.passo = this.fila.shift();
    const f = this.passo;
    if (f) {
      f.t += dt; if (!f.itens.length) f.t = 9;
      if (f.t < IDA) for (const id of f.itens) { const i = this.itens[id]; c.pede(i.m.mao, i.enc.getWorldPosition(V()), { k: 20, polo: i.m.polo }); }
      else if (!f.feito) {
        f.feito = true;
        for (const id of f.itens) { const i = this.itens[id]; if (f.poe) { i.mao = i.m.mao; prende(i.obj, J['hand' + i.mao], i.m.punho.p, i.m.punho.q); } else { i.mao = null; prende(i.obj, i.enc, V(), new T.Quaternion()); } }
        snd(f.poe ? 'saca' : 'guarda');
      }
      if (f.t > IDA + (this.fila.length ? .06 : VOLTA)) { this.passo = null; if (!this.fila.length) this.mostra(); }
    }
    // Machado: a mão esquerda corre pelo cabo até onde alcança.
    const m = this.itens.machado;
    if (m.mao && !this.passo) {
      if (!luta && !deitada) c.pede('R', V(-.15, .02, .3), { local: true, q: olhaPara(V(-.72, .62, .28), V(0, 0, 1)), polo: V(-1, -.6, -.4), k: 10 });
      if (!deitada) {
        const o = m.obj, [a, b] = m.m.cabo;
        c.pede('L', () => o.localToWorld(V(0, 0, luta ? clamp(o.worldToLocal(J.armL.getWorldPosition(V())).z, a, -.14) : clamp(a + .06, a, b))), { k: 26, polo: V(1, -.7, -.2) });
      }
    }
    this.arqueiro(dt, puxa, mira);
  }
  // Arco: busca a flecha, encaixa, puxa a corda e solta. A corda e as pás dobram junto.
  arqueiro(dt, puxa, mira) {
    const c = this.c, J = c.J, a = this.arco, b = this.itens.arco, g = b.obj;
    if (b.mao && mira) {
      const q = olhaPara(mira, V(0, 1, 0), '-y'), sobe = clamp(V().copy(mira).applyQuaternion(J.chest.getWorldQuaternion(new T.Quaternion()).invert()).y, 0, 1);
      // A corda termina no queixo. Deitada no voo, à frente do peito.
      const fim = J.chest.localToWorld(V(-.02 + .07 * sobe, .4 - .16 * sobe, .18 + .08 * sobe));
      c.pede('L', fim.addScaledVector(mira, (CORDA + PUXADA) * c.esc), { q, k: 18, polo: V(1, -.6, 0) });
      if (puxa === null) { if (a.puxa > .02) a.vibra = 1; a.puxa = damp(a.puxa, 0, 60, dt); a.flecha.visible = false; } // acabou de soltar: o braço do arco ainda fica no alvo
      else {
        a.puxa = damp(a.puxa, smooth(.36, 1, puxa), 40, dt); a.flecha.visible = puxa > .2;
        if (puxa < .2) c.pede('R', this.aljava.localToWorld(V(0, .2, 0)), { k: 24, polo: V(-1, .3, -.5) });
        else c.pede('R', () => g.localToWorld(this.nock(NOCK)), { k: lerp(18, 40, smooth(.3, .5, puxa)), polo: V(-.8, .3, -.6) });
      }
    } else { if (a.puxa > .02) a.vibra = 1; a.puxa = damp(a.puxa, 0, 60, dt); a.flecha.visible = false; }
    if (!g.visible) return;
    a.vibra = Math.max(0, a.vibra - dt * 3); this.onda = (this.onda || 0) + dt * 95;
    for (const p of a.pas) p.pa.rotation.x = p.s * (-a.puxa * .3 + Math.sin(this.onda) * .03 * a.vibra);
    const n = this.nock(V()); a.flecha.position.copy(n);
    a.pas.forEach((p, i) => { p.pa.updateMatrix(); estica(a.fios[i], V().copy(p.ponta.position).applyMatrix4(p.pa.matrix), n); });
  }
  nock(o) { const a = this.arco; return o.set(0, CORDA + a.puxa * PUXADA + Math.sin(this.onda || 0) * .03 * a.vibra, 0); }
}
