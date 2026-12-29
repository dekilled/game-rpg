// Guarda-roupa: escolhe as peças, mostra na hora e troca texturas e modelos com outras ferramentas.
import { T, G, toon } from './core.js';
import { leCabeca, talha, encaixe, corteDe, AJUSTE } from './cabeca.js';
import { leCorpo, soBraco, OSSOS, GRUPOS, AJUSTE_CORPO } from './corpo3d.js';
import { macio, LUGARES, molde, abreModelo, salvaModelo } from './roupeiro.js';
import { ROUPAS, CONJUNTOS, CORPOS } from '../personagens/roupas/indice.js';

const $ = id => document.getElementById(id), trazidas = [], texturas = {}; // trazidas: peças que vieram de arquivo
const tudo = () => [...ROUPAS, ...CORPOS.filter(c => !trazidas.some(p => p.id === c.id)), ...trazidas], doLugar = l => [...(l === 'rosto' || l === 'asas' ? [] : [null]), ...tudo().filter(p => p.lugar === l)];
let quem, lugar = 'tronco', avisoT;

// Arquivos trazidos ficam guardados só neste aparelho.
const banco = () => new Promise((ok, erro) => { const r = indexedDB.open('elfa', 1); r.onupgradeneeded = () => r.result.createObjectStore('mods'); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const guarda = async (k, v) => { const b = await banco(); await new Promise((ok, erro) => { const t = b.transaction('mods', 'readwrite'), s = t.objectStore('mods'); v === undefined ? s.delete(k) : s.put(v, k); t.oncomplete = ok; t.onerror = () => erro(t.error); }); b.close(); };
const guardados = async () => { const b = await banco(), l = await new Promise((ok, erro) => { const t = b.transaction('mods'), s = t.objectStore('mods'), k = s.getAllKeys(), l = []; k.onsuccess = () => k.result.filter(n => !n.startsWith('bruto:')).forEach(n => { const v = s.get(n); v.onsuccess = () => l.push([n, v.result]); }); t.oncomplete = () => ok(l); t.onerror = () => erro(t.error); }); b.close(); return l; }; // bruto: o arquivo original da cabeça, grande, só lido quando ela mexe no corte
const pegaBruto = async id => { const b = await banco(), v = await new Promise((ok, erro) => { const r = b.transaction('mods').objectStore('mods').get('bruto:' + id); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); }); b.close(); return v; };

// A peça escolhida em cada lugar. Quem não tem escolha salva usa a roupa da ficha.
const escolha = () => G.opt.roupa = { ...quem.ficha.roupa, ...G.opt.roupa };
export const pecas = () => Object.fromEntries(Object.keys(LUGARES).map(l => [l, doLugar(l).find(p => p?.id === escolha()[l]) || (l === 'rosto' || l === 'asas' || (l === 'cabelo' && escolha()[l]) ? doLugar(l).find(p => p) : null)]));
export function veste() { const p = pecas(); if (p.corpo?.arquivo) buscaCorpo(p.corpo); quem.roupeiro.veste(p, texturas); G.redesenha?.(); }
let buscando = null; // corpo do jogo que ainda não foi baixado: ela aparece com o corpo comum até ele chegar
function buscaCorpo(c) {
  if (buscando) return buscando; avisa('Buscando o corpo…');
  buscando = (async () => { try { const r = await fetch(new URL(`../personagens/modelos/${c.arquivo}`, import.meta.url)); if (!r.ok) throw 0; const o = await moldaCorpo({ id: c.id, nome: c.nome, dados: await r.arrayBuffer(), aj: { ...AJUSTE_CORPO } }), p = await montaCorpo(o); p.pronto = true; p.olhos = c.olhos; veste(); mostra(); avisa(`${c.nome}: ${p.tri} triângulos.`); } catch { avisa('Não consegui baixar esse corpo. Confira a internet e escolha de novo.', true); } finally { buscando = null; } })();
}

async function leTextura(blob, max = 1024) {
  const url = URL.createObjectURL(blob), im = new Image();
  try { im.src = url; await im.decode(); } catch { throw new Error('Não consegui abrir essa imagem. Use PNG, JPG ou WebP.'); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, im.width * k | 0); c.height = Math.max(1, im.height * k | 0); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); // acima disso só pesa
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 2; return t;
}
const trocaTextura = (id, t) => { texturas[id]?.dispose(); if (t) texturas[id] = t; else delete texturas[id]; };
async function traz({ id, nome, lugar, dados }) {
  const { malhas, tri } = await abreModelo(dados.slice(0), lugar, quem.ficha);
  return poeTrazida({ id, nome, lugar, modelo: malhas, tri, cobre: lugar === 'pes' ? ['pe'] : [] });
}
const poeTrazida = p => { const i = trazidas.findIndex(q => q.id === p.id); if (i >= 0) { solta(trazidas[i]); trazidas[i] = p; } else trazidas.push(p); return p; };
const fotoDe = async map => { if (!map) return null; const im = map.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0); return new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)); };
const guardaMalha = async (geo, p) => { const a = geo.attributes, m = { pos: a.position.array, nor: a.normal.array, uv: a.uv.array, cor: a.color?.array, tinta: '#' + (p.mat?.color || new T.Color('#fff')).getHexString(), foto: await fotoDe(p.map), onda: p.map ? [p.map.wrapS, p.map.wrapT] : null }; geo.dispose(); return m; };
const abreMalha = m => { const geo = new T.BufferGeometry(); [['position', m.pos, 3], ['normal', m.nor, 3], ['uv', m.uv, 2], ['color', m.cor, 3]].forEach(([n, a, k]) => a && geo.setAttribute(n, new T.BufferAttribute(a, k))); return geo; };
const abreTinta = async (m, max) => { let map = null; if (m.foto) { map = await leTextura(m.foto, max); map.flipY = false; [map.wrapS, map.wrapT] = m.onda; } const mat = toon({ vertexColors: !!m.cor, map, color: m.tinta, side: T.DoubleSide }); mat.gradientMap = macio; return mat; };
// Cabeça pronta: do arquivo saem malhas leves, e são elas que ficam guardadas para abrir rápido depois.
async function esculpe({ id, nome, dados, aj }) {
  const f = await leCabeca(dados.slice(0)), { geos, tri } = talha(f, aj), malhas = []; aj.corte = corteDe(f, aj);
  for (const { geo, p } of geos) {
    const idx = Uint32Array.from(geo.index.array); malhas.push({ ...await guardaMalha(geo, p), idx }); p.map?.dispose();
  }
  return { id, nome, lugar: 'rosto', cabeca: { malhas, tri, aj, corpo: f.corpo } };
}
async function montaCabeca(o) {
  const { malhas, tri, aj } = o.cabeca, modelo = [];
  for (const m of malhas) {
    const geo = abreMalha(m); geo.setIndex(new T.BufferAttribute(m.idx, 1)); modelo.push({ junta: 'head', geo, mat: await abreTinta(m) });
  }
  return poeTrazida({ id: o.id, nome: o.nome, lugar: 'rosto', modelo, tri, cobre: [], encaixe: encaixe(aj), o });
}
// Corpo inteiro: mesma ideia, mas a malha dobra junto com as juntas do jogo.
async function moldaCorpo({ id, nome, dados, aj }) {
  const f = await leCorpo(dados.slice(0), quem.ficha, aj), malhas = []; for (const m of f.malhas) malhas.push({ ...await guardaMalha(m.geo, m.p), si: m.si, sw: m.sw, idx: m.idx }); for (const m of f.malhas) m.p.map?.dispose();
  return { id, nome, lugar: 'corpo', corpo: { malhas, inv: f.inv, medidas: f.medidas, tri: f.tri, asas: f.asas, esqueleto: f.esqueleto, aj } };
}
async function montaCorpo(o) {
  const { malhas, inv, tri, asas, aj, medidas } = o.corpo, modelo = [];
  for (const m of malhas) {
    const mat = await abreTinta(m, 2048), base = abreMalha(m), duro = new T.BufferAttribute(soBraco(m.si, m.sw), 4); base.setAttribute('skinIndex', new T.BufferAttribute(m.si, 4)); base.setAttribute('skinWeight', new T.BufferAttribute(m.sw, 4));
    GRUPOS.forEach((grupo, i) => { if (!m.idx[i].length) return; const faz = () => { const g = new T.BufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(new T.BufferAttribute(m.idx[i], 1)); return g; }, geo = faz(); let dura = geo; if (grupo === 'bracos') { dura = faz(); dura.setAttribute('skinWeight', duro); } modelo.push({ geo, dura, mat, grupo, tinta: m.tinta }); });
  }
  return poeTrazida({ id: o.id, nome: o.nome, lugar: 'corpo', modelo, tri, asas, cobre: [], ossos: OSSOS, inv: inv.map(a => new T.Matrix4().fromArray(a)), cabeca: aj.cabeca, medidas, o });
}
const solta = p => p.modelo.forEach(({ geo, dura, mat }) => { geo.dispose(); dura?.dispose(); mat.map?.dispose(); mat.dispose(); });

function avisa(txt, ruim) { const e = $('rAviso'); e.textContent = txt; e.classList.toggle('mal', !!ruim); clearTimeout(avisoT); avisoT = setTimeout(() => e.textContent = '', 7000); }
const tenta = f => async (...a) => { try { await f(...a); } catch (e) { if (e?.name !== 'AbortError') avisa(e?.message || 'Não deu certo. Tente de novo.', true); } };
let baixa = null; // como entregar um arquivo: pela página, quando ela oferece, ou por um link comum
async function preparaBaixar() {
  if (window.claude) { const d = await window.claude.use?.('downloads').catch(() => null); baixa = d && ((nome, dados) => d.save({ filename: nome, data: dados })); }
  else baixa = (nome, dados) => { const a = document.createElement('a'); a.href = URL.createObjectURL(dados instanceof Blob ? dados : new Blob([dados])); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  $('rMolde').hidden = $('rSalva3d').hidden = !baixa;
}

// Um corpo de fora já vem vestido: a roupa do jogo sai e fica guardada para quando o corpo do jogo voltar.
const ROUPA = ['tronco', 'quadril', 'bracos', 'pes', 'costas', 'cabeca'], GUARDA = [...ROUPA, 'asas'];
function trocaCorpo(id) {
  const s = escolha(), antes = s.corpo; if (id && !antes) { G.opt.roupaAntes = Object.fromEntries(GUARDA.map(l => [l, s[l]])); for (const l of ROUPA) s[l] = ''; }
  if (id) Object.assign(s, CORPOS.find(c => c.id === id)?.veste);
  if (!id && antes) Object.assign(s, G.opt.roupaAntes || Object.fromEntries(GUARDA.map(l => [l, quem.ficha.roupa[l]])));
}
function troca(l, id) { if (l === 'corpo') trocaCorpo(id); escolha()[l] = id; G.guardaOpt?.(); veste(); mostra(); }
// Peitoral e enfeite de cabeça foram feitos nas medidas do corpo do jogo; num corpo de fora eles atravessam, então o conjunto entra sem eles.
const conjunto = c => { const o = { ...CONJUNTOS[c] }; if (escolha().corpo) o.tronco = o.cabeca = ''; return o; };
function mostra() {
  const s = escolha(), usa = pecas(), alvo = usa[lugar]; G.olhaRosto = ['rosto', 'cabelo', 'cabeca'].includes(lugar); // a câmera chega perto
  for (const b of $('rConj').children) { const c = conjunto(b.dataset.c); b.setAttribute('aria-pressed', Object.keys(c).every(l => (s[l] || '') === c[l])); }
  for (const l in LUGARES) { const e = $('r_' + l); e.querySelector('b').textContent = ((l === 'rosto' || l === 'cabelo') && usa.corpo?.cabeca ? 'Do corpo' : usa[l]?.nome) || (l === 'corpo' ? 'Do jogo' : 'Nada'); e.classList.toggle('sel', l === lugar); }
  $('rPeca').textContent = alvo ? `${LUGARES[lugar]}: ${alvo.nome}` : `${LUGARES[lugar]}: nada vestido`;
  const cor = alvo && !alvo.modelo && !alvo.asas && !alvo.arquivo; $('rMolde').disabled = $('rTex').disabled = !cor; $('rSemTex').hidden = !(cor && texturas[alvo.id]); $('rApaga').hidden = !alvo?.modelo || alvo.pronto; $('rAjuste').hidden = !alvo?.encaixe; $('rAjusteCorpo').hidden = !alvo?.ossos || alvo.pronto; if (alvo?.ossos) $('rCabeca').textContent = alvo.cabeca ? 'Usar a cabeça do jogo' : 'Usar a cabeça do arquivo';
}

const explica = e => e?.claro || /^(Nenhuma|Peça)/.test(e?.message) ? e : /DRACO|meshopt|KTX2/i.test(e?.message) ? new Error('Esse arquivo está comprimido. Exporte de novo em .glb sem compressão.') : new Error('Não consegui abrir esse modelo. Exporte como .glb, sem compressão.');
async function trazCabeca(f) {
  avisa('Preparando a cabeça…'); await new Promise(r => setTimeout(r, 30)); const dados = await f.arrayBuffer(); let o, p;
  try { o = await esculpe({ id: 'meu_' + Date.now().toString(36), nome: f.name.replace(/\.glb$/i, '').slice(0, 24), dados, aj: { ...AJUSTE } }); p = await montaCabeca(o); } catch (e) { throw explica(e); }
  escolha().cabelo = ''; troca('rosto', p.id); avisa(`${o.cabeca.corpo ? 'Veio um corpo inteiro, usei só a cabeça. ' : ''}Cabeça no lugar, com ${p.tri} triângulos. Ajuste nos botões; o cabelo do jogo saiu para não sobrar.`);
  try { await guarda('bruto:' + p.id, dados); await guarda('modelo:' + p.id, o); } catch { throw new Error('A cabeça está no lugar, mas não coube na memória do aparelho e some ao fechar o jogo.'); }
}

async function trazCorpo(f) {
  avisa('Preparando o corpo…'); await new Promise(r => setTimeout(r, 30)); const dados = await f.arrayBuffer(); let o, p;
  try { o = await moldaCorpo({ id: 'meu_' + Date.now().toString(36), nome: f.name.replace(/\.glb$/i, '').slice(0, 24), dados, aj: { ...AJUSTE_CORPO } }); p = await montaCorpo(o); } catch (e) { throw explica(e); }
  troca('corpo', p.id); avisa(`Corpo no lugar, com ${p.tri} triângulos. ${o.corpo.esqueleto ? 'Usei o esqueleto do arquivo.' : 'Achei as juntas pela forma.'}${p.asas ? ' As asas do arquivo batem no lugar das do jogo.' : ''}`);
  try { await guarda('bruto:' + p.id, dados); await guarda('modelo:' + p.id, o); } catch { throw new Error('O corpo está no lugar, mas não coube na memória do aparelho e some ao fechar o jogo.'); }
}

export async function montaGuardaRoupa(h) {
  quem = h; if (!G.opt.aikoNova) { G.opt.aikoNova = 1; if (!escolha().corpo) { trocaCorpo('aiko'); escolha().corpo = 'aiko'; } G.guardaOpt?.(); } // quem já jogava recebe a Aiko nova uma vez; depois vale a escolha
  const pega = (acc, f) => { const i = document.createElement('input'); i.type = 'file'; i.accept = acc; i.onchange = () => i.files[0] && f(i.files[0]); i.click(); };
  $('rConj').innerHTML = Object.keys(CONJUNTOS).map(c => `<button data-c="${c}">${c}</button>`).join('');
  $('rConj').onclick = e => { const n = e.target.dataset?.c; if (n) { const c = conjunto(n); G.opt.roupa = { ...escolha(), ...c }; G.guardaOpt?.(); veste(); mostra(); } };
  $('rLugares').innerHTML = Object.entries(LUGARES).map(([l, n]) => `<div class="linha peca" id="r_${l}" data-l="${l}"><button data-n="-1" aria-label="${n}: anterior">‹</button><span><small>${n}</small><b></b></span><button data-n="1" aria-label="${n}: próxima">›</button></div>`).join('');
  $('rLugares').onclick = e => { const r = e.target.closest('.peca'); if (!r) return; lugar = r.dataset.l; const n = +e.target.dataset.n; if (!n) return mostra(); const l = doLugar(lugar), i = Math.max(0, l.findIndex(p => (p?.id || '') === escolha()[lugar])); troca(lugar, l[(i + n + l.length) % l.length]?.id || ''); };
  $('rMolde').onclick = tenta(async () => { const p = pecas()[lugar]; await baixa(`textura-${p.id}.png`, await molde(p)); avisa(`Pinte cada quadro do molde e traga de volta em "Usar minha textura".`); });
  $('rTex').onclick = () => pega('image/png,image/jpeg,image/webp', tenta(async f => { const p = pecas()[lugar], t = await leTextura(f); trocaTextura(p.id, t); veste(); mostra(); avisa('Textura aplicada.'); await guarda('tex:' + p.id, f); }));
  $('rSemTex').onclick = tenta(async () => { const p = pecas()[lugar]; trocaTextura(p.id); veste(); mostra(); await guarda('tex:' + p.id); });
  $('rSalva3d').onclick = tenta(async () => { avisa('Preparando o modelo…'); await baixa(`${quem.ficha.nome.toLowerCase()}-e-roupas.glb`, await salvaModelo(quem.ficha, pecas())); avisa('Modelo pronto. Cada peça tem o nome da junta a que pertence.'); });
  $('rTraz3d').onclick = () => pega('.glb,model/gltf-binary', tenta(async f => {
    const rosto = lugar === 'rosto', corpo = lugar === 'corpo', teto = corpo ? 60 : rosto ? 40 : 12; if (f.size > teto * 1e6) throw new Error(`Arquivo grande demais. O limite é ${teto} MB.`); if (rosto) return trazCabeca(f); if (corpo) return trazCorpo(f);
    const o = { id: 'meu_' + Date.now().toString(36), nome: f.name.replace(/\.glb$/i, '').slice(0, 24), lugar, dados: await f.arrayBuffer() };
    let p; try { p = await traz(o); } catch (e) { throw explica(e); }
    troca(lugar, p.id); avisa(`Peça vestida em ${LUGARES[lugar]}: ${p.tri} triângulos.`); await guarda('modelo:' + o.id, o);
  }));
  $('rApaga').onclick = tenta(async () => { const p = pecas()[lugar]; trazidas.splice(trazidas.indexOf(p), 1); if (p.encaixe && !escolha().cabelo) escolha().cabelo = quem.ficha.roupa.cabelo; troca(lugar, p.encaixe ? quem.ficha.roupa.rosto : ''); solta(p); await guarda('modelo:' + p.id); await guarda('bruto:' + p.id); avisa('Peça apagada deste aparelho.'); });
  $('r_rosto').after($('rAjuste')); $('r_corpo').after($('rAjusteCorpo'));
  $('rAjusteCorpo').onclick = e => { const { k, d } = e.target.dataset; if (k) fila = fila.then(() => ajustaCorpo(k, +d)); };
  const ajustaCorpo = tenta(async (k, d) => {
    const p = pecas().corpo; if (!p?.ossos) return; let o = p.o; const aj = o.corpo.aj;
    if (k === 'cabeca') p.cabeca = aj.cabeca = !aj.cabeca;
    else { avisa('Ajustando o corpo…'); await new Promise(r => setTimeout(r, 30)); const dados = await pegaBruto(p.id); if (!dados) throw new Error('O arquivo original não está mais guardado. Traga o corpo de novo.'); o = await moldaCorpo({ ...o, dados, aj: { ...aj, [k]: k === 'giro' ? (aj.giro + d) % 4 : +(aj[k] + d).toFixed(3) } }); await montaCorpo(o); avisa('Corpo ajustado.'); }
    veste(); mostra(); await guarda('modelo:' + o.id, o);
  }); let fila = Promise.resolve(); $('rAjuste').onclick = e => { const { k, d } = e.target.dataset; if (k) fila = fila.then(() => ajusta(k, +d)); };
  const ajusta = tenta(async (k, d) => {
    const p = pecas().rosto; if (!p?.encaixe) return; let o = p.o; const aj = o.cabeca.aj;
    if (k !== 'corte') { aj[k] = +(aj[k] + d).toFixed(3); if (k === 'tam') aj.tam = Math.min(1.6, Math.max(.5, aj.tam)); p.encaixe.copy(encaixe(aj)); veste(); }
    else { avisa('Ajustando o corte…'); await new Promise(r => setTimeout(r, 30)); const dados = await pegaBruto(p.id); if (!dados) throw new Error('O arquivo original não está mais guardado. Traga a cabeça de novo.'); o = await esculpe({ ...o, dados, aj: { ...aj, corte: Math.max(0, aj.corte + d) } }); await montaCabeca(o); veste(); mostra(); avisa('Corte ajustado.'); }
    await guarda('modelo:' + o.id, o);
  });
  veste(); mostra(); preparaBaixar(); await buscando;
  try { // o que já foi trazido antes; um arquivo ruim não impede os outros
    let algo = false; for (const [k, v] of await guardados()) try { if (k.startsWith('tex:')) trocaTextura(k.slice(4), await leTextura(v)); else if (v.cabeca) await montaCabeca(v); else if (v.corpo) await montaCorpo(v); else await traz(v); algo = true; } catch { /* arquivo que não abre mais */ }
    if (algo) { veste(); mostra(); }
  } catch { /* sem armazenamento */ }
}
