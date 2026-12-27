// Cabelos e asas. Cabelo: partes fixas na cabeça e, se quiser, fios que balançam com o vento.
const RUIVO = '#b8431f', RUIVO2 = '#f08a3c', PRATA = '#c3c8d4', PRATA2 = '#fbfbfd', CINZA = '#8b90a0', AZUL = '#3d7fd6', AZUL2 = '#123566';
const sobrancelhas = c => [1, -1].map(s => ({ f: 'capsula', a: [.0042, .034], c, p: [s * .054, .157, .121], r: [0, s * .4, Math.PI / 2 - s * .1], liso: true }));
const iris = [1, -1].map(s => ({ f: 'esfera', a: [.0148], c: AZUL, c2: AZUL2, p: [s * .0505, .1125, .1275], r: [0, s * .3, 0], s: [1, 1.12, .3], liso: true }));
// Mecha em gota: a: volta da cabeça (0 é a frente), y: altura, d: distância do centro.
const gota = [[0, -.13], [.016, -.095], [.034, -.04], [.04, .02], [.028, .07], [0, .1]];
const gomo = (a, y, d, { k = 1, l = 1, dx = 0, dz = 0, c = PRATA, c2 = PRATA2 } = {}) => ({ f: 'torno', a: gota, c, c2, p: [Math.sin(a) * d, y, Math.cos(a) * d - .022], r: [dx, a, dz], s: [l, k, .5] });
const touca = (c, c2) => [{ f: 'esfera', a: [.15], c, c2, p: [0, .155, -.028], s: [1, 1, .98] },
  ...[1, -1].map(s => ({ f: 'esfera', a: [.07], c, c2, p: [s * .075, .215, .088], r: [0, 0, -s * .7], s: [1.1, .6, .6] }))];
const mecha = (c, c2, l, y, z = .062, r = .025) => [1, -1].map(s => ({ f: 'capsula', a: [r, l], c, c2, p: [s * .118, y, z], r: [.1, 0, s * .08] }));
export default [
  { id: 'curto', nome: 'Curto prateado', lugar: 'cabelo', cobre: ['iris'], partes: { head: [...sobrancelhas(CINZA), ...iris, { f: 'esfera', a: [.15], c: PRATA, c2: PRATA2, p: [0, .155, -.028], s: [1, 1, .98] },
    ...Array.from({ length: 11 }, (_, i) => gomo(1.25 + i / 10 * 3.78, .1 - (i % 2) * .016, .126, { k: .82 + (i * 7 % 3) * .08, l: 1.15, c: i % 2 ? '#aeb5c4' : PRATA })), // nuca e lados, pontas desiguais
    gomo(1.02, .11, .134, { k: .95, dz: .06 }), gomo(-1.02, .11, .134, { k: .95, dz: -.06 }),
    gomo(.78, .19, .142, { k: .85, dx: -.3, dz: .3 }), gomo(.38, .222, .138, { k: .66, dx: -.5, dz: .42 }), gomo(-.02, .23, .136, { k: .6, dx: -.55, dz: .5, c: '#aeb5c4' }), gomo(-.36, .222, .138, { k: .68, dx: -.5, dz: -.3 }), gomo(-.76, .19, .142, { k: .88, dx: -.3, dz: -.32 })] } }, // franja jogada para o lado
  { id: 'rabo', nome: 'Rabo de cavalo ruivo', lugar: 'cabelo', partes: { head: [...sobrancelhas(RUIVO), ...touca(RUIVO, RUIVO2), ...mecha(RUIVO, RUIVO2, .16, .08)] },
    fios: [{ p: [0, .22, -.15], elo: .125, raios: [.062, .075, .072, .06, .044, .024], c: RUIVO, c2: RUIVO2, laco: '#f2bf4b' }] },
  { id: 'longo', nome: 'Longo prateado', lugar: 'cabelo', cobre: ['iris'], partes: { head: [...sobrancelhas(CINZA), ...iris, ...touca(PRATA, PRATA2), ...mecha(PRATA, PRATA2, .24, .03, .05, .022)] },
    fios: [[0, -.135, 1.5], [.075, -.105, 1.1], [-.075, -.105, 1.1]].map(([x, z, larg]) => ({ p: [x, .16, z], elo: .115, raios: [.06, .062, .06, .056, .048, .034, .018].slice(0, x ? 6 : 7), larg, solto: true, c: '#dfe2ea', c2: PRATA2 })) },
  { id: 'asas_mata', nome: 'Asas da mata', lugar: 'asas', asas: { osso: '#fffdf4', clara: '#a9ead6', escura: '#1f9c8c', ponta: '#f2bf4b' } },
  { id: 'asas_brancas', nome: 'Asas brancas', lugar: 'asas', asas: { osso: '#fffaf0', clara: '#fff6e8', escura: '#d8cbb8', ponta: '#e8dcc9' } },
];
