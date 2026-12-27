// Rostos. A cabeça é uma malha só, descrita por medidas tiradas de um desenho de frente em pixels:
// o eixo do rosto fica em x = 0, os olhos em y = 400 e o queixo em y = 718. Um pixel vale meio milímetro.
const PELE = '#f2c4a0', PI2 = Math.PI / 2;
// [y, meia largura, frente, centro, atrás]: um corte da cabeça em cada altura
const cortes = [[718, 30, 158, 118, 80], [712, 52, 168, 100, 40], [700, 74, 176, 80, 0], [680, 97, 180, 55, -30], [655, 119, 176, 30, -60], [630, 135, 178, 10, -85], [607, 147, 180, 0, -105], [560, 166, 184, -10, -140], [500, 181, 190, -15, -185], [450, 187, 191, -20, -215], [400, 187, 189, -25, -235],
  [350, 187, 200, -25, -245], [300, 185, 205, -28, -245], [230, 175, 198, -30, -235], [170, 153, 172, -32, -208], [120, 124, 130, -34, -170], [80, 88, 80, -36, -125], [55, 45, 25, -38, -80], [48, 4, -30, -38, -44]];
// [x, y, espalha em x, espalha em y, altura]: relevos do rosto, repetidos dos dois lados quando x não é zero
const relevo = [[0, 440, 13, 34, 13], [0, 485, 14, 26, 22], [0, 518, 16, 15, 34], [25, 529, 13, 12, 11], [94, 396, 40, 20, -13], [95, 401, 26, 15, 7], [128, 470, 42, 32, 8], [118, 592, 36, 36, -7], [70, 352, 48, 14, 5],
  [15, 594, 20, 8, 8], [0, 628, 34, 10, 10], [0, 609, 44, 4, -5], [0, 660, 34, 9, -4], [0, 692, 30, 15, 7], [0, 562, 6, 12, -3]];
export default [
  { id: 'rosto_aiko', nome: 'Aiko', lugar: 'rosto', pintura: 'aiko-rosto.webp', partes: { head: [
    { f: 'cabeca', a: [cortes, relevo], c: PELE, pintura: true },
    ...[1, -1].map(s => ({ f: 'cone', a: [.024, .17, 10], c: PELE, c2: '#ffb79c', p: [s * .148, .128, -.022], r: [-.4, 0, -s * 1.02], s: [1, 1, .42] }))] } },
];
