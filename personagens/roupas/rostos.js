// Rostos. A cabeça é uma malha só, descrita por medidas tiradas de um desenho de frente em pixels:
// o eixo do rosto fica em x = 0, os olhos em y = 400 e o queixo em y = 718. Um pixel vale meio milímetro.
const PELE = '#f2c4a0';
// [y, meia largura, frente, centro, atrás]: um corte da cabeça em cada altura
const cortes = [[718, 32, 166, 118, 80], [712, 56, 178, 100, 40], [700, 80, 187, 80, 0], [680, 104, 190, 55, -30], [655, 127, 189, 30, -60], [630, 143, 191, 10, -85], [607, 155, 194, 0, -105], [560, 176, 198, -10, -140], [500, 188, 200, -15, -185], [450, 191, 198, -20, -215], [400, 189, 196, -25, -235],
  [350, 187, 201, -25, -245], [300, 185, 204, -28, -245], [230, 175, 197, -30, -235], [170, 153, 172, -32, -208], [120, 124, 130, -34, -170], [80, 88, 80, -36, -125], [55, 45, 25, -38, -80], [48, 4, -30, -38, -44]];
// Linha do meio do rosto, vista de lado: [y, até onde vai para a frente, quanto se espalha para os lados]
const perfil = [[330, 203, 60], [362, 203, 34], [396, 199, 17], [430, 209, 16], [470, 223, 18], [498, 233, 22], [513, 235, 23], [527, 228, 24], [544, 210, 28], [566, 204, 34], [588, 210, 42], [600, 210, 46], [609, 206, 48], [620, 209, 46], [634, 206, 42], [656, 194, 42], [684, 196, 44], [704, 188, 46]];
// [x, y, espalha em x, espalha em y, altura]: relevos suaves, repetidos dos dois lados quando x não é zero
const relevo = [[26, 522, 13, 14, 9], [98, 398, 42, 20, -8], [97, 401, 28, 15, 6], [108, 482, 58, 52, 11], [70, 352, 48, 16, 4]];
export default [
  { id: 'rosto_aiko', nome: 'Aiko', lugar: 'rosto', pintura: 'aiko-rosto.webp', partes: { head: [
    { f: 'cabeca', a: [cortes, relevo, perfil], c: PELE, pintura: true },
    ...[1, -1].map(s => ({ f: 'cone', a: [.024, .17, 10], c: PELE, c2: '#ffb79c', p: [s * .148, .128, -.022], r: [-.4, 0, -s * 1.02], s: [1, 1, .42] }))] } },
];
