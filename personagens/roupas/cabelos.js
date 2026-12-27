// Cabelos e asas. Cabelo: partes fixas na cabeça e, se quiser, fios que balançam com o vento.
const RUIVO = '#b8431f', RUIVO2 = '#f08a3c', PRATA = '#c3c8d4', PRATA2 = '#fbfbfd', CINZA = '#5f6475', AZUL = '#86bff0', AZUL2 = '#2c69b4';
const sobrancelhas = c => [1, -1].flatMap(s => [{ f: 'capsula', a: [.0056, .026], c, p: [s * .043, .1475, .1285], r: [0, s * .3, Math.PI / 2 + s * .2], liso: true }, { f: 'capsula', a: [.0042, .022], c, p: [s * .067, .1495, .119], r: [0, s * .6, Math.PI / 2 - s * .16], liso: true }]);
const iris = [1, -1].map(s => ({ f: 'esfera', a: [.0148], c: AZUL, c2: AZUL2, p: [s * .0505, .1125, .1275], r: [0, s * .3, 0], s: [1, 1.12, .3], liso: true }));
// Mecha em gota: a: volta da cabeça (0 é a frente), y: altura, d: distância do centro, abre: ponta para fora, cai: ponta para o lado.
const gota = [[0, -.13], [.016, -.095], [.034, -.04], [.04, .02], [.028, .07], [0, .1]];
const giro = (a, t, c) => { const { sin, cos } = Math, b = -t; return [Math.atan2(sin(b), cos(a) * cos(b)), Math.asin(sin(a) * cos(b)), Math.atan2(cos(a) * sin(c) - sin(a) * sin(b) * cos(c), cos(a) * cos(c) + sin(a) * sin(b) * sin(c))]; };
const gomo = (a, y, d, { k = 1, l = 1, abre = 0, cai = 0, c = PRATA, c2 = PRATA2 } = {}) => ({ f: 'torno', a: gota, c, c2, p: [Math.sin(a) * d, y, Math.cos(a) * d - .022], r: giro(a, abre, cai), s: [l, k, .5] });
const touca = (c, c2) => [{ f: 'esfera', a: [.15], c, c2, p: [0, .155, -.028], s: [1, 1, .98] },
  ...[1, -1].map(s => ({ f: 'esfera', a: [.07], c, c2, p: [s * .075, .215, .088], r: [0, 0, -s * .7], s: [1.1, .6, .6] }))];
const mecha = (c, c2, l, y, z = .062, r = .025) => [1, -1].map(s => ({ f: 'capsula', a: [r, l], c, c2, p: [s * .118, y, z], r: [.1, 0, s * .08] }));
export default [
  { id: 'curto', nome: 'Curto prateado', lugar: 'cabelo', cobre: ['iris'], partes: { head: [...sobrancelhas(CINZA), ...iris, { f: 'esfera', a: [.15], c: PRATA, c2: PRATA2, p: [0, .155, -.028], s: [1, 1, .98] },
    ...Array.from({ length: 11 }, (_, i) => gomo(1.2 + i / 10 * 3.88, .105 - (i % 2) * .016, .124, { k: .8 + (i * 7 % 3) * .07, l: 1.15, abre: .1, c: i % 2 ? '#aeb5c4' : PRATA })), // nuca e lados
    ...Array.from({ length: 10 }, (_, i) => gomo(1.3 + i / 9 * 3.68, .03 - (i * 5 % 3) * .009, .128, { k: .42, l: .5, abre: .5, cai: (i % 2 - .5) * .7, c: '#aeb5c4' })), // pontas repicadas, viradas para fora
    // franja repartida do lado esquerdo, com a testa aparecendo
    gomo(-.12, .232, .134, { k: .78, l: .9, abre: .5, cai: -.95 }), gomo(-.5, .205, .14, { k: .95, abre: .3, cai: -.5, c: '#aeb5c4' }), gomo(-.88, .155, .14, { k: 1.05, abre: .1, cai: -.12 }), gomo(-1.12, .1, .136, { k: .95, l: .8, abre: .12 }),
    gomo(.62, .225, .137, { k: .72, l: .9, abre: .42, cai: .7 }), gomo(.88, .165, .14, { k: 1.05, abre: .12, cai: .14, c: '#aeb5c4' }), gomo(1.12, .1, .136, { k: .95, l: .8, abre: .12 }),
    gomo(-.24, .182, .141, { k: .62, l: .24, abre: .16, cai: -.5 }), gomo(.5, .178, .141, { k: .55, l: .22, abre: .16, cai: .35 })] } },
  { id: 'rabo', nome: 'Rabo de cavalo ruivo', lugar: 'cabelo', partes: { head: [...sobrancelhas(RUIVO), ...touca(RUIVO, RUIVO2), ...mecha(RUIVO, RUIVO2, .16, .08)] },
    fios: [{ p: [0, .22, -.15], elo: .125, raios: [.062, .075, .072, .06, .044, .024], c: RUIVO, c2: RUIVO2, laco: '#f2bf4b' }] },
  { id: 'longo', nome: 'Longo prateado', lugar: 'cabelo', cobre: ['iris'], partes: { head: [...sobrancelhas(CINZA), ...iris, ...touca(PRATA, PRATA2), ...mecha(PRATA, PRATA2, .24, .03, .05, .022)] },
    fios: [[0, -.135, 1.5], [.075, -.105, 1.1], [-.075, -.105, 1.1]].map(([x, z, larg]) => ({ p: [x, .16, z], elo: .115, raios: [.06, .062, .06, .056, .048, .034, .018].slice(0, x ? 6 : 7), larg, solto: true, c: '#dfe2ea', c2: PRATA2 })) },
  { id: 'asas_mata', nome: 'Asas da mata', lugar: 'asas', asas: { osso: '#fffdf4', clara: '#a9ead6', escura: '#1f9c8c', ponta: '#f2bf4b' } },
  { id: 'asas_brancas', nome: 'Asas brancas', lugar: 'asas', asas: { osso: '#fffaf0', clara: '#fff6e8', escura: '#d8cbb8', ponta: '#e8dcc9' } },
];
