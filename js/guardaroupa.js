// Guarda-roupa: escolhe as peças, mostra na hora e troca texturas e modelos com outras ferramentas.
import { T, G } from './core.js';
import { LUGARES, molde, abreModelo, salvaModelo } from './roupeiro.js';
import { ROUPAS, CONJUNTOS } from '../personagens/roupas/indice.js';

const $ = id => document.getElementById(id), trazidas = [], texturas = {}; // trazidas: peças que vieram de arquivo
const tudo = () => [...ROUPAS, ...trazidas], doLugar = l => [...(l === 'cabelo' || l === 'asas' ? [] : [null]), ...tudo().filter(p => p.lugar === l)];
let quem, lugar = 'tronco', avisoT;

// Arquivos trazidos ficam guardados só neste aparelho.
const banco = () => new Promise((ok, erro) => { const r = indexedDB.open('elfa', 1); r.onupgradeneeded = () => r.result.createObjectStore('mods'); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const guarda = async (k, v) => { const b = await banco(); await new Promise((ok, erro) => { const t = b.transaction('mods', 'readwrite'), s = t.objectStore('mods'); v === undefined ? s.delete(k) : s.put(v, k); t.oncomplete = ok; t.onerror = () => erro(t.error); }); b.close(); };
const guardados = async () => { const b = await banco(), l = await new Promise((ok, erro) => { const s = b.transaction('mods').objectStore('mods'), k = s.getAllKeys(), v = s.getAll(); v.onsuccess = () => ok(k.result.map((n, i) => [n, v.result[i]])); v.onerror = () => erro(v.error); }); b.close(); return l; };

// A peça escolhida em cada lugar. Quem não tem escolha salva usa a roupa da ficha.
const escolha = () => G.opt.roupa = { ...quem.ficha.roupa, ...G.opt.roupa };
export const pecas = () => Object.fromEntries(Object.keys(LUGARES).map(l => [l, doLugar(l).find(p => p?.id === escolha()[l]) || (l === 'cabelo' || l === 'asas' ? doLugar(l)[0] : null)]));
export function veste() { quem.roupeiro.veste(pecas(), texturas); G.redesenha?.(); }

async function leTextura(blob) {
  const url = URL.createObjectURL(blob), im = new Image();
  try { im.src = url; await im.decode(); } catch { throw new Error('Não consegui abrir essa imagem. Use PNG, JPG ou WebP.'); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, 1024 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, im.width * k | 0); c.height = Math.max(1, im.height * k | 0); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); // acima disso só pesa
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 2; return t;
}
const trocaTextura = (id, t) => { texturas[id]?.dispose(); if (t) texturas[id] = t; else delete texturas[id]; };
async function traz({ id, nome, lugar, dados }) {
  const { malhas, tri } = await abreModelo(dados.slice(0), lugar, quem.ficha), antiga = trazidas.findIndex(p => p.id === id);
  const p = { id, nome, lugar, modelo: malhas, tri, cobre: lugar === 'pes' ? ['pe'] : [] }; if (antiga >= 0) { solta(trazidas[antiga]); trazidas[antiga] = p; } else trazidas.push(p); return p;
}
const solta = p => p.modelo.forEach(({ geo, mat }) => { geo.dispose(); mat.map?.dispose(); mat.dispose(); });

function avisa(txt, ruim) { const e = $('rAviso'); e.textContent = txt; e.classList.toggle('mal', !!ruim); clearTimeout(avisoT); avisoT = setTimeout(() => e.textContent = '', 7000); }
const tenta = f => async (...a) => { try { await f(...a); } catch (e) { if (e?.name !== 'AbortError') avisa(e?.message || 'Não deu certo. Tente de novo.', true); } };
let baixa = null; // como entregar um arquivo: pela página, quando ela oferece, ou por um link comum
async function preparaBaixar() {
  if (window.claude) { const d = await window.claude.use?.('downloads').catch(() => null); baixa = d && ((nome, dados) => d.save({ filename: nome, data: dados })); }
  else baixa = (nome, dados) => { const a = document.createElement('a'); a.href = URL.createObjectURL(dados instanceof Blob ? dados : new Blob([dados])); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  $('rMolde').hidden = $('rSalva3d').hidden = !baixa;
}

function troca(l, id) { escolha()[l] = id; G.guardaOpt?.(); veste(); mostra(); }
function mostra() {
  const s = escolha(), usa = pecas(), alvo = usa[lugar];
  for (const b of $('rConj').children) { const c = CONJUNTOS[b.dataset.c]; b.setAttribute('aria-pressed', Object.keys(c).every(l => (s[l] || '') === c[l])); }
  for (const l in LUGARES) { const e = $('r_' + l); e.querySelector('b').textContent = usa[l]?.nome || 'Nada'; e.classList.toggle('sel', l === lugar); }
  $('rPeca').textContent = alvo ? `${LUGARES[lugar]}: ${alvo.nome}` : `${LUGARES[lugar]}: nada vestido`;
  const cor = alvo && !alvo.modelo && !alvo.asas; $('rMolde').disabled = $('rTex').disabled = !cor; $('rSemTex').hidden = !(cor && texturas[alvo.id]); $('rApaga').hidden = !alvo?.modelo;
}

export async function montaGuardaRoupa(h) {
  quem = h; const pega = (acc, f) => { const i = document.createElement('input'); i.type = 'file'; i.accept = acc; i.onchange = () => i.files[0] && f(i.files[0]); i.click(); };
  $('rConj').innerHTML = Object.keys(CONJUNTOS).map(c => `<button data-c="${c}">${c}</button>`).join('');
  $('rConj').onclick = e => { const c = CONJUNTOS[e.target.dataset?.c]; if (c) { G.opt.roupa = { ...escolha(), ...c }; G.guardaOpt?.(); veste(); mostra(); } };
  $('rLugares').innerHTML = Object.entries(LUGARES).map(([l, n]) => `<div class="linha peca" id="r_${l}" data-l="${l}"><button data-n="-1" aria-label="${n}: anterior">‹</button><span><small>${n}</small><b></b></span><button data-n="1" aria-label="${n}: próxima">›</button></div>`).join('');
  $('rLugares').onclick = e => { const r = e.target.closest('.peca'); if (!r) return; lugar = r.dataset.l; const n = +e.target.dataset.n; if (!n) return mostra(); const l = doLugar(lugar), i = Math.max(0, l.findIndex(p => (p?.id || '') === escolha()[lugar])); troca(lugar, l[(i + n + l.length) % l.length]?.id || ''); };
  $('rMolde').onclick = tenta(async () => { const p = pecas()[lugar]; await baixa(`textura-${p.id}.png`, await molde(p)); avisa(`Pinte cada quadro do molde e traga de volta em "Usar minha textura".`); });
  $('rTex').onclick = () => pega('image/png,image/jpeg,image/webp', tenta(async f => { const p = pecas()[lugar], t = await leTextura(f); trocaTextura(p.id, t); veste(); mostra(); avisa('Textura aplicada.'); await guarda('tex:' + p.id, f); }));
  $('rSemTex').onclick = tenta(async () => { const p = pecas()[lugar]; trocaTextura(p.id); veste(); mostra(); await guarda('tex:' + p.id); });
  $('rSalva3d').onclick = tenta(async () => { avisa('Preparando o modelo…'); await baixa(`${quem.ficha.nome.toLowerCase()}-e-roupas.glb`, await salvaModelo(quem.ficha, pecas())); avisa('Modelo pronto. Cada peça tem o nome da junta a que pertence.'); });
  $('rTraz3d').onclick = () => pega('.glb,model/gltf-binary', tenta(async f => {
    if (f.size > 12e6) throw new Error('Arquivo grande demais. O limite é 12 MB.'); const o = { id: 'meu_' + Date.now().toString(36), nome: f.name.replace(/\.glb$/i, '').slice(0, 24), lugar, dados: await f.arrayBuffer() };
    let p; try { p = await traz(o); } catch (e) { throw /^(Nenhuma|Peça)/.test(e.message) ? e : new Error('Não consegui abrir esse modelo. Exporte como .glb, sem compressão.'); }
    troca(lugar, p.id); avisa(`Peça vestida em ${LUGARES[lugar]}: ${p.tri} triângulos.`); await guarda('modelo:' + o.id, o);
  }));
  $('rApaga').onclick = tenta(async () => { const p = pecas()[lugar]; trazidas.splice(trazidas.indexOf(p), 1); troca(lugar, ''); solta(p); await guarda('modelo:' + p.id); avisa('Peça apagada deste aparelho.'); });
  veste(); mostra(); preparaBaixar();
  try { // o que já foi trazido antes; um arquivo ruim não impede os outros
    let algo = false; for (const [k, v] of await guardados()) try { if (k.startsWith('tex:')) trocaTextura(k.slice(4), await leTextura(v)); else await traz(v); algo = true; } catch { /* arquivo que não abre mais */ }
    if (algo) { veste(); mostra(); }
  } catch { /* sem armazenamento */ }
}
