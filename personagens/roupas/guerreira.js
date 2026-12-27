// Conjunto Guerreira: placas de aço sobre malha azul.
const ACO = '#7f8ea6', ACO2 = '#dfe8f2', MALHA = '#27405f', MALHA2 = '#3f6690', OURO = '#f2bf4b', PI2 = Math.PI / 2;
const ombro = s => [0, 1, 2].map(i => ({ f: 'esfera', a: [.088 - i * .008], c: ACO, c2: ACO2, p: [s * (.185 + i * .018), .315 - i * .038, 0], r: [0, 0, -s * .35], s: [1, .5, 1.05] }));
export default [
  { id: 'peitoral', nome: 'Peitoral de aço', lugar: 'tronco', cobre: ['torso', 'top', 'short', 'barriga'], partes: {
    pelvis: [{ f: 'torno', a: [[0, -.1], [.12, -.09], [.154, 0], [.122, .13], [0, .14]], c: MALHA, c2: MALHA2, s: [1, 1, .8] }],
    chest: [{ f: 'torno', a: [[0, -.02], [.112, 0], [.12, .08], [.12, .09]], c: MALHA, c2: MALHA2, s: [1.08, 1, .8] },
      { f: 'torno', a: [[.118, .07], [.13, .075], [.163, .21], [.158, .3], [.08, .365], [0, .37]], c: ACO, c2: ACO2, s: [1.08, 1, .84] },
      { f: 'aro', a: [.082, .017, 6, 18], c: OURO, p: [0, .355, 0], r: [PI2, 0, 0] }, { f: 'octaedro', a: [.04], c: '#7dffe0', p: [0, .24, .128], s: [.8, 1.3, .4] }, ...ombro(1), ...ombro(-1)] } },
  { id: 'saiote', nome: 'Saiote de placas', lugar: 'quadril', partes: { pelvis: [{ f: 'aro', a: [.13, .024, 6, 20], c: '#5a3a30', p: [0, .085, 0], r: [PI2, 0, 0], s: [1, .8, 1.3] }, { f: 'caixa', a: [.07, .055, .03], c: OURO, p: [0, .085, .118] }] },
    saia: { n: 8, comp: .27, larg: .15, raio: [.135, .11], c: ACO, c2: [ACO2, '#a9b8cc'], reta: true } },
  { id: 'manoplas', nome: 'Manoplas', lugar: 'bracos', partes: { 'elbow*': [{ f: 'esfera', a: [.054], c: ACO, c2: ACO2, p: [0, 0, 0] }, { f: 'cilindro', a: [.058, .044, .18], c: ACO, c2: ACO2, p: [0, -.14, 0] }, { f: 'aro', a: [.05, .009, 5, 14], c: OURO, p: [0, -.225, 0], r: [PI2, 0, 0] }] } },
  { id: 'grevas', nome: 'Grevas', lugar: 'pes', cobre: ['canela', 'pe'], partes: {
    'knee*': [{ f: 'torno', a: [[0, -.41], [.044, -.4], [.05, -.3], [.07, -.14], [.064, .02], [0, .04]], c: ACO, c2: ACO2 }, { f: 'esfera', a: [.068], c: ACO, c2: ACO2, p: [0, .02, .024], s: [1, 1.1, .8] }],
    'foot*': [{ f: 'capsula', a: [.05, .14], c: ACO, c2: ACO2, p: [0, -.038, .06], r: [PI2, 0, 0], s: [1, 1, .8] }] } },
  { id: 'elmo', nome: 'Elmo alado', lugar: 'cabeca', partes: { head: [
    { f: 'torno', a: [[.16, .15], [.163, .17], [.15, .25], [.1, .315], [0, .335]], c: ACO, c2: ACO2, p: [0, 0, -.026] }, { f: 'aro', a: [.16, .012, 5, 24], c: OURO, p: [0, .165, -.026], r: [PI2, 0, 0] },
    ...[1, -1].flatMap(s => [0, 1, 2].map(i => ({ f: 'pena', a: [.2 - i * .035, .05], c: '#fffdf4', c2: OURO, p: [s * .16, .2 + i * .02, -.03 - i * .02], r: [.5 + i * .2, 0, Math.PI + s * .5] })))] } },
];
