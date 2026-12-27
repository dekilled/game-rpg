// Conjunto Viajante: a roupa com que ela começa.
const VERDE = '#0f6b56', VERDE2 = '#35a67c', OURO = '#f2bf4b', COURO = '#6b3f35', COURO2 = '#94604a', PI2 = Math.PI / 2;
export default [
  { id: 'tunica', nome: 'Túnica', lugar: 'tronco', cobre: ['torso', 'top', 'short', 'barriga'], partes: {
    pelvis: [{ f: 'torno', a: [[0, -.1], [.12, -.09], [.155, 0], [.12, .13], [0, .14]], c: VERDE, c2: VERDE2, s: [1, 1, .8] }],
    chest: [{ f: 'torno', a: [[0, -.02], [.108, 0], [.118, .1], [.152, .22], [.148, .3], [.075, .36], [0, .37]], c: VERDE, c2: VERDE2, s: [1.08, 1, .8] },
      { f: 'aro', a: [.085, .015, 6, 18], c: OURO, p: [0, .347, 0], r: [PI2, 0, 0] },
      { f: 'esfera', a: [.078], c: OURO, c2: '#ffe39a', p: [.185, .3, 0], s: [1, .75, 1] }, { f: 'esfera', a: [.078], c: OURO, c2: '#ffe39a', p: [-.185, .3, 0], s: [1, .75, 1] }] } },
  { id: 'saia_folhas', nome: 'Saia de folhas', lugar: 'quadril', partes: {
    pelvis: [{ f: 'aro', a: [.128, .02, 6, 20], c: OURO, p: [0, .09, 0], r: [PI2, 0, 0], s: [1, .8, 1.3] }, { f: 'octaedro', a: [.038], c: '#7dffe0', p: [0, .09, .115] }] },
    saia: { n: 9, comp: .38, larg: .125, raio: [.13, .105], c: OURO, c2: [VERDE2, VERDE] } },
  { id: 'bracadeiras', nome: 'Braçadeiras', lugar: 'bracos', partes: { 'elbow*': [{ f: 'cilindro', a: [.052, .042, .16], c: COURO, c2: COURO2, p: [0, -.13, 0] }, { f: 'cilindro', a: [.055, .055, .02], c: OURO, p: [0, -.05, 0] }] } },
  { id: 'botas', nome: 'Botas de couro', lugar: 'pes', cobre: ['canela', 'pe'], partes: {
    'knee*': [{ f: 'torno', a: [[0, -.41], [.04, -.4], [.045, -.3], [.066, -.14], [.062, .02], [.072, .05], [0, .06]], c: COURO, c2: COURO2 }, { f: 'cilindro', a: [.074, .072, .025], c: OURO, p: [0, .04, 0] }],
    'foot*': [{ f: 'capsula', a: [.046, .13], c: COURO, p: [0, -.04, .055], r: [PI2, 0, 0], s: [1, 1, .8] }] } },
  { id: 'tiara', nome: 'Tiara', lugar: 'cabeca', partes: { head: [{ f: 'aro', a: [.142, .009, 5, 24], c: OURO, p: [0, .185, -.01], r: [1.42, 0, 0] }] } },
  { id: 'capa', nome: 'Capa', lugar: 'costas', partes: { chest: [{ f: 'aro', a: [.1, .02, 6, 18], c: '#a03527', p: [0, .335, -.01], r: [PI2, 0, 0] }, { f: 'octaedro', a: [.026], c: OURO, p: [0, .325, .1] }] },
    capa: { p: [0, .32, -.115], elos: 6, elo: .15, larg: [.2, .42], c: '#7d2419', c2: '#c9503a' } },
];
