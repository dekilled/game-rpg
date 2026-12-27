// Conjunto Rio: roupa de banho feita de folhas.
const FOLHA = '#2f7d3f', FOLHA2 = '#8fce5a', FLOR = '#ff8fa8', CIPO = '#7a5a34', PI2 = Math.PI / 2;
export default [
  { id: 'banho_top', nome: 'Top de folhas', lugar: 'tronco', cobre: ['top'], partes: { chest: [
    { f: 'torno', a: [[.112, .08], [.123, .085], [.155, .21], [.152, .285], [.12, .322], [.1, .33]], c: FOLHA, c2: FOLHA2, s: [1.08, 1, .8] },
    ...Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.283; return { f: 'pena', a: [.1, .05], c: FOLHA2, c2: FOLHA, p: [Math.sin(a) * .135, .115, Math.cos(a) * .1], r: [-.12, a, 0] }; }),
    { f: 'octaedro', a: [.026], c: FLOR, p: [.09, .3, .095] }] } },
  { id: 'banho_saia', nome: 'Saia de banho', lugar: 'quadril', cobre: ['short'], partes: { pelvis: [
    { f: 'torno', a: [[0, -.1], [.121, -.09], [.154, 0], [.126, .07], [.112, .085]], c: FOLHA, c2: FOLHA2, s: [1, 1, .8] }, { f: 'aro', a: [.124, .012, 5, 20], c: CIPO, p: [0, .068, 0], r: [PI2, 0, 0], s: [1, .8, 1] }, { f: 'octaedro', a: [.03], c: FLOR, p: [.085, .07, .08] }] },
    saia: { n: 11, comp: .2, larg: .1, raio: [.135, .108], c: FOLHA, c2: [FOLHA2, '#5fae4a'] } },
  { id: 'cipos', nome: 'Pulseiras de cipó', lugar: 'bracos', partes: { 'elbow*': [-.17, -.19, -.21].map(y => ({ f: 'aro', a: [.038, .007, 5, 14], c: CIPO, p: [0, y, 0], r: [PI2, 0, 0] })) } },
  { id: 'sandalias', nome: 'Sandálias', lugar: 'pes', partes: { 'knee*': [-.33, -.27].map((y, i) => ({ f: 'aro', a: [.042 + i * .003, .007, 5, 14], c: CIPO, p: [0, y, 0], r: [PI2, 0, 0] })), 'foot*': [{ f: 'caixa', a: [.085, .018, .225], c: CIPO, p: [0, -.078, .05] }, { f: 'aro', a: [.036, .009, 5, 14], c: CIPO, p: [0, -.045, .075] }] } },
  { id: 'coroa_flores', nome: 'Coroa de flores', lugar: 'cabeca', partes: { head: [{ f: 'aro', a: [.146, .009, 5, 24], c: FOLHA, p: [0, .2, -.02], r: [1.42, 0, 0] }, ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283; return { f: 'octaedro', a: [.026], c: ['#ff8fa8', '#fff3c4', '#ffc24b'][i % 3], p: [Math.sin(a) * .146, .2 + Math.cos(a) * .02, Math.cos(a) * .146 - .02] }; })] } },
];
