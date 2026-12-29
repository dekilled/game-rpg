// Cabeça pronta vinda de outra ferramenta (Tripo3D e parecidas): acha a cabeça no arquivo, põe no tamanho e no lugar certos e deixa leve.
import { T, V } from './core.js';

export const QUEIXO = -.036, ALTO = .36, LIMITE = 12000; // altura do queixo e da cabeça na junta head, e o máximo de triângulos
export const AJUSTE = { tam: 1, alt: 0, frente: 0, giro: 0, corte: null }; // corte: quanto sai de baixo, de 0 a 1. null: o jogo decide

// Lê o arquivo e junta tudo em listas de vértices, já nas coordenadas da cena e na pose de descanso.
// osso: nome do osso → junta do jogo. ordem: junta → número. Com eles, cada vértice traz também os pesos do esqueleto.
export async function leMalhas(dados, { osso, ordem, imagem = 1024 } = {}) {
  const { GLTFLoader } = await import('../lib/gltf/GLTFLoader.js'), L = new GLTFLoader(); L.register(p => { p.textureLoader = new T.TextureLoader(p.options.manager); return { name: 'imagens' }; });
  const g = await L.parseAsync(dados, ''), partes = [], caixa = new T.Box3(), v = V(), w = V(), s = V(), ossos = {}; g.scene.updateMatrixWorld(true);
  const junta = o => { for (let q = o; q; q = q.parent) { const k = osso(q.name); if (k in ordem) return k; } return 'pelvis'; }; let temOsso = false;
  if (osso) { const usados = new Set(); g.scene.traverse(o => o.isSkinnedMesh && o.skeleton.bones.forEach(b => usados.add(b))); g.scene.traverse(o => { if (!usados.has(o)) return; temOsso = true; const k = osso(o.name); if (k && !ossos[k]) ossos[k] = o.getWorldPosition(V()); }); }
  g.scene.traverse(o => {
    if (!o.isMesh || /^corpo/i.test(o.name)) return; const geo = o.geometry, n = geo.attributes.position.count, pos = new Float32Array(n * 3); if (!geo.attributes.normal) geo.computeVertexNormals();
    const nor = new Float32Array(n * 3), N = geo.attributes.normal, nm = new T.Matrix3().getNormalMatrix(o.matrixWorld), pele = o.isSkinnedMesh && geo.attributes.skinIndex, A = geo.attributes.skinIndex, B = geo.attributes.skinWeight;
    const mats = pele && o.skeleton.bones.map((b, i) => new T.Matrix4().multiplyMatrices(b.matrixWorld, o.skeleton.boneInverses[i]).multiply(o.bindMatrix)), nms = mats && mats.map(m => new T.Matrix3().getNormalMatrix(m)), de = mats && osso && o.skeleton.bones.map(b => ordem[junta(b)]), ski = osso && temOsso ? new Uint8Array(n * 4) : null, skw = ski && new Float32Array(n * 4); if (ski && !pele) { const k = ordem[junta(o)]; for (let i = 0; i < n; i++) { ski[i * 4] = k; skw[i * 4] = 1; } }
    for (let i = 0; i < n; i++) {
      if (pele) { const p = V().fromBufferAttribute(geo.attributes.position, i), q = V().fromBufferAttribute(N, i); v.set(0, 0, 0); w.set(0, 0, 0); for (let k = 0; k < 4; k++) { const e = B.getComponent(i, k), b = A.getComponent(i, k); if (!e || !mats[b]) continue; v.addScaledVector(s.copy(p).applyMatrix4(mats[b]), e); w.addScaledVector(s.copy(q).applyMatrix3(nms[b]).normalize(), e); if (ski) { ski[i * 4 + k] = de[b]; skw[i * 4 + k] = e; } } }
      else { v.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(o.matrixWorld); w.fromBufferAttribute(N, i).applyMatrix3(nm); }
      caixa.expandByPoint(v); v.toArray(pos, i * 3); w.normalize().toArray(nor, i * 3);
    }
    const lista = [].concat(o.material), grupos = lista.length > 1 && geo.groups.length ? geo.groups : [{ start: 0, count: Infinity, materialIndex: 0 }], idx = geo.index ? geo.index.array : Uint32Array.from({ length: n }, (_, i) => i);
    for (const q of grupos) partes.push({ pos, nor, ski, skw, uv: geo.attributes.uv, cor: geo.attributes.color, idx: idx.slice(q.start, Math.min(idx.length, q.start + q.count)), mat: lista[q.materialIndex] || lista[0] });
  });
  if (!partes.length) throw new Error('Nenhuma peça no arquivo. O nome não pode começar com corpo.');
  const mapas = new Map(); for (const p of partes) { const m = p.mat?.map; if (m && !mapas.has(m)) mapas.set(m, reduzImagem(m, imagem)); p.map = mapas.get(m) || null; }
  return { partes, caixa, ossos: temOsso ? ossos : null };
}
export async function leCabeca(dados) {
  const { partes, caixa } = await leMalhas(dados), t = caixa.getSize(V()), corpo = t.y > 2.6 * Math.min(t.x, t.z); // alto e estreito: veio um corpo, e só a cabeça interessa
  return { partes, caixa, corpo, pescoco: corpo ? pescoco(partes, caixa) : 0 };
}
function reduzImagem(m, max) {
  const im = m.image, k = Math.min(1, max / Math.max(im.width, im.height)); if (k === 1) return m;
  const c = document.createElement('canvas'); c.width = im.width * k | 0; c.height = im.height * k | 0; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  const t = new T.CanvasTexture(c); t.flipY = m.flipY; t.wrapS = m.wrapS; t.wrapT = m.wrapT; t.colorSpace = T.SRGBColorSpace; t.offset.copy(m.offset); t.repeat.copy(m.repeat); t.rotation = m.rotation; m.dispose(); return t;
}
// Num corpo inteiro, o pescoço é a fatia mais estreita entre 9% e 22% abaixo do topo.
function pescoco(partes, caixa) {
  const N = 100, h = caixa.max.y - caixa.min.y, a = new Float32Array(N).fill(1e9), b = new Float32Array(N).fill(-1e9);
  for (const { pos } of partes) for (let i = 0; i < pos.length; i += 3) { const k = Math.min(N - 1, (caixa.max.y - pos[i + 1]) / h * N | 0); a[k] = Math.min(a[k], pos[i]); b[k] = Math.max(b[k], pos[i]); }
  let melhor = 14, w = 1e9; for (let k = 9; k <= 22; k++) if (b[k] > a[k] && b[k] - a[k] < w) { w = b[k] - a[k]; melhor = k; } return 1 - (melhor + 1) / N;
}
export const corteDe = (f, aj) => Math.min(.9, Math.max(f.corpo ? f.pescoco - .03 : 0, aj.corte ?? f.pescoco)); // de um corpo só entra a cabeça

// Junta vértices vizinhos numa grade até caber no limite. A posição é uma só por casa da grade, para não abrir frestas.
// A direção e a ilha da textura (pedaço de malha sem emenda) separam as cores que moram na mesma casa.
// Pedaços sem emenda, por união de vizinhos: média de textura só vale dentro da mesma ilha.
function ilhas(p) { if (p.ilha) return p.ilha; const n = p.pos.length / 3, pai = Uint32Array.from({ length: n }, (_, i) => i), raiz = i => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; }; for (let t = 0; t < p.idx.length; t += 3) { const a = raiz(p.idx[t]); pai[raiz(p.idx[t + 1])] = a; pai[raiz(p.idx[t + 2])] = a; } for (let i = 0; i < n; i++) pai[i] = raiz(i); return p.ilha = pai; }
// inteira: malha que já veio leve, sem juntar nada. fino(y): onde a grade tem metade do tamanho. ossos: quantas juntas somar por casa.
export function agrupa(p, min, lado, corte, { fino, ossos = 0, inteira } = {}) {
  const casas = new Map(), lugar = [], chave = new Map(), ilha = inteira ? null : ilhas(p), novo = new Int32Array(p.pos.length / 3).fill(-1), S = [], idx = [], vistos = new Set();
  const de = i => {
    if (novo[i] >= 0) return novo[i]; const j = i * 3, f = fino?.(p.pos[j + 1]) ? 1 : 0, casaL = f ? lado / 2 : lado, q = k => Math.min(1023, Math.max(0, (p.pos[j + k] - min[k]) / casaL | 0)), oct = (p.nor[j] > 0) + (p.nor[j + 1] > 0) * 2 + (p.nor[j + 2] > 0) * 4, u = p.uv ? p.uv.getX(i) : 0, w = p.uv ? p.uv.getY(i) : 0;
    const grade = ((q(0) * 1024 + q(1)) * 1024 + q(2)) * 2 + f, casa = inteira ? `${p.pos[j]},${p.pos[j + 1]},${p.pos[j + 2]}` : grade; let l = casas.get(casa); if (l === undefined) { l = lugar.length; casas.set(casa, l); lugar.push(p.ski ? new Float32Array(4 + ossos) : [0, 0, 0, 0]); } const L = lugar[l]; for (let k = 0; k < 3; k++) L[k] += p.pos[j + k]; L[3]++; if (p.ski) for (let k = 0; k < 4; k++) L[4 + p.ski[i * 4 + k]] += p.skw[i * 4 + k];
    const c = inteira ? i : (l * 8 + oct) * 4194304 + ilha[i]; let n = chave.get(c); if (n === undefined) { n = S.length; chave.set(c, n); S.push(new Float64Array(12)); S[n][0] = l; }
    const s = S[n]; for (let k = 0; k < 3; k++) s[3 + k] += p.nor[j + k]; s[6] += u; s[7] += w; if (p.cor) { s[8] += p.cor.getX(i); s[9] += p.cor.getY(i); s[10] += p.cor.getZ(i); } s[11]++; return novo[i] = n;
  };
  for (let t = 0; t < p.idx.length; t += 3) {
    const [x, y, z] = [p.idx[t], p.idx[t + 1], p.idx[t + 2]]; if ((p.pos[x * 3 + 1] + p.pos[y * 3 + 1] + p.pos[z * 3 + 1]) / 3 < corte) continue;
    const a = de(x), b = de(y), c = de(z), A = S[a][0], B = S[b][0], C = S[c][0]; if (A === B || B === C || A === C) continue; const m = Math.min(a, b, c), k = m === a ? [a, b, c] : m === b ? [b, c, a] : [c, a, b], id = (k[0] * 2097152 + k[1]) * 4096 + k[2] % 4096; if (vistos.has(id)) continue; vistos.add(id); idx.push(a, b, c);
  }
  return { S, idx, lugar };
}
export function montaGeo({ S, idx, lugar }, comCor) {
  const n = S.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), cor = comCor && new Float32Array(n * 3);
  S.forEach((s, i) => { const L = lugar[s[0]], l = Math.hypot(s[3], s[4], s[5]) || 1; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = L[k] / L[3]; nor[i * 3 + k] = s[3 + k] / l; if (cor) cor[i * 3 + k] = s[8 + k] / s[11]; } uv[i * 2] = s[6] / s[11]; uv[i * 2 + 1] = s[7] / s[11]; });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); if (cor) g.setAttribute('color', new T.BufferAttribute(cor, 3)); g.setIndex(idx); return g;
}
// Devolve as malhas leves, centradas: base em 0 e altura 1.
export function talha(f, aj) {
  const h = f.caixa.max.y - f.caixa.min.y, y0 = f.caixa.min.y + h * corteDe(f, aj), min = f.caixa.min.toArray(); min[1] = Math.max(min[1], y0 - h * .05); const topo = f.caixa.max.y - y0;
  const faz = lado => f.partes.map(p => agrupa(p, min, lado, y0)), conta = r => r.reduce((s, q) => s + q.idx.length / 3, 0);
  let r = faz(topo / 900); if (conta(r) > LIMITE) { let a = 30, b = 260; r = null; for (let i = 0; i < 6; i++) { const m = (a + b) / 2, q = faz(topo / m); if (conta(q) > LIMITE) b = m; else { a = m; r = q; } } r ||= faz(topo / 24); }
  const cx = new T.Box3(), geos = r.map((q, i) => q.idx.length ? { geo: montaGeo(q, !!f.partes[i].cor), p: f.partes[i] } : null).filter(Boolean); if (!geos.length) throw new Error('Nenhuma peça nessa altura. Corte menos.');
  for (const { geo } of geos) { geo.computeBoundingBox(); cx.union(geo.boundingBox); } const c = cx.getCenter(V()), t = cx.max.y - cx.min.y;
  for (const { geo } of geos) geo.translate(-c.x, -cx.min.y, -c.z).scale(1 / t, 1 / t, 1 / t);
  return { geos, tri: Math.round(conta(r)) };
}
export const encaixe = aj => new T.Matrix4().compose(V(0, QUEIXO + aj.alt, -.02 + aj.frente), new T.Quaternion().setFromAxisAngle(V(0, 1, 0), aj.giro * Math.PI / 2), V(1, 1, 1).multiplyScalar(ALTO * aj.tam));
