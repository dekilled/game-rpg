// Cabelos e asas. Cabelo: partes fixas na cabeça e, se quiser, fios que balançam com o vento.
const RUIVO = '#b8431f', RUIVO2 = '#f08a3c', PRATA = '#c3c8d4', PRATA2 = '#fbfbfd', AZUL = '#86bff0', AZUL2 = '#2c69b4';
// Mechas: fitas grossas que seguem uma linha de pontos. Medidas em pixels do rosto (olhos em y = 400), como em rostos.js.
const px = (x, y, z) => [x * .0005, .124 - (y - 400) * .0005, z];
const mecha = (pts, larg, esp, c = PRATA, c2 = PRATA2) => ({ f: 'mecha', a: [pts, larg, esp], c, c2 });
// Volume do cabelo em cada altura, e o ponto dele em volta da cabeça (0 é a frente).
const volume = [[30, 60], [60, 150], [100, 210], [160, 250], [230, 268], [320, 279], [420, 283], [510, 277], [600, 256], [700, 226], [760, 216]];
const raio = y => { let i = 0; while (i < volume.length - 2 && y > volume[i + 1][0]) i++; const [a, r] = volume[i], [b, q] = volume[i + 1]; return r + (q - r) * (y - a) / (b - a); };
const casca = (a, y, k = 1) => px(Math.sin(a) * raio(y) * k, y, (Math.cos(a) * raio(y) * k * (Math.cos(a) > 0 ? .8 : .92) - 24) * .0005);
const TONS = [['#8d96aa', '#dadee7'], ['#bcc2cf', '#fbfbfd'], ['#a3abbd', '#eceef3']];
// Duas camadas: a de baixo fecha a cabeça, a de cima tem mechas soltas, de tamanhos diferentes e com a ponta virada para fora.
const acaso = i => (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1;
const curto = [
  ...Array.from({ length: 13 }, (_, i) => { const a = 1.3 + i / 12 * 3.68, t = Math.abs(i - 6) / 6, y = 612 + acaso(i) * 40; return mecha([px(38 - (1 - t) * 34, 40 + t * 8, .02 - (1 - t) * .06), casca(a, 90, .95), casca(a, 200, .95), casca(a, 340, .95), casca(a, 480, .95), casca(a, 580, .92), casca(a, y, .84)], .054, .01, '#8e96a8', '#d3d7e0'); }),
  ...Array.from({ length: 20 }, (_, i) => {
    const a = 1.2 + i / 19 * 3.88, t = Math.abs(i - 9.5) / 9.5, r = acaso(i + 3), s = (acaso(i + 40) - .5) * .22, fim = 590 + r * 125, k = 1 + acaso(i + 9) * .06;
    return mecha([px(38 - (1 - t) * 34, 30 + t * 12, .03 - (1 - t) * .07), casca(a, 80, k), casca(a + s * .1, 190, k), casca(a + s * .3, 330, k), casca(a + s * .6, 460, k), casca(a + s, fim - 60, k * 1.01), casca(a + s * 1.5, fim, k * (1.12 + r * .1))], .022 + acaso(i + 20) * .014, .011, ...TONS[i % 3]);
  }),
  // mechas curtas por cima, que quebram o volume e abrem para os lados
  ...Array.from({ length: 15 }, (_, i) => { const a = 1.3 + i / 14 * 3.68, s = (acaso(i + 70) - .5) * .5, y = 400 + acaso(i + 90) * 190, t = Math.abs(i - 7) / 7; return mecha([px(38 - (1 - t) * 34, 22 + t * 14, .03 - (1 - t) * .07), casca(a, 76, 1.05), casca(a + s * .2, 190, 1.05), casca(a + s * .5, y - 90, 1.06), casca(a + s, y, 1.17 + acaso(i + 50) * .08)], .013 + acaso(i + 30) * .01, .009, ...TONS[(i + 1) % 3]); }),
];
const franja = [
  [[[44, 116, .076], [-34, 146, .096], [-128, 214, .096], [-196, 308, .072], [-236, 405, .04], [-256, 490, .022], [-296, 560, .024]], .024, .009, 1],
  [[[34, 76, .054], [-66, 102, .066], [-168, 180, .064], [-234, 300, .04], [-264, 420, .012], [-272, 530, 0], [-312, 632, .008]], .03, .011, 0],
  [[[48, 96, .066], [0, 122, .088], [-96, 176, .093], [-184, 262, .078], [-240, 362, .046], [-268, 440, .026], [-318, 500, .03]], .017, .008, 2],
  [[[60, 116, .076], [120, 156, .094], [184, 238, .086], [226, 340, .054], [250, 440, .024], [258, 530, .008], [292, 596, .012]], .023, .009, 1],
  [[[66, 78, .054], [146, 110, .062], [218, 195, .054], [256, 310, .028], [274, 430, .004], [276, 545, -.004], [316, 644, .002]], .029, .011, 2],
  [[[30, 58, .02], [-90, 84, .02], [-194, 160, .016], [-254, 300, .004], [-280, 440, -.012], [-280, 560, -.018], [-306, 690, -.012]], .032, .012, 1],
  [[[60, 58, .02], [130, 84, .02], [212, 160, .014], [260, 300, .002], [282, 440, -.014], [280, 560, -.02], [304, 676, -.014]], .032, .012, 0],
  [[[52, 128, .086], [-14, 164, .106], [-62, 236, .1125], [-94, 306, .109], [-108, 356, .102]], .0036, .003, 0],
  [[[50, 122, .084], [-30, 156, .104], [-100, 226, .106], [-146, 312, .093], [-164, 392, .08], [-160, 452, .076]], .0055, .004, 1],
  [[[60, 130, .086], [122, 196, .1], [158, 280, .092], [178, 360, .076], [186, 440, .064]], .005, .004, 0],
].map(([p, l, e, t]) => mecha(p.map(q => px(...q)), l, e, ...TONS[t]));
const touca = (c, c2) => [{ f: 'esfera', a: [.15], c, c2, p: [0, .155, -.028], s: [1, 1, .98] },
  ...[1, -1].map(s => ({ f: 'esfera', a: [.07], c, c2, p: [s * .075, .215, .088], r: [0, 0, -s * .7], s: [1.1, .6, .6] }))];
const lateral = (c, c2, l, y, z = .062, r = .025) => [1, -1].map(s => ({ f: 'capsula', a: [r, l], c, c2, p: [s * .118, y, z], r: [.1, 0, s * .08] }));
export default [
  { id: 'curto', nome: 'Curto prateado', lugar: 'cabelo', partes: { head: [{ f: 'esfera', a: [.15], c: '#8f96a8', c2: '#c9cdd8', p: [0, .148, -.034], s: [.86, .98, .78] }, ...curto, ...franja] } },
  { id: 'rabo', nome: 'Rabo de cavalo ruivo', lugar: 'cabelo', partes: { head: [...touca(RUIVO, RUIVO2), ...lateral(RUIVO, RUIVO2, .16, .08)] },
    fios: [{ p: [0, .22, -.15], elo: .125, raios: [.062, .075, .072, .06, .044, .024], c: RUIVO, c2: RUIVO2, laco: '#f2bf4b' }] },
  { id: 'longo', nome: 'Longo prateado', lugar: 'cabelo', partes: { head: [...touca(PRATA, PRATA2), ...lateral(PRATA, PRATA2, .24, .03, .05, .022)] },
    fios: [[0, -.135, 1.5], [.075, -.105, 1.1], [-.075, -.105, 1.1]].map(([x, z, larg]) => ({ p: [x, .16, z], elo: .115, raios: [.06, .062, .06, .056, .048, .034, .018].slice(0, x ? 6 : 7), larg, solto: true, c: '#dfe2ea', c2: PRATA2 })) },
  { id: 'asas_mata', nome: 'Asas da mata', lugar: 'asas', asas: { osso: '#fffdf4', clara: '#a9ead6', escura: '#1f9c8c', ponta: '#f2bf4b' } },
  { id: 'asas_brancas', nome: 'Asas brancas', lugar: 'asas', asas: { osso: '#fffaf0', clara: '#fff6e8', escura: '#d8cbb8', ponta: '#e8dcc9' } },
];
