// Corpo da elfa: medidas, juntas e corpo base. Só dados. O formato está em personagens/GUIA.md.
// As medidas são as do modelo (1,79 m). A altura escolhida no jogo vira escala.
const PELE = '#f2c4a0', MALHA = '#2f6f86', MALHA2 = '#5fa9b8';
const orelha = s => ({ f: 'cone', a: [.034, .24, 7], c: PELE, c2: '#ffb79c', p: [s * .2, .125, -.025], r: [-.35, 0, -s * 1.15], s: [1, 1, .5] });
// liso: detalhe pequeno, sem contorno preto em volta.
const olho = s => [{ f: 'esfera', a: [.024], c: '#fffaf2', p: [s * .05, .11, .1235], r: [0, s * .38, s * .14], s: [1.16, .68, .3], liso: true }, { n: 'iris', f: 'esfera', a: [.0148], c: '#12806c', c2: '#0a3d42', p: [s * .0495, .1108, .1285], r: [0, s * .3, 0], s: [1, 1.08, .3], liso: true },
  { f: 'esfera', a: [.0066], c: '#0a1020', p: [s * .0495, .1108, .1322], s: [1, 1.15, .3], liso: true }, { f: 'esfera', a: [.0034], c: '#ffffff', p: [s * .0495 + .005, .1165, .1343], liso: true },
  // cílios em dois traços, com a ponta de fora puxada para cima
  { f: 'capsula', a: [.0044, .03], c: '#241a22', p: [s * .046, .1262, .1285], r: [0, s * .34, Math.PI / 2 + s * .04], liso: true }, { f: 'capsula', a: [.0036, .022], c: '#241a22', p: [s * .069, .1235, .1195], r: [0, s * .62, Math.PI / 2 + s * .02], liso: true }];

export default {
  nome: 'Aiko', altura: 1.6,
  // junta: [de quem depende, x, y, z]. As que terminam em * existem dos dois lados (L e R), com x espelhado.
  juntas: {
    pelvis: ['', 0, .95, 0], chest: ['pelvis', 0, .13, 0], head: ['chest', 0, .42, 0],
    'arm*': ['chest', .185, .29, 0], 'elbow*': ['arm*', 0, -.27, 0], 'hand*': ['elbow*', 0, -.25, 0],
    'leg*': ['pelvis', .085, -.04, 0], 'knee*': ['leg*', 0, -.42, 0], 'foot*': ['knee*', 0, -.4, 0],
  },
  // Corpo base, já com top e short simples. n: nome da parte, que uma roupa pode dizer que cobre.
  corpo: {
    pelvis: [{ n: 'short', f: 'torno', a: [[0, -.1], [.12, -.09], [.152, 0], [.124, .07], [.112, .1]], c: MALHA, c2: MALHA2, s: [1, 1, .8] }, { n: 'barriga', f: 'torno', a: [[.118, .06], [.106, .13], [0, .14]], c: PELE, s: [1, 1, .8] }],
    chest: [
      { n: 'torso', f: 'torno', a: [[0, -.02], [.105, 0], [.114, .1], [.146, .22], [.143, .3], [.073, .36], [0, .37]], c: PELE, s: [1.08, 1, .8] },
      { n: 'top', f: 'torno', a: [[.112, .085], [.121, .09], [.152, .215], [.15, .29], [.12, .325], [.1, .33]], c: MALHA, c2: MALHA2, s: [1.08, 1, .8] },
      { n: 'pescoco', f: 'cilindro', a: [.044, .05, .1], c: PELE, p: [0, .39, 0] }],
    head: [
      { f: 'esfera', a: [.135], c: PELE, p: [0, .127, .005], s: [.88, 1.03, .97] }, { f: 'esfera', a: [.075], c: PELE, p: [0, .032, .047], s: [.82, .86, .94] },
      orelha(1), orelha(-1), ...olho(1), ...olho(-1), { f: 'capsula', a: [.0065, .034], c: '#f0bd96', c2: PELE, p: [0, .096, .1335], r: [-.12, 0, 0], liso: true }, { f: 'esfera', a: [.0105], c: '#e6ad88', c2: '#f7cfae', p: [0, .0755, .136], s: [.9, .8, .8], liso: true },
      { f: 'esfera', a: [.0175], c: '#c9675c', p: [0, .0425, .1225], s: [1, .34, .45], liso: true }, { f: 'esfera', a: [.0155], c: '#d8705f', c2: '#e88f7c', p: [0, .0335, .1215], s: [.95, .48, .55], liso: true }],
    'arm*': [{ f: 'capsula', a: [.043, .2], c: PELE, p: [0, -.13, 0] }],
    'elbow*': [{ f: 'capsula', a: [.036, .17], c: PELE, p: [0, -.11, 0] }],
    'hand*': [{ f: 'esfera', a: [.042], c: PELE, p: [0, -.02, 0], s: [.8, 1.2, 1] }],
    'leg*': [{ n: 'coxa', f: 'capsula', a: [.068, .28], c: PELE, p: [0, -.19, 0] }, { n: 'barra', f: 'cilindro', a: [.079, .076, .1], c: MALHA, p: [0, -.075, 0] }],
    'knee*': [{ n: 'canela', f: 'torno', a: [[0, -.41], [.034, -.4], [.038, -.3], [.056, -.14], [.054, .02], [.06, .04], [0, .06]], c: PELE }],
    'foot*': [{ n: 'pe', f: 'capsula', a: [.038, .13], c: PELE, p: [0, -.045, .05], r: [Math.PI / 2, 0, 0], s: [1, 1, .75] }],
  },
  roupa: { tronco: 'tunica', quadril: 'saia_folhas', bracos: 'bracadeiras', pes: 'botas', costas: '', cabeca: 'tiara', cabelo: 'curto', asas: 'asas_mata' },
};
