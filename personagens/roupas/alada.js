// Conjuntos tirados do desenho do Eric: Floresta (o esboço à mão) e Alada (a versão refeita).
const ACO = '#5b6069', ACO2 = '#aeb4bb', COURO = '#5a3323', COURO2 = '#8a5a3c', PRETO = '#17161c', PRETO2 = '#34323e', OURO = '#d9a441', BOTA = '#3b2822', BOTA2 = '#6a4a3c', PI2 = Math.PI / 2;
const alca = (s, x, c, c2) => [{ f: 'aro', a: [.082, .015, 5, 18], c, c2, p: [s * x, .262, 0], r: [0, PI2, 0], s: [1.42, 1.12, 1.5] }, ...[1, -1].map(z => ({ f: 'esfera', a: [.011], c: OURO, p: [s * x, .235, z * .127] }))];
const placa = { f: 'torno', a: [[.116, .088], [.127, .092], [.146, .15], [.16, .205], [.154, .245], [.128, .268], [.11, .27]], c: ACO, c2: ACO2, s: [1.08, 1, .86] };
const cinto = [{ f: 'aro', a: [.137, .019, 6, 22], c: COURO, c2: COURO2, p: [0, .083, 0], r: [PI2, 0, 0], s: [1, .8, 1.5] }];
export default [
  { id: 'couraca', nome: 'Couraça com gola', lugar: 'tronco', cobre: ['torso', 'top', 'pescoco', 'short', 'barra'], partes: {
    pelvis: [{ f: 'torno', a: [[0, -.1], [.121, -.09], [.154, 0], [.128, .05], [.11, .08]], c: PRETO, c2: PRETO2, s: [1, 1, .8] }, { f: 'torno', a: [[.136, .03], [.122, .08], [.114, .15]], c: PRETO, s: [.72, 1, .82] }],
    chest: [{ f: 'torno', a: [[0, -.02], [.105, 0], [.114, .1]], c: '#f2c4a0', s: [1.08, 1, .8] }, { f: 'torno', a: [[.112, -.01], [.112, .05], [.124, .11]], c: PRETO, s: [.76, 1, .84] },
      { f: 'torno', a: [[.112, .085], [.122, .1], [.15, .215], [.128, .3], [.075, .362], [.05, .38]], c: PRETO, c2: PRETO2, s: [1.08, 1, .82] },
      { f: 'cilindro', a: [.05, .056, .085], c: PRETO, c2: PRETO2, p: [0, .4, 0] }, placa, { f: 'caixa', a: [.012, .14, .012], c: ACO, p: [0, .175, .128], r: [.17, 0, 0] }, ...alca(1, .098, ACO, ACO2), ...alca(-1, .098, ACO, ACO2)] } },
  { id: 'peito_esboco', nome: 'Peitoral de tiras', lugar: 'tronco', cobre: ['top'], partes: {
    chest: [{ ...placa, c: '#54585c', c2: '#8b9094' }, ...alca(1, .1, COURO, COURO2), ...alca(-1, .1, COURO, COURO2),
      ...[1, -1].flatMap(s => [.13, .185].map(y => ({ f: 'capsula', a: [.013, .085], c: COURO, c2: COURO2, p: [s * (.147 + (y - .13) * .4), y, -.005], r: [PI2, 0, 0] })))] } },
  { id: 'saia_fenda', nome: 'Saia longa com fenda', lugar: 'quadril', partes: { pelvis: [...cinto, { f: 'caixa', a: [.05, .046, .014], c: OURO, p: [.02, .083, .128] },
      { f: 'esfera', a: [.085], c: ACO, c2: ACO2, p: [-.152, .012, .01], s: [.26, 1.05, .85] }] },
    saiao: { comp: .74, raio: [.142, .112], abre: .13, fenda: .55, bico: .15, c: '#d9cfc0', c2: '#fffaf0' } },
  { id: 'saia_longa', nome: 'Saia longa inteira', lugar: 'quadril', partes: { pelvis: cinto }, saiao: { comp: .78, raio: [.142, .112], abre: .17, bico: 0, c: '#8f8487', c2: '#c9bdbd' } },
  { id: 'botas_salto', nome: 'Botas de salto', lugar: 'pes', cobre: ['pe'], partes: {
    'knee*': [{ f: 'torno', a: [[.046, -.4], [.044, -.34], [.052, -.24], [.057, -.235], [.05, -.225]], c: BOTA, c2: BOTA2 }],
    'foot*': [{ f: 'esfera', a: [.046], c: BOTA, c2: BOTA2, p: [0, -.004, -.002], s: [1, 1.1, 1.1] }, { f: 'capsula', a: [.038, .1], c: BOTA, c2: BOTA2, p: [0, -.026, .058], r: [PI2 + .42, 0, 0], s: [1, 1, .8] },
      { f: 'esfera', a: [.046], c: BOTA, c2: BOTA2, p: [0, -.045, .112], s: [.95, .62, 1.25] }, { f: 'caixa', a: [.082, .026, .125], c: '#241712', p: [0, -.075, .1] }, { f: 'cilindro', a: [.018, .008, .1], c: '#241712', p: [0, -.04, -.036] }] } },
];
