// Corpo da elfa: medidas, juntas e corpo base. Só dados. O formato está em personagens/GUIA.md.
// As medidas são as do modelo (1,79 m). A altura escolhida no jogo vira escala.
const PELE = '#f2c4a0', MALHA = '#2f6f86', MALHA2 = '#5fa9b8';
const orelha = s => ({ f: 'cone', a: [.034, .24, 7], c: PELE, c2: '#ffb79c', p: [s * .2, .125, -.025], r: [-.35, 0, -s * 1.15], s: [1, 1, .5] });
// liso: detalhe pequeno, sem contorno preto em volta.
const olho = s => [{ f: 'esfera', a: [.024], c: '#fffaf2', p: [s * .051, .112, .1225], r: [0, s * .38, s * .1], s: [1.12, .74, .3], liso: true }, { n: 'iris', f: 'esfera', a: [.0148], c: '#12806c', c2: '#0a3d42', p: [s * .0505, .1125, .1275], r: [0, s * .3, 0], s: [1, 1.12, .3], liso: true },
  { f: 'esfera', a: [.0072], c: '#0a1020', p: [s * .0505, .1125, .1312], s: [1, 1.15, .3], liso: true }, { f: 'esfera', a: [.0036], c: '#ffffff', p: [s * .0505 + .005, .1185, .1335], liso: true },
  { f: 'capsula', a: [.0042, .04], c: '#241a22', p: [s * .053, .1285, .1255], r: [0, s * .42, Math.PI / 2 - s * .05], liso: true }];

export default {
  nome: 'Elfa', altura: 1.6,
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
      { f: 'esfera', a: [.135], c: PELE, p: [0, .12, .005], s: [.93, 1.08, .97] }, { f: 'esfera', a: [.075], c: PELE, p: [0, .035, .045], s: [.95, .8, .95] },
      orelha(1), orelha(-1), ...olho(1), ...olho(-1), { f: 'esfera', a: [.011], c: '#e9b48f', c2: PELE, p: [0, .077, .134], s: [.8, 1.1, .7], liso: true },
      { f: 'esfera', a: [.0165], c: '#c4605c', p: [0, .0415, .1215], s: [1.05, .3, .4], liso: true }, { f: 'esfera', a: [.014], c: '#dc807a', p: [0, .0345, .1205], s: [1, .42, .5], liso: true }],
    'arm*': [{ f: 'capsula', a: [.043, .2], c: PELE, p: [0, -.13, 0] }],
    'elbow*': [{ f: 'capsula', a: [.036, .17], c: PELE, p: [0, -.11, 0] }],
    'hand*': [{ f: 'esfera', a: [.042], c: PELE, p: [0, -.02, 0], s: [.8, 1.2, 1] }],
    'leg*': [{ n: 'coxa', f: 'capsula', a: [.068, .28], c: PELE, p: [0, -.19, 0] }, { n: 'barra', f: 'cilindro', a: [.079, .076, .1], c: MALHA, p: [0, -.075, 0] }],
    'knee*': [{ n: 'canela', f: 'torno', a: [[0, -.41], [.034, -.4], [.038, -.3], [.056, -.14], [.054, .02], [.06, .04], [0, .06]], c: PELE }],
    'foot*': [{ n: 'pe', f: 'capsula', a: [.038, .13], c: PELE, p: [0, -.045, .05], r: [Math.PI / 2, 0, 0], s: [1, 1, .75] }],
  },
  roupa: { tronco: 'tunica', quadril: 'saia_folhas', bracos: 'bracadeiras', pes: 'botas', costas: '', cabeca: 'tiara', cabelo: 'curto', asas: 'asas_mata' },
};
