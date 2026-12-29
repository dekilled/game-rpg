// Corpo inteiro vindo de outra ferramenta, com ou sem esqueleto: acha as juntas, liga a malha às juntas do jogo e deixa leve.
// O tamanho de cada braço e perna é acertado para as medidas do jogo, então andar, voar, nadar e golpear funcionam sem mudar nada.
import { T, V, clamp } from './core.js';
import { leMalhas, agrupa, montaGeo } from './cabeca.js';
import { repouso } from './roupeiro.js';

export const OSSOS = ['pelvis', 'chest', 'head', ...['L', 'R'].flatMap(l => ['arm', 'elbow', 'hand', 'leg', 'knee', 'foot'].map(k => k + l)), 'asaL', 'pontaL', 'asaR', 'pontaR'];
export const GRUPOS = ['cabeca', 'tronco', 'bracos', 'pernas', 'asas'];
export const AJUSTE_CORPO = { giro: 0, ombro: 0, quadril: 0, cabeca: true }; // giro em voltas de 90 graus, ombro e quadril em metros
const LIMITE = 18000, ALTURA = 1.79, I = Object.fromEntries(OSSOS.map((n, i) => [n, i])), DOBRA = .62;
const grupoDe = i => i === I.head ? 0 : i === I.chest ? 1 : i >= I.asaL ? 4 : /^(arm|elbow|hand)/.test(OSSOS[i]) ? 2 : 3;
const suave = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const erro = txt => Object.assign(new Error(txt), { claro: true });

// Nome de osso das ferramentas comuns (Tripo3D, Mixamo, Blender, Unreal, VRM) para a junta do jogo.
export function juntaDoOsso(nome) {
  const n = nome.replace(/mixamorig\d*/i, '').replace(/bip0?0?1/i, ''), m = n.toLowerCase(), l = /left/.test(m) || /(^|_)l(_|\d|$)/.test(m) || /[a-z]L\d*$/.test(n) ? 'L' : /right/.test(m) || /(^|_)r(_|\d|$)/.test(m) || /[a-z]R\d*$/.test(n) ? 'R' : '';
  if (/wing/.test(m)) return l ? 'asa' + l : null;
  if (l) {
    if (/thumb|index|middle|ring|pinky|little|finger|hand|wrist/.test(m)) return 'hand' + l; if (/fore_?arm|lower_?arm|elbow/.test(m)) return 'elbow' + l;
    if (/shoulder|clavicle|collar/.test(m)) return 'chest'; if (/arm/.test(m)) return 'arm' + l;
    if (/toe|ball|foot|ankle/.test(m)) return 'foot' + l; if (/up_?leg|upper_?leg|thigh/.test(m)) return 'leg' + l; if (/calf|shin|knee|leg/.test(m)) return 'knee' + l;
  }
  if (/head|neck/.test(m)) return 'head'; if (/spine|chest|torso|waist/.test(m)) return 'chest'; if (/hips?$|pelvis/.test(m) && !l) return 'pelvis'; return null;
}

const quantil = (l, q) => { l.sort((a, b) => a - b); return l[Math.min(l.length - 1, l.length * q | 0)]; };
const meio = l => l.length ? (quantil(l, .06) + quantil(l, .94)) / 2 : 0;
function aplica(f, m) { const v = V(), nm = new T.Matrix3().getNormalMatrix(m); for (const p of f.partes) for (let i = 0; i < p.pos.length; i += 3) { v.fromArray(p.pos, i).applyMatrix4(m).toArray(p.pos, i); v.fromArray(p.nor, i).applyMatrix3(nm).normalize().toArray(p.nor, i); } for (const k in f.ossos) f.ossos[k].applyMatrix4(m); }
function amostra(f) { let n = 0; for (const p of f.partes) n += p.pos.length / 3; const passo = Math.max(1, Math.ceil(n / 120000)), l = []; for (const p of f.partes) for (let i = 0; i < p.pos.length; i += 3 * passo) l.push([p.pos[i], p.pos[i + 1], p.pos[i + 2]]); return l; }

// Põe o corpo de pé, olhando para a frente, com os pés no chão e a altura do modelo.
function endireita(f, aj) {
  const o = f.ossos, m = new T.Matrix4();
  if (o) { const x = o.armL.clone().sub(o.armR).normalize(), y = o.head.clone().sub(o.pelvis).normalize(), z = V().crossVectors(x, y).normalize(); y.crossVectors(z, x); aplica(f, m.makeBasis(x, y, z).transpose()); }
  let l = amostra(f), c = limites(l); if (!o && c.t[2] > c.t[0] * 1.25) { aplica(f, m.makeRotationY(Math.PI / 2)); l = amostra(f); c = limites(l); } // braços abertos no outro eixo
  if (aj.giro) { aplica(f, m.makeRotationY(aj.giro * Math.PI / 2)); l = amostra(f); c = limites(l); }
  const h0 = c.t[1], cx = o ? (o.armL.x + o.armR.x) / 2 : (c.a[0] + c.b[0]) / 2, meioCorpo = l.filter(p => Math.abs(p[0] - cx) < h0 * .06).map(p => p[1]), topo = meioCorpo.length ? quantil(meioCorpo, .9995) : c.b[1], h = topo - c.a[1]; // asas podem passar da cabeça
  const zc = meio(l.filter(p => { const y = (p[1] - c.a[1]) / h; return y > .5 && y < .6 && Math.abs(p[0] - cx) < h * .06; }).map(p => p[2])), k = ALTURA / h;
  aplica(f, m.makeScale(k, k, k).multiply(new T.Matrix4().makeTranslation(-cx, -c.a[1], -zc))); l = amostra(f);
  if (!o && !aj.giro) { // o pé aponta para a frente
    const pe = meio(l.filter(p => p[1] < .06).map(p => p[2])), canela = meio(l.filter(p => p[1] > .16 && p[1] < .24 && Math.abs(p[0]) < .3).map(p => p[2])); if (pe < canela - .012) { aplica(f, m.makeRotationY(Math.PI)); l = amostra(f); }
  }
  return l;
}
const limites = l => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const p of l) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], p[k]); b[k] = Math.max(b[k], p[k]); } return { a, b, t: b.map((v, k) => v - a[k]) }; };

// As asas do arquivo, quando existem, enchem de alto a baixo o espaço ao lado do tronco.
function achaAsas(l) { let n = 0; for (let x = .36; x < .6; x += .06) { const y = l.filter(p => Math.abs(Math.abs(p[0]) - x) < .03 && p[1] > .7).map(p => p[1]); if (y.length > 20 && quantil(y, .95) - quantil(y, .05) > .32) n++; } return n >= 3; }

// Sem esqueleto: mede ombro, cotovelo, pulso, quadril, joelho e tornozelo na própria malha.
function mede(l, asas) {
  const fatia = (x, dx) => l.filter(p => Math.abs(Math.abs(p[0]) - x) < dx && p[1] > .75), frente = q => { if (!asas || !q.length) return q; const z = quantil(q.map(p => p[2]), .98); return q.filter(p => p[2] > z - .07); };
  let ponta = 0; if (asas) { for (let x = .4; x < .98; x += .03) { if (frente(fatia(x, .015)).length < 4) break; ponta = x; } ponta = clamp(ponta, .72, .92); } else ponta = limites(l.filter(p => p[1] > .5).map(p => [Math.abs(p[0]), p[1], p[2]])).b[0];
  if (ponta < .5) throw erro('Os braços precisam estar abertos, em pose de T ou de A. Gere de novo com os braços longe do corpo.');
  const em = x => { const q = frente(fatia(x, .025)); return V(x, meio(q.map(p => p[1])), meio(q.map(p => p[2]))); }, a = em(ponta * .42), b = em(ponta * .75), inclina = (b.y - a.y) / (b.x - a.x), ombroX = clamp(ponta * .2, .14, .19);
  const ombro = V(ombroX, clamp(a.y - inclina * (a.x - ombroX), 1.3, 1.52), clamp(a.z, -.08, .08)), mao = V(ponta, b.y + inclina * (ponta - b.x), b.z), eixo = mao.clone().sub(ombro), no = k => ombro.clone().addScaledVector(eixo, k);
  let pesc = 1.5, w = 1e9; for (let y = 1.44; y < 1.58; y += .01) { const q = l.filter(p => Math.abs(p[1] - y) < .008 && Math.abs(p[0]) < .3 && (!asas || p[2] > -.09)).map(p => Math.abs(p[0])); if (q.length > 6) { const r = quantil(q, .95); if (r < w) { w = r; pesc = y; } } }
  const pes = l.filter(p => p[1] < .1), pe = V(clamp(meio(pes.map(p => Math.abs(p[0]))), .06, .3), .095, meio(l.filter(p => p[1] > .1 && p[1] < .18 && Math.abs(p[0]) < .35).map(p => p[2]))), quadril = V(clamp(pe.x, .075, .1), .93, 0), jo = quadril.clone().lerp(pe, .51);
  const zj = l.filter(p => Math.abs(p[1] - jo.y) < .03 && Math.abs(p[0]) < .3).map(p => p[2]); if (zj.length) jo.z = clamp(meio(zj), jo.z - .04, jo.z + .06);
  const j = { pelvis: V(0, .95, 0), head: V(0, pesc - .015, clamp(ombro.z, -.05, .03)) };
  for (const [s, k] of [['L', 1], ['R', -1]]) for (const [n, p] of [['arm', ombro], ['elbow', no(.375)], ['hand', no(.735)], ['ponta', mao], ['leg', quadril], ['knee', jo], ['foot', pe]]) j[n + s] = V(p.x * k, p.y, p.z);
  return j;
}

// Peso de cada junta em um ponto, só pela posição.
function pesos(j, asas) {
  const seg = s => { const a = j['arm' + s], e = j['elbow' + s], h = j['hand' + s], d = h.clone().sub(a), n = d.length(); return { a, d: d.divideScalar(n), ce: e.distanceTo(a), n }; }, B = { L: seg('L'), R: seg('R') }, q = V();
  return (x, y, z, W) => {
    W.fill(0); const s = x > 0 ? 'L' : 'R', ax = Math.abs(x), b = B[s]; q.set(x, y, z).sub(b.a); const along = q.dot(b.d), perp = Math.sqrt(Math.max(0, q.lengthSq() - along * along));
    if (asas && ehAsa(j, ax, y, z, perp, along)) { const p = suave(DOBRA - .08, DOBRA + .08, ax - .06); W[I['asa' + s]] = 1 - p; W[I['ponta' + s]] = p; return; }
    const br = suave(-.045, .055, along) * (1 - suave(.095, .13, perp)), e = suave(-.045, .045, along - b.ce), m = suave(-.025, .025, along - b.n);
    W[I['arm' + s]] = br * (1 - e); W[I['elbow' + s]] = br * e * (1 - m); W[I['hand' + s]] = br * e * m; const r = 1 - br; if (r < .001) return;
    const pe = j['foot' + s], jo = j['knee' + s], qd = j['leg' + s], t = clamp((qd.y - y) / (qd.y - pe.y), 0, 1), dx = Math.hypot(ax - Math.abs(qd.x + (pe.x - qd.x) * t), z - (qd.z + (pe.z - qd.z) * t)), pano = suave(.09, .17, dx);
    const perna = r * suave(.06, -.08, y - qd.y), lado = suave(-(.03 + pano * .13), .03 + pano * .13, x), ka = suave(.05, -.05, y - jo.y), fa = Math.max(suave(.03, -.03, y - pe.y), suave(.03, .075, z - pe.z) * suave(.24, .17, y)); // o bico do pé é todo do pé
    for (const [l, k] of [['L', lado], ['R', 1 - lado]]) { W[I['leg' + l]] += perna * k * (1 - ka); W[I['knee' + l]] += perna * k * ka * (1 - fa); W[I['foot' + l]] += perna * k * ka * fa; }
    const c = r - perna, pt = suave(-.07, .07, y - j.chest.y), cb = suave(-.03, .03, y - j.head.y) * (1 - suave(.09, .13, ax) * suave(.06, .03, y - j.head.y)); W[I.pelvis] += c * (1 - pt); W[I.chest] += c * pt * (1 - cb); W[I.head] += c * pt * cb;
  };
}
const ehAsa = (j, ax, y, z, perp, along) => y > .45 && (ax > .3 ? perp > .075 || along > j.handL.distanceTo(j.armL) + .24 : z < -.1 && y > (ax > .2 ? .85 : 1.02) && y < j.head.y - .02 && (ax > .035) && perp > .06);

// Para cada junta, a matriz que leva o corpo do arquivo para a junta do jogo, já no comprimento certo.
function amarras(j, r) {
  const M = {}, baixo = V(0, -1, 0), mat = () => new T.Matrix4(), desloca = p => mat().makeTranslation(-p.x, -p.y, -p.z), dist = (a, b) => r[a].distanceTo(r[b]);
  const osso = (p, fim, longo, so) => { const d = fim.clone().sub(p), n = d.length(), k = clamp(longo / n, .6, 1.6), e = d.divideScalar(n).toArray(), S = mat(); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) S.elements[a * 4 + b] = (a === b ? 1 : 0) + (k - 1) * e[a] * e[b]; const R = mat().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(d, baixo)); return so ? R.multiply(desloca(so)) : R.multiply(S).multiply(desloca(p)); };
  M.pelvis = desloca(j.pelvis); const ombro = j.armL.clone().add(j.armR).multiplyScalar(.5), sy = (r.head.y - r.chest.y) / (j.head.y - j.chest.y), sx = clamp(r.armL.x / Math.abs(j.armL.x - ombro.x), .85, 1.25);
  M.chest = mat().makeScale(1 + (sx - 1) * .6, sy, 1).multiply(desloca(j.chest)); M.head = desloca(j.head);
  for (const l of ['L', 'R']) {
    M['arm' + l] = osso(j['arm' + l], j['elbow' + l], dist('armL', 'elbowL')); M['elbow' + l] = osso(j['elbow' + l], j['hand' + l], dist('elbowL', 'handL')); M['hand' + l] = osso(j['elbow' + l], j['hand' + l], 1, j['hand' + l]);
    M['leg' + l] = osso(j['leg' + l], j['knee' + l], dist('legL', 'kneeL')); M['knee' + l] = osso(j['knee' + l], j['foot' + l], dist('kneeL', 'footL')); M['foot' + l] = desloca(j['foot' + l]);
    const raiz = desloca(V(l === 'L' ? .06 : -.06, ombro.y - .05, ombro.z - .1)); if (l === 'R') raiz.premultiply(mat().makeScale(-1, 1, 1)); M['asa' + l] = raiz; M['ponta' + l] = mat().makeTranslation(-DOBRA, 0, 0).multiply(raiz);
  }
  return OSSOS.map(k => M[k].toArray());
}

export async function leCorpo(dados, ficha, aj) {
  const f = await leMalhas(dados, { osso: juntaDoOsso, ordem: I, imagem: 2048 }), falta = ['pelvis', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR'].filter(k => !f.ossos?.[k]);
  if (falta.length) f.ossos = null; const l = endireita(f, aj), c = limites(l), meioZ = l.filter(p => Math.abs(p[0]) < .1 && p[1] > .85 && p[1] < 1.2).map(p => p[2]); if (c.t[1] > 3.2 || !meioZ.length || quantil(meioZ, .97) - quantil(meioZ, .03) > .6) throw erro('Isso não parece um corpo de pé. Para uma cabeça sozinha, use o lugar Rosto.');
  const asas = achaAsas(l), j = f.ossos || mede(l, asas);
  if (f.ossos) for (const s of ['L', 'R']) { j['hand' + s] ||= j['elbow' + s].clone().multiplyScalar(2).sub(j['arm' + s]); j['foot' + s].y = .095; } // o tornozelo do jogo fica rente ao chão, com ou sem salto
  for (const s of ['L', 'R']) { for (const k of ['arm', 'elbow', 'hand']) j[k + s].y += aj.ombro; j['leg' + s].y += aj.quadril; } if (!f.ossos) j.pelvis.y += aj.quadril;
  const r = repouso(ficha); j.chest = j.pelvis.clone().lerp(j.head, (r.chest.y - r.pelvis.y) / (r.head.y - r.pelvis.y));
  // Deixa leve: grade fina na cabeça, mais larga no corpo.
  const min = c.a.map(v => v - .01), fino = y => y > j.head.y + .02, faz = lado => f.partes.map(p => agrupa(p, min, lado, -1, { fino, ossos: OSSOS.length })), conta = q => q.reduce((s, x) => s + x.idx.length / 3, 0);
  const total = f.partes.reduce((s, p) => s + p.idx.length / 3, 0); let q = total <= LIMITE ? f.partes.map(p => agrupa(p, min, .003, -1, { ossos: OSSOS.length, inteira: true })) : faz(.003); if (conta(q) > LIMITE) { let a = .003, b = .05; q = null; for (let i = 0; i < 7; i++) { const m = (a + b) / 2, x = faz(m); if (conta(x) > LIMITE) a = m; else { b = m; q = x; } } q ||= faz(.05); }
  const porLugar = pesos(j, asas), W = new Float32Array(OSSOS.length), malhas = [];
  q.forEach((g, i) => {
    if (!g.idx.length) return; const p = f.partes[i], geo = montaGeo(g, !!p.cor), P = geo.attributes.position.array, n = P.length / 3, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), grupo = new Uint8Array(n);
    for (let v = 0; v < n; v++) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; porLugar(x, y, z, W); const L = g.lugar[g.S[v][0]];
      if (f.ossos && p.ski && !(W[I.asaL] + W[I.pontaL] + W[I.asaR] + W[I.pontaR])) for (let k = 0; k < W.length; k++) W[k] = L[4 + k] / L[3]; // com esqueleto, valem os pesos do arquivo
      const o = [...W.keys()].sort((a, b) => W[b] - W[a]).slice(0, 4), t = o.reduce((s, k) => s + W[k], 0) || 1; o.forEach((k, m) => { si[v * 4 + m] = k; sw[v * 4 + m] = W[k] / t; }); grupo[v] = grupoDe(o[0]);
    }
    const idx = GRUPOS.map(() => []); for (let t = 0; t < g.idx.length; t += 3) { const [a, b, d] = [g.idx[t], g.idx[t + 1], g.idx[t + 2]], k = grupo[a] === grupo[b] || grupo[a] === grupo[d] ? grupo[a] : grupo[b]; idx[k].push(a, b, d); }
    malhas.push({ geo, p, si, sw, idx: idx.map(v => Uint32Array.from(v)) });
  });
  const inv = amarras(j, r); return { malhas, inv, medidas: tiraMedidas(malhas, inv), tri: Math.round(conta(q)), asas: malhas.some(m => m.idx[4].length > 200), esqueleto: !!f.ossos };
}
// Cintura e quadril em volta das juntas, para as roupas do jogo servirem por cima: meia largura e quanto vai para a frente ou para trás.
function tiraMedidas(malhas, inv) {
  const v = V(), M = inv.map(a => new T.Matrix4().fromArray(a)), f = { cintura: [I.pelvis, .06, .105], quadril: [I.pelvis, -.12, .02] }, o = {};
  for (const k in f) { const [j, a, b] = f[k], x = [], z = []; for (const { geo, si } of malhas) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { if (grupoDe(si[i * 4]) === 2 || grupoDe(si[i * 4]) === 4) continue; v.fromBufferAttribute(P, i).applyMatrix4(M[j]); if (v.y > a && v.y < b && Math.abs(v.x) < .24) { x.push(Math.abs(v.x)); z.push(Math.abs(v.z)); } } } o[k] = x.length ? [quantil(x, .99), quantil(z, .99)] : null; }
  return o;
}
// Voando em primeira pessoa os braços saem do tronco: sem dividir peso com ele, o ombro não estica na frente da câmera.
export function soBraco(si, sw) { const n = sw.slice(); for (let i = 0; i < n.length; i += 4) { let t = 0; for (let k = 0; k < 4; k++) { if (grupoDe(si[i + k]) !== 2) n[i + k] = 0; t += n[i + k]; } if (t) for (let k = 0; k < 4; k++) n[i + k] /= t; else n.set(sw.subarray(i, i + 4), i); } return n; }
