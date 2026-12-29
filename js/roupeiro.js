// Veste um personagem: transforma os dados do corpo e das roupas em malhas presas às juntas.
// Tudo que não tem textura própria vira uma malha só por junta, então trocar de roupa não pesa no celular.
import { T, V, lerp, merge, toon, solid } from './core.js';

export const LUGARES = { corpo: 'Corpo', rosto: 'Rosto', cabelo: 'Cabelo', tronco: 'Tronco', quadril: 'Quadril', bracos: 'Braços', pes: 'Pés', costas: 'Costas', cabeca: 'Cabeça', asas: 'Asas' };
const JUNTA_DO_LUGAR = { tronco: 'chest', quadril: 'pelvis', bracos: 'elbowL', pes: 'footL', costas: 'chest', cabeca: 'head', rosto: 'head', cabelo: 'head', asas: 'chest' };
const PINTURAS = new URL('../personagens/texturas/', import.meta.url).href, claro = new Uint8Array([176, 196, 214, 228, 240, 248, 255, 255]);
// Sombra macia para o rosto: em degraus duros a pele fica manchada.
export const macio = new T.DataTexture(claro, 8, 1, T.RedFormat); macio.minFilter = macio.magFilter = T.LinearFilter; macio.needsUpdate = true;

// Olhos que brilham: a íris acende na própria textura e um halo aparece na frente. Apagado, não custa desenho nenhum.
let halo; const fazHalo = () => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, .8], [.14, .7], [.3, .34], [.6, .09], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };
function acende(mat, cor) {
  const luz = { value: new T.Color(0) }; mat.userData.luz = luz; mat.userData.cor = new T.Color(cor); mat.customProgramCacheKey = () => 'olhos';
  mat.onBeforeCompile = s => { s.uniforms.luzOlhos = luz; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 luzOlhos;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_MAP\ntotalEmissiveRadiance += luzOlhos * smoothstep(.1, .35, sampledDiffuseColor.b - sampledDiffuseColor.r);\n#endif'); };
}
export function pena(len, w) {
  const s = new T.Shape(); s.moveTo(0, 0);
  s.bezierCurveTo(w * .9, -len * .2, w * .75, -len * .8, w * .1, -len);
  s.bezierCurveTo(-w * .55, -len * .85, -w * .6, -len * .2, 0, 0);
  return new T.ShapeGeometry(s, 5);
}
const FORMAS = {
  capsula: (r, l) => new T.CapsuleGeometry(r, l, 4, 10), esfera: r => new T.SphereGeometry(r, 16, 12), cilindro: (a, b, h) => new T.CylinderGeometry(a, b, h, 12),
  cone: (r, h, n = 8) => new T.ConeGeometry(r, h, n), torno: (...p) => new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), 16), aro: (r, t, n = 6, m = 20) => new T.TorusGeometry(r, t, n, m),
  octaedro: r => new T.OctahedronGeometry(r), caixa: (x, y, z) => new T.BoxGeometry(x, y, z),
  cabeca, mecha: fita,
  pena: (l, w) => { const f = pena(l, w).toNonIndexed(), P = f.attributes.position, n = P.count, q = new Float32Array(n * 6); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { q[i * 3 + k] = P.array[i * 3 + k]; q[(2 * n - 1 - i) * 3 + k] = P.array[i * 3 + k] - (k === 2 ? .002 : 0); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(q, 3)); g.computeVertexNormals(); return g; }, // dos dois lados
};
// Cabeça numa malha só. cortes: [altura, meia largura, frente, centro, atrás]; relevos: [x, y, sx, sy, altura]. perfil: [y, frente, espalha], a linha do meio vista de lado. Em pixels do desenho de frente.
function cabeca(cortes, relevos, perfil = []) {
  const M = .0005, C = 27, ys = []; for (let i = 1; i < cortes.length; i++) { const a = cortes[i - 1][0], b = cortes[i][0], n = Math.max(1, Math.round((a - b) / (a > 330 ? 7.5 : 26))); for (let k = 0; k < n; k++) ys.push(a + (b - a) * k / n); } ys.push(cortes.at(-1)[0]);
  const corte = y => { let i = 1; while (i < cortes.length - 1 && y < cortes[i][0]) i++; const p = n => cortes[Math.min(cortes.length - 1, Math.max(0, n))], [a0, a, b, b1] = [p(i - 2), p(i - 1), p(i), p(i + 1)], t = (a[0] - y) / (a[0] - b[0] || 1), t2 = t * t, t3 = t2 * t; return [1, 2, 3, 4].map(k => { const q = (n, m) => (m[k] - n[k]) / ((n[0] - m[0]) || 1) * (a[0] - b[0]); return a[k] * (2 * t3 - 3 * t2 + 1) + q(a0, b) * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + q(a, b1) * (t3 - t2); }); };
  // Curva única e lisa do meio do rosto: sem somar relevos um em cima do outro, o nariz não ondula.
  const linha = y => { const n = perfil.length; if (!n || y <= perfil[0][0] - 40 || y >= perfil[n - 1][0]) return null; let i = 0; while (i < n - 2 && y > perfil[i + 1][0]) i++; const p = k => perfil[Math.min(n - 1, Math.max(0, k))], [z, a, b, c] = [p(i - 1), p(i), p(i + 1), p(i + 2)], h = b[0] - a[0], t = Math.min(1, Math.max(0, (y - a[0]) / h)), t2 = t * t, t3 = t2 * t, q = (u, v, k) => (v[k] - u[k]) / ((v[0] - u[0]) || 1) * h, f = k => a[k] * (2 * t3 - 3 * t2 + 1) + q(z, b, k) * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + q(a, c, k) * (t3 - t2); return [f(1), f(2), Math.min(1, (y - perfil[0][0] + 40) / 40, (perfil[n - 1][0] - y) / 16)]; };
  const pos = [], uv = [], idx = [], L = 2 * C + 1, sobe = (x, y) => relevos.reduce((s, [a, b, sx, sy, h]) => s + h * (Math.exp(-(((x - a) / sx) ** 2) - ((y - b) / sy) ** 2) + (a ? Math.exp(-(((x + a) / sx) ** 2) - ((y - b) / sy) ** 2) : 0)), 0);
  for (const y of ys) { const [w, f, c, b] = corte(y), m = linha(y); for (let i = -C; i <= C; i++) { const u = Math.abs(i) / C, a = Math.PI * u ** 1.35, cs = Math.cos(a), x = Math.sign(i) * Math.sin(a) * w, z = c + (cs > 0 ? (f - c) * cs ** .82 + (sobe(x, y) + (m ? (m[0] - f) * m[2] * Math.exp(-((x / m[1]) ** 2)) : 0)) * Math.min(1, cs * 2.5) : (b - c) * (-cs) ** .9); pos.push(x * M, .124 - (y - 400) * M, z * M); uv.push(.5 + x / 616, 1 - (y - 130) / 616); } }
  const n = ys.length; for (let j = 0; j < n - 1; j++) for (let i = 0; i < L - 1; i++) { const o = j * L + i; idx.push(o, o + 1, o + L, o + 1, o + L + 1, o + L); }
  const [, f, , b] = cortes[0], k = pos.length / 3; pos.push(0, .124 - (cortes[0][0] - 400 - 6) * M, (f + b) / 2 * M); uv.push(.5, .04); for (let i = 0; i < L - 1; i++) idx.push(i + 1, i, k);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, P = g.attributes.position, v = V(), e = V(); for (let j = 0; j < n; j++) { const a = j * L, z = a + L - 1; v.fromBufferAttribute(N, a).add(e.fromBufferAttribute(N, z)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(z, v.x, v.y, v.z); }
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(N, i); e.set(P.getX(i), (P.getY(i) - .13) * .8, P.getZ(i) + .02).normalize(); v.lerp(e, .6).normalize(); N.setXYZ(i, v.x, v.y, v.z); } // luz calma no rosto: um pouco de relevo, mais de bola
  return g;
}
// Mecha de cabelo: fita grossa que segue os pontos, larga no meio e fina na ponta.
function fita(pts, larg, esp) {
  const c = new T.CatmullRomCurve3(pts.map(p => V(...p))), n = Math.max(8, pts.length * 2), R = 6, pos = [], idx = [], centro = V(0, .13, -.02);
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = c.getPoint(t), d = c.getTangent(t), fora = p.clone().sub(centro); fora.addScaledVector(d, -fora.dot(d)).normalize(); const lado = V().crossVectors(d, fora), w = larg * (t < .5 ? lerp(.55, 1, Math.sin(t * Math.PI)) : Math.cos((t - .5) * Math.PI) ** .95 + .01), e = esp * Math.min(1, (1 - t) * 3 + .1);
    for (let k = 0; k < R; k++) { const a = k / R * 6.2832; pos.push(...p.clone().addScaledVector(lado, Math.cos(a) * w).addScaledVector(fora, Math.sin(a) * e - (Math.cos(a) ** 2) * w * w * 3.2).toArray()); if (i < n) { const o = i * R + k, q = i * R + (k + 1) % R; idx.push(o, o + R, q, q, o + R, q + R); } }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const LIM = 400; // partes por peça: uma peça enorme trazida de fora não pode travar o celular
const forma = d => { const f = FORMAS[d.f]; if (!f) throw new Error(`Forma desconhecida: ${d.f}`); return { ...d, g: f(...d.a) }; };
// Roupa do jogo por cima de um corpo de fora: abre a peça até a medida dele, já montada, sem engrossar a altura.
const alarga = (d, [x, z]) => { const m = new T.Matrix4().compose(V(...(d.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(d.r || [0, 0, 0]))), V(...(d.s || [1, 1, 1]))).premultiply(new T.Matrix4().makeScale(x, 1, z)); d.g.applyMatrix4(m); return { ...d, p: undefined, r: undefined, s: undefined }; };
const juntasDe = k => k.endsWith('*') ? [k.slice(0, -1) + 'L', k.slice(0, -1) + 'R'] : [k];

// Uma célula do molde de textura para cada parte da peça. Os dois lados do corpo dividem a mesma célula.
export function celulas(peca) { const l = []; for (const j in peca.partes) peca.partes[j].forEach((d, i) => l.push({ j, i, nome: d.n || `${j.replace('*', '')} ${i + 1}`, c: d.c })); if (peca.saia) l.push({ j: 'saia', i: 0, nome: 'saia', c: peca.saia.c }); if (peca.saiao) l.push({ j: 'saiao', i: 0, nome: 'saia', c: peca.saiao.c }); if (peca.capa) l.push({ j: 'capa', i: 0, nome: 'capa', c: peca.capa.c }); const n = Math.ceil(Math.sqrt(l.length || 1)); return l.map((o, k) => ({ ...o, u: k % n / n, v: 1 - (Math.floor(k / n) + 1) / n, t: 1 / n })); }

export class Roupeiro {
  // h: { J, mat } do personagem. ficha: os dados do corpo.
  constructor(J, mat, dupla, ficha) { Object.assign(this, { J, mat, dupla, ficha, malhas: {}, extras: [], saia: [], capa: [], fios: [], saiao: null, usa: {} }); this.repouso = {}; }
  // pecas: { lugar: peça }. texturas: { id: Texture }
  veste(pecas, texturas = {}) {
    this.limpa(); const cobre = new Set(), porJunta = {}; this.usa = pecas;
    const poe = (j, partes) => { for (const k of juntasDe(j)) { if (!this.J[k]) throw new Error(`Junta desconhecida: ${j}`); (porJunta[k] ??= []).push(...partes); } };
    const novo = pecas.corpo?.ossos ? pecas.corpo : null, ativas = Object.entries(pecas).filter(([l, p]) => p && l !== 'corpo' && !(novo && (novo.cabeca && (l === 'rosto' || l === 'cabelo')))).map(([, p]) => p); this.corpo = null; for (const w of this.asas || []) for (const m of w.malhas) m.visible = !novo?.asas; for (const p of ativas) for (const n of p.cobre || []) cobre.add(n);
    for (const j in this.ficha.corpo) poe(j, this.ficha.corpo[j].filter(d => novo ? d.n === 'pescoco' && !novo.cabeca : !cobre.has(d.n)).map(forma)); if (novo) this.fazCorpo(novo);
    const corpoNovo = novo?.medidas, serve = (p, j) => { const c = corpoNovo?.cintura; return c && p.lugar === 'quadril' && j === 'pelvis' ? [(c[0] + .006) / .128, (c[1] + .006) / .1] : null; };
    for (const p of ativas) {
      const tex = !p.pintura && texturas[p.id], cel = tex && celulas(p), acha = (j, i) => cel?.find(o => o.j === j && o.i === i), mat = tex && this.extra(toon({ map: tex, side: T.DoubleSide }));
      if (p.modelo) { this.modelo(p); continue; }
      for (const j in p.partes || {}) {
        if (p.pintura) { // textura pintada para a peça inteira: a do jogo ou a que o jogador trouxe
          const m = this.pintura(p.pintura, texturas[p.id]), l = p.partes[j].filter(d => d.pintura).map(d => ({ ...forma(d), c: '#fff', c2: '#fff', cel: { u: 0, v: 0, t: 1 } }));
          for (const k of juntasDe(j)) this.prende(this.J[k], solid(merge(l), m, .0028)); poe(j, p.partes[j].filter(d => !d.pintura).map(forma)); continue;
        }
        const folga = serve(p, j), l = p.partes[j].slice(0, LIM).map((d, i) => ({ ...(folga ? alarga(forma(d), folga) : forma(d)), cel: acha(j, i), ...(tex ? { c: '#fff', c2: '#fff' } : {}) }));
        if (!tex) poe(j, l); else for (const k of juntasDe(j)) this.prende(this.J[k], solid(merge(l), mat));
      }
      if (p.saiao) this.fazSaiao(corpoNovo?.cintura ? { ...p.saiao, raio: corpoNovo.cintura.map(v => v + .012), quadril: corpoNovo.quadril.map(v => v + .026), perna: .112 } : p.saiao, mat, acha('saiao', 0)); for (const f of p.fios || []) this.fazFio(f); if (p.asas) this.pintaAsas?.(p.asas);
      if (p.saia) this.fazSaia(p.saia, mat, acha('saia', 0)); if (p.capa) this.fazCapa(p.capa, mat, acha('capa', 0));
    }
    for (const k in porJunta) {
      if (!porJunta[k].length) continue;
      const m = solid(merge(porJunta[k].filter(d => !d.liso)), this.mat, k === 'head' ? .0036 : true), lisos = porJunta[k].filter(d => d.liso); this.malhas[k] = m; this.prende(this.J[k], m);
      if (lisos.length) m.add(new T.Mesh(merge(lisos), this.mat)); // olhos e boca, sem contorno
    }
  }
  pintura(nome, trazida) { const m = this.pele ||= new T.MeshToonMaterial({ vertexColors: true, gradientMap: macio }); this.pinturas ||= {}; m.map = trazida || (this.pinturas[nome] ||= carrega(PINTURAS + nome)); m.needsUpdate = true; return m; }
  // Corpo inteiro trazido de fora: malhas que dobram, presas às juntas do jogo. Uma malha por região, para a primeira pessoa esconder o que taparia a vista.
  fazCorpo(p) {
    if (p.olhos && p.cabeca) { for (const { mat } of p.modelo) if (!mat.userData.luz) acende(mat, p.olhos.cor); this.fazOlhos(p.olhos); }
    const ossos = p.ossos.map(k => this.J[k] || this.asas[k.endsWith('L') ? 0 : 1][k.startsWith('asa') ? 'a' : 'b']), esq = new T.Skeleton(ossos, p.inv), c = this.corpo = { cabeca: [], tronco: [], bracos: [], pernas: [], asas: [], esq };
    for (const { geo, dura, mat, grupo } of p.modelo) { if (grupo === 'cabeca' && !p.cabeca) continue; const m = new T.SkinnedMesh(geo, mat); m.userData = { mantem: true, geo, dura }; m.castShadow = true; m.frustumCulled = false; this.prende(this.J.pelvis.parent, m); m.bind(esq, new T.Matrix4()); c[grupo].push(m); }
  }
  fazOlhos({ cor, lugar }) {
    const mat = this.extra(new T.SpriteMaterial({ map: halo ||= fazHalo(), color: cor, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    this.olhos = lugar.map(([x, y, z]) => { const s = new T.Sprite(mat); s.position.set(x, y, z + .012); s.visible = false; return this.prende(this.J.head, s); });
  }
  // q: 0 apagado, 1 aceso
  brilhaOlhos(q, longe = 0) { // longe: metros até a câmera. O halo cresce um pouco para ainda ser visto de longe.
    if (!this.olhos || (!q && !this.olhar)) return; this.olhar = q; const { luz, cor } = this.usa.corpo.modelo[0].mat.userData;
    luz.value.copy(cor).multiplyScalar(q * 2); for (const s of this.olhos) { s.visible = q > 0; const k = (.6 + q * .4) * (1 + Math.min(1.6, longe * .22)); s.scale.set(.085 * k, .05 * k, 1); s.material.opacity = q * .8; }
  }
  // Primeira pessoa: o que some, igual ao corpo do jogo.
  dentro(cabeca, tronco, bracos) { const c = this.corpo; if (!c) return; const v = (g, on) => c[g].forEach(m => m.visible = on); v('cabeca', !cabeca); v('tronco', !tronco); v('bracos', !bracos); v('asas', this.asas[0].mirror.visible); c.bracos.forEach(m => m.geometry = tronco ? m.userData.dura : m.userData.geo); }
  extra(m) { this.extras.push(m); return m; }
  prende(pai, m) { pai.add(m); this.extras.push(m); return m; }
  limpa() { this.corpo?.esq.dispose(); for (const o of this.extras) { if (o.isMaterial) o.dispose(); else { o.removeFromParent(); o.traverse(m => { if (m.isMesh && !m.userData.mantem) m.geometry.dispose(); }); } } this.extras = []; this.saia = []; this.capa = []; this.fios = []; this.saiao = this.olhos = null; this.olhar = 0; this.malhas = {}; }
  // Mecha de cabelo em elos. solto: cai rente às costas em vez de sair como rabo de cavalo.
  fazFio({ p, elo, raios, c, c2, laco, larg = 1, solto = false }) {
    let pai = this.J.head; const elos = [];
    raios.forEach((r, i) => {
      const g = new T.Group(); g.position.set(...(i ? [0, -elo, 0] : p)); if (i) pai.add(g); else this.prende(pai, g); pai = g; elos.push(g);
      g.add(solid(merge([{ g: new T.CapsuleGeometry(r, .09, 4, 10), c, c2: solto ? c : c2, p: [0, -.06, 0], s: [larg, 1, solto ? .62 : 1] }, ...(laco && !i ? [{ g: new T.SphereGeometry(.05, 16, 12), c: laco, s: [1, .6, 1] }] : [])]), this.mat));
    });
    this.fios.push({ elos, solto });
  }
  // Saia comprida: um pano só, que as pernas empurram por dentro. fenda: abertura na frente. bico: pontas da frente mais longas.
  fazSaiao(d, mat, cel) {
    const C = 22, L = 8, n = (C + 1) * (L + 1), pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [], a = new T.Color(cel ? '#fff' : d.c), b = new T.Color(cel ? '#fff' : d.c2), k = new T.Color();
    for (let i = 0; i <= C; i++) for (let j = 0; j <= L; j++) {
      const o = i * (L + 1) + j; k.copy(b).lerp(a, j / L * .75 + (i % 2) * .07); cor.set([k.r, k.g, k.b], o * 3); if (cel) uv.set([cel.u + (.01 + i / C * .98) * cel.t, cel.v + (.99 - j / L * .98) * cel.t], o * 2);
      if (i < C && j < L) idx.push(o, o + 1, o + L + 1, o + 1, o + L + 2, o + L + 1);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(cor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new T.Sphere(V(0, -.4, 0), 1.3);
    const m = new T.Mesh(g, mat || this.dupla); m.castShadow = true; this.prende(this.J.pelvis, m); this.saiao = { d, g, C, L, r: new Float32Array(n).fill(-1) };
  }
  // vento: 0 a 1. Cada coluna do pano desce medindo onde as pernas estão, sem mudar de comprimento.
  moveSaiao(vento, t, dt) {
    const s = this.saiao; if (!s) return; const { d, g, C, L, r } = s, P = g.attributes.position.array, J = this.J, pernas = ['L', 'R'].map(l => { const h = J['leg' + l], q = V(0, -.42, 0).applyQuaternion(h.quaternion).add(h.position), pe = V(0, -.4, 0).applyQuaternion(J['knee' + l].quaternion).applyQuaternion(h.quaternion).add(q); return [h.position, q, pe]; });
    const lado = (d.fenda || 0) * .5, k = 1 - Math.exp(-16 * dt);
    for (let i = 0; i <= C; i++) {
      const u = i / C, f = Math.abs(u - .5) * 2, longo = d.comp + d.bico * Math.max(0, f - .5) * 2; let y = .085, ant = 0;
      for (let j = 0; j <= L; j++) {
        const o = i * (L + 1) + j, q = j / L, seg = longo / L, a = (d.fenda ? .32 : 0) + lado * q + u * (6.2832 - 2 * lado * q), sx = Math.sin(a), sz = Math.cos(a), base = 1 / Math.hypot(sx / d.raio[0], sz / d.raio[1]); let alvo = base + d.abre * q + (i % 2 && i < C ? -.012 : .006) * q * 1.5;
        const arco = q * longo; for (const [h, m, e] of pernas) { const w = Math.min(1, arco / .42), z = Math.min(1, Math.max(0, (arco - .42) / .4)), x = arco < .42 ? h.x + (m.x - h.x) * w : m.x + (e.x - m.x) * z, zz = arco < .42 ? h.z + (m.z - h.z) * w : m.z + (e.z - m.z) * z; alvo = Math.max(alvo, x * sx + zz * sz + (d.perna || .088) - q * .012); }
        if (d.quadril) alvo = Math.max(alvo, base + (1 / Math.hypot(sx / d.quadril[0], sz / d.quadril[1]) - base) * Math.min(1, arco / .12));
        alvo += q * q * (vento * .1 * (1 - sz) + Math.sin(t * (2 + vento * 7) - j * .8 + i * .7) * (.006 + vento * .035));
        let v = r[o] < 0 ? alvo : r[o] + (alvo - r[o]) * k; if (j) { const lim = seg * .94; v = Math.min(ant + lim, Math.max(ant - lim, v)); y -= Math.sqrt(Math.max(0, seg * seg - (v - ant) ** 2)); } r[o] = ant = v;
        P[o * 3] = sx * v; P[o * 3 + 1] = y; P[o * 3 + 2] = sz * v;
      }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  }
  fazSaia({ n, comp, larg, raio, c, c2, reta }, mat, cel) {
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283, g = new T.Group(), f = new T.Group(); g.position.set(Math.sin(a) * raio[0], 0, Math.cos(a) * raio[1]); g.rotation.y = a; g.add(f);
      const geo = reta ? new T.BoxGeometry(larg, comp, .014) : pena(comp, larg); f.add(solid(merge([{ g: geo, p: reta ? [0, -comp / 2, 0] : [0, 0, 0], c: cel ? '#fff' : c, c2: cel ? '#fff' : [].concat(c2)[i % [].concat(c2).length], cel }]), mat || this.dupla, !!reta)); this.prende(this.J.pelvis, g); this.saia.push({ g: f, a });
    }
  }
  fazCapa({ p, elos, elo, larg, c, c2 }, mat, cel) {
    let pai = this.J.chest;
    for (let i = 0; i < elos; i++) {
      const g = new T.Group(), w = k => larg[0] + (larg[1] - larg[0]) * k / elos; g.position.set(...(i ? [0, -elo, 0] : p)); if (i) pai.add(g); else this.prende(pai, g);
      const geo = new T.PlaneGeometry(1, elo * 1.04, 4, 1), P = geo.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), q = i + (y < 0 ? 1 : 0); P.setX(k, x * w(q)); P.setZ(k, -.05 * (1 - (x * 2) ** 2)); } geo.computeVertexNormals();
      const fx = cel && { ...cel, v: cel.v + cel.t * (elos - 1 - i) / elos, th: cel.t / elos };
      const m = new T.Mesh(merge([{ g: geo, p: [0, -elo / 2, 0], c: cel ? '#fff' : c, c2: cel ? '#fff' : c2, cel: fx }]), mat || this.dupla); m.castShadow = true; g.add(m); this.capa.push(g); pai = g;
    }
  }
  // Peça trazida de outra ferramenta: cada objeto vai para a junta que tem o nome dele, ou para a junta do lugar.
  modelo(p) { for (const { junta, geo, mat } of p.modelo) { const m = new T.Mesh(geo, mat); m.castShadow = true; if (p.encaixe) { m.matrixAutoUpdate = false; m.matrix.copy(p.encaixe); } m.userData.mantem = true; this.prende(this.J[junta], m); } }
}

// Posição de cada junta com o personagem parado, no espaço do modelo.
const carrega = url => { const t = new T.TextureLoader().load(url); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
export function repouso(ficha) {
  const r = {}, pega = k => { if (r[k]) return r[k]; const lado = /[LR]$/.test(k) && ficha.juntas[k.slice(0, -1) + '*'] ? k.slice(-1) : '', d = ficha.juntas[lado ? k.slice(0, -1) + '*' : k], pai = d[0].replace('*', lado); return r[k] = (pai ? pega(pai).clone() : V()).add(V(d[1] * (lado === 'R' ? -1 : 1), d[2], d[3])); };
  for (const k in ficha.juntas) juntasDe(k).forEach(pega); return r;
}
export async function abreModelo(dados, lugar, ficha) {
  const { GLTFLoader } = await import('../lib/gltf/GLTFLoader.js'), g = await new GLTFLoader().parseAsync(dados, ''), r = repouso(ficha), out = []; let tri = 0; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!o.isMesh) return; let junta = null, base = false; for (let q = o; q; q = q.parent) { const n = q.name.split(/[_.\s]/); if (n[0] === 'corpo') base = true; junta ??= n.find(x => r[x]) || null; } if (base) return; // o manequim que veio junto fica de fora
    junta ||= JUNTA_DO_LUGAR[lugar]; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-r[junta].x, -r[junta].y, -r[junta].z); if (!geo.attributes.normal) geo.computeVertexNormals(); tri += (geo.index || geo.attributes.position).count / 3;
    const m = Array.isArray(o.material) ? o.material[0] : o.material; out.push({ junta, geo, mat: toon({ vertexColors: !!geo.attributes.color, map: m?.map || null, color: m?.color || '#fff', side: T.DoubleSide }) });
  });
  if (!out.length) throw new Error('Nenhuma peça no arquivo. O nome não pode começar com corpo.'); if (tri > 30000) throw new Error(`Peça pesada demais: ${Math.round(tri / 1000)} mil triângulos. O limite é 30 mil.`);
  return { malhas: out, tri: Math.round(tri) };
}
// Personagem parado, em pedaços com nome, para abrir em outra ferramenta.
export async function salvaModelo(ficha, pecas) {
  const { GLTFExporter } = await import('../lib/gltf/GLTFExporter.js'), raiz = new T.Group(), r = repouso(ficha), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide }), G = {}; raiz.name = ficha.nome;
  const cobre = new Set(Object.values(pecas).filter(Boolean).flatMap(p => p.cobre || []));
  const poe = (nome, k, partes) => { if (!partes.length) return; const m = new T.Mesh(merge(partes), mat); m.name = `${nome}_${k}`; m.position.copy(r[k]); raiz.add(m); };
  for (const j in ficha.corpo) for (const k of juntasDe(j)) poe('corpo', k, ficha.corpo[j].filter(d => !cobre.has(d.n)).map(forma));
  for (const p of Object.values(pecas)) if (p?.partes) for (const j in p.partes) for (const k of juntasDe(j)) {
    poe(p.id, k, p.partes[j].filter(d => !d.pintura).map(forma)); const l = p.partes[j].filter(d => d.pintura); if (!l.length) continue;
    const map = await new T.TextureLoader().loadAsync(PINTURAS + p.pintura); map.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(merge(l.map(d => ({ ...forma(d), c: '#fff', c2: '#fff', cel: { u: 0, v: 0, t: 1 } }))), new T.MeshStandardMaterial({ map, roughness: .9 })); m.name = `${p.id}_pele_${k}`; m.position.copy(r[k]); raiz.add(m);
  }
  return new GLTFExporter().parseAsync(raiz, { binary: true });
}
// Molde de textura: uma célula por parte, com o nome e a cor de hoje.
export async function molde(peca, lado = 1024) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = lado;
  if (peca.pintura) { const im = new Image(); im.src = PINTURAS + peca.pintura; await im.decode(); x.drawImage(im, 0, 0, lado, lado); return new Promise(ok => c.toBlob(ok, 'image/png')); } // rosto: o molde é a própria pintura
  for (const o of celulas(peca)) { const X = o.u * lado, Y = (1 - o.v - o.t) * lado, w = o.t * lado; x.fillStyle = o.c; x.fillRect(X, Y, w, w); x.strokeStyle = '#0006'; x.lineWidth = 3; x.strokeRect(X + 1, Y + 1, w - 2, w - 2); x.fillStyle = '#fff'; x.strokeStyle = '#000a'; x.font = `bold ${Math.min(30, w / 9)}px sans-serif`; x.strokeText(o.nome, X + 10, Y + 32); x.fillText(o.nome, X + 10, Y + 32); }
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
