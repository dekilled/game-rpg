// Cabelos e asas. Cabelo: partes fixas na cabeça e, se quiser, fios que balançam com o vento.
const RUIVO = '#b8431f', RUIVO2 = '#f08a3c', PRATA = '#c3c8d4', PRATA2 = '#fbfbfd', AZUL = '#86bff0', AZUL2 = '#2c69b4';
// Mechas: fitas grossas que seguem uma linha de pontos. Medidas em pixels do rosto (olhos em y = 400), como em rostos.js.
const px = (x, y, z) => [x * .0005, .124 - (y - 400) * .0005, z];
const mecha = (pts, larg, esp, c = PRATA, c2 = PRATA2) => ({ f: 'mecha', a: [pts, larg, esp], c, c2 });
// Volume do cabelo em cada altura, e o ponto dele em volta da cabeça (0 é a frente).
const volume = [[30, 60], [60, 150], [100, 208], [160, 246], [230, 265], [320, 275], [420, 276], [510, 268], [600, 246], [700, 210], [760, 200]];
const raio = y => { let i = 0; while (i < volume.length - 2 && y > volume[i + 1][0]) i++; const [a, r] = volume[i], [b, q] = volume[i + 1]; return r + (q - r) * (y - a) / (b - a); };
const casca = (a, y, k = 1) => px(Math.sin(a) * raio(y) * k, y, (Math.cos(a) * raio(y) * k * (Math.cos(a) > 0 ? .8 : .92) - 24) * .0005);
const TONS = [['#98a0b2', '#e2e5ec'], ['#bcc2cf', '#fbfbfd'], ['#a9b0c0', '#f0f2f6']];
const curto = Array.from({ length: 21 }, (_, i) => {
  const a = 1.12 + i / 20 * 4.04, t = Math.abs(i - 10) / 10, fim = 668 + (i * 7 % 5) * 14 - (1 - t) * 24, s = Math.sin(i * 2.4) * .06;
  return mecha([px(38 - (1 - t) * 34, 34 + t * 10, .03 - (1 - t) * .07), casca(a, 78), casca(a, 190), casca(a, 330), casca(a + s * .4, 470), casca(a + s, 590), casca(a + s * 2.4, fim, 1.07 + (i % 3) * .06)], .036 + (i % 2) * .006, .012, ...TONS[i % 3]);
});
const franja = [
  [[[44, 116, .076], [-34, 146, .096], [-128, 218, .097], [-186, 318, .076], [-216, 425, .048], [-228, 520, .034], [-252, 600, .042]], .027, .009, 1],
  [[[34, 76, .054], [-66, 102, .066], [-165, 180, .066], [-222, 300, .044], [-246, 420, .02], [-252, 540, .014], [-282, 634, .022]], .034, .011, 0],
  [[[48, 96, .066], [0, 122, .088], [-92, 176, .094], [-172, 264, .082], [-224, 372, .054], [-250, 470, .04], [-284, 540, .046]], .02, .008, 2],
  [[[60, 116, .076], [120, 156, .094], [180, 240, .088], [214, 345, .06], [226, 450, .038], [222, 555, .028], [214, 636, .032]], .026, .009, 1],
  [[[66, 78, .054], [146, 110, .062], [214, 195, .056], [246, 310, .034], [258, 430, .014], [258, 545, .01], [270, 640, .018]], .033, .011, 2],
  [[[30, 58, .02], [-90, 84, .02], [-190, 160, .016], [-244, 300, .006], [-262, 440, -.006], [-258, 560, -.008], [-276, 672, 0]], .036, .012, 1],
  [[[60, 58, .02], [130, 84, .02], [210, 160, .014], [252, 300, .004], [266, 440, -.008], [262, 560, -.01], [276, 668, -.002]], .036, .012, 0],
  [[[52, 128, .086], [-14, 164, .106], [-60, 236, .1125], [-88, 312, .1085], [-96, 362, .1]], .0034, .003, 0],
  [[[60, 130, .086], [122, 196, .1], [156, 280, .092], [170, 350, .078]], .0042, .003, 0],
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
