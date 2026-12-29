// Todas as roupas do jogo. Para acrescentar um conjunto: crie um arquivo como os outros e inclua aqui.
import viajante from './viajante.js';
import guerreira from './guerreira.js';
import rio from './rio.js';
import alada from './alada.js';
import cabelos from './cabelos.js';
import rostos from './rostos.js';
export const ROUPAS = [...viajante, ...guerreira, ...rio, ...alada, ...cabelos, ...rostos];
// O cabelo não muda com o conjunto: é escolhido à parte. Sem asas na lista, ficam as que ela já usa.
// Corpos inteiros que vêm com o jogo. São baixados só quando escolhidos. veste: o que ela usa por cima ao entrar.
export const CORPOS = [{ id: 'aiko', nome: 'Aiko', lugar: 'corpo', arquivo: 'aiko.glb',
  // Olhos que acendem com a magia. lugar: centro de cada íris, a partir da junta da cabeça. Só o que é azul vivo na textura brilha.
  olhos: { cor: '#1a8cff', lugar: [[-.0312, .1284, .098], [.0328, .1281, .0978]] },
  veste: { quadril: 'saia_fenda', asas: 'asas_brancas' } }];
export const CONJUNTOS = {
  Viajante: { tronco: 'tunica', quadril: 'saia_folhas', bracos: 'bracadeiras', pes: 'botas', costas: '', cabeca: 'tiara', asas: 'asas_mata' },
  Alada: { tronco: 'couraca', quadril: 'saia_fenda', bracos: '', pes: 'botas_salto', costas: '', cabeca: '', asas: 'asas_brancas' },
  Floresta: { tronco: 'peito_esboco', quadril: 'saia_longa', bracos: '', pes: '', costas: '', cabeca: '', asas: 'asas_brancas' },
  Guerreira: { tronco: 'peitoral', quadril: 'saiote', bracos: 'manoplas', pes: 'grevas', costas: 'capa', cabeca: 'elmo' },
  Rio: { tronco: 'banho_top', quadril: 'banho_saia', bracos: 'cipos', pes: '', costas: '', cabeca: 'coroa_flores' },
};
