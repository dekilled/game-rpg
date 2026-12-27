// Veste um personagem: transforma os dados do corpo e das roupas em malhas presas às juntas.
// Tudo que não tem textura própria vira uma malha só por junta, então trocar de roupa não pesa no celular.
import { T, V, merge, toon, solid } from './core.js';

export const LUGARES = { tronco: 'Tronco', quadril: 'Quadril', bracos: 'Braços', pes: 'Pés', costas: 'Costas', cabeca: 'Cabeça' };
const JUNTA_DO_LUGAR = { tronco: 'chest', quadril: 'pelvis', bracos: 'elbowL', pes: 'footL', costas: 'chest', cabeca: 'head' };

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
  pena: (l, w) => { const f = pena(l, w).toNonIndexed(), P = f.attributes.position, n = P.count, q = new Float32Array(n * 6); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { q[i * 3 + k] = P.array[i * 3 + k]; q[(2 * n - 1 - i) * 3 + k] = P.array[i * 3 + k] - (k === 2 ? .002 : 0); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(q, 3)); g.computeVertexNormals(); return g; }, // dos dois lados
};
const LIM = 400; // partes por peça: uma peça enorme trazida de fora não pode travar o celular
const forma = d => { const f = FORMAS[d.f]; if (!f) throw new Error(`Forma desconhecida: ${d.f}`); return { ...d, g: f(...d.a) }; };
const juntasDe = k => k.endsWith('*') ? [k.slice(0, -1) + 'L', k.slice(0, -1) + 'R'] : [k];

// Uma célula do molde de textura para cada parte da peça. Os dois lados do corpo dividem a mesma célula.
export function celulas(peca) { const l = []; for (const j in peca.partes) peca.partes[j].forEach((d, i) => l.push({ j, i, nome: d.n || `${j.replace('*', '')} ${i + 1}`, c: d.c })); if (peca.saia) l.push({ j: 'saia', i: 0, nome: 'saia', c: peca.saia.c }); if (peca.capa) l.push({ j: 'capa', i: 0, nome: 'capa', c: peca.capa.c }); const n = Math.ceil(Math.sqrt(l.length || 1)); return l.map((o, k) => ({ ...o, u: k % n / n, v: 1 - (Math.floor(k / n) + 1) / n, t: 1 / n })); }

export class Roupeiro {
  // h: { J, mat } do personagem. ficha: os dados do corpo.
  constructor(J, mat, dupla, ficha) { Object.assign(this, { J, mat, dupla, ficha, malhas: {}, extras: [], saia: [], capa: [], usa: {} }); this.repouso = {}; }
  // pecas: { lugar: peça }. texturas: { id: Texture }
  veste(pecas, texturas = {}) {
    this.limpa(); const cobre = new Set(), porJunta = {}; this.usa = pecas;
    const poe = (j, partes) => { for (const k of juntasDe(j)) { if (!this.J[k]) throw new Error(`Junta desconhecida: ${j}`); (porJunta[k] ??= []).push(...partes); } };
    const ativas = Object.values(pecas).filter(Boolean); for (const p of ativas) for (const n of p.cobre || []) cobre.add(n);
    for (const j in this.ficha.corpo) poe(j, this.ficha.corpo[j].filter(d => !cobre.has(d.n)).map(forma));
    for (const p of ativas) {
      const tex = texturas[p.id], cel = tex && celulas(p), acha = (j, i) => cel?.find(o => o.j === j && o.i === i), mat = tex && this.extra(toon({ map: tex, side: T.DoubleSide }));
      if (p.modelo) { this.modelo(p); continue; }
      for (const j in p.partes || {}) {
        const l = p.partes[j].slice(0, LIM).map((d, i) => ({ ...forma(d), cel: acha(j, i), ...(tex ? { c: '#fff', c2: '#fff' } : {}) }));
        if (!tex) poe(j, l); else for (const k of juntasDe(j)) this.prende(this.J[k], solid(merge(l), mat));
      }
      if (p.saia) this.fazSaia(p.saia, mat, acha('saia', 0)); if (p.capa) this.fazCapa(p.capa, mat, acha('capa', 0));
    }
    for (const k in porJunta) { const m = solid(merge(porJunta[k]), this.mat); this.malhas[k] = m; this.prende(this.J[k], m); }
  }
  extra(m) { this.extras.push(m); return m; }
  prende(pai, m) { pai.add(m); this.extras.push(m); return m; }
  limpa() { for (const o of this.extras) { if (o.isMaterial) o.dispose(); else { o.removeFromParent(); o.traverse(m => { if (m.isMesh && !m.userData.mantem) m.geometry.dispose(); }); } } this.extras = []; this.saia = []; this.capa = []; this.malhas = {}; }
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
  modelo(p) { for (const { junta, geo, mat } of p.modelo) { const m = new T.Mesh(geo, mat); m.castShadow = true; m.userData.mantem = true; this.prende(this.J[junta], m); } }
}

// Posição de cada junta com o personagem parado, no espaço do modelo.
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
  for (const p of Object.values(pecas)) if (p?.partes) for (const j in p.partes) for (const k of juntasDe(j)) poe(p.id, k, p.partes[j].map(forma));
  return new GLTFExporter().parseAsync(raiz, { binary: true });
}
// Molde de textura: uma célula por parte, com o nome e a cor de hoje.
export function molde(peca, lado = 1024) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = lado;
  for (const o of celulas(peca)) { const X = o.u * lado, Y = (1 - o.v - o.t) * lado, w = o.t * lado; x.fillStyle = o.c; x.fillRect(X, Y, w, w); x.strokeStyle = '#0006'; x.lineWidth = 3; x.strokeRect(X + 1, Y + 1, w - 2, w - 2); x.fillStyle = '#fff'; x.strokeStyle = '#000a'; x.font = `bold ${Math.min(30, w / 9)}px sans-serif`; x.strokeText(o.nome, X + 10, Y + 32); x.fillText(o.nome, X + 10, Y + 32); }
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
