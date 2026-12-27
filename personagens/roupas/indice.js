// Todas as roupas do jogo. Para acrescentar um conjunto: crie um arquivo como os outros e inclua aqui.
import viajante from './viajante.js';
import guerreira from './guerreira.js';
import rio from './rio.js';
export const ROUPAS = [...viajante, ...guerreira, ...rio];
export const CONJUNTOS = {
  Viajante: { tronco: 'tunica', quadril: 'saia_folhas', bracos: 'bracadeiras', pes: 'botas', costas: '', cabeca: 'tiara' },
  Guerreira: { tronco: 'peitoral', quadril: 'saiote', bracos: 'manoplas', pes: 'grevas', costas: 'capa', cabeca: 'elmo' },
  Rio: { tronco: 'banho_top', quadril: 'banho_saia', bracos: 'cipos', pes: '', costas: '', cabeca: 'coroa_flores' },
};
