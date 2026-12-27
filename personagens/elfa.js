// Corpo da elfa: medidas, juntas e corpo base. Só dados. O formato está em personagens/GUIA.md.
// As medidas são as do modelo (1,79 m). A altura escolhida no jogo vira escala.
const PELE = '#f2c4a0', MALHA = '#2f6f86', MALHA2 = '#5fa9b8';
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
    head: [], // a cabeça é uma peça à parte: roupas/rostos.js
    'arm*': [{ f: 'capsula', a: [.043, .2], c: PELE, p: [0, -.13, 0] }],
    'elbow*': [{ f: 'capsula', a: [.036, .17], c: PELE, p: [0, -.11, 0] }],
    'hand*': [{ f: 'esfera', a: [.042], c: PELE, p: [0, -.02, 0], s: [.8, 1.2, 1] }],
    'leg*': [{ n: 'coxa', f: 'capsula', a: [.068, .28], c: PELE, p: [0, -.19, 0] }, { n: 'barra', f: 'cilindro', a: [.079, .076, .1], c: MALHA, p: [0, -.075, 0] }],
    'knee*': [{ n: 'canela', f: 'torno', a: [[0, -.41], [.034, -.4], [.038, -.3], [.056, -.14], [.054, .02], [.06, .04], [0, .06]], c: PELE }],
    'foot*': [{ n: 'pe', f: 'capsula', a: [.038, .13], c: PELE, p: [0, -.045, .05], r: [Math.PI / 2, 0, 0], s: [1, 1, .75] }],
  },
  roupa: { tronco: 'tunica', quadril: 'saia_folhas', bracos: 'bracadeiras', pes: 'botas', costas: '', cabeca: 'tiara', rosto: 'rosto_aiko', cabelo: 'curto', asas: 'asas_mata' },
};
