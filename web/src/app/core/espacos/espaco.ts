export interface Espaco {
  readonly id: number;
  readonly tipo: 'PESSOAL' | 'TRABALHO';
  readonly nome: string;
  readonly cor: string;
  readonly arquivado: boolean;
}

export const PALETA_DE_TRABALHOS = [
  { cor: '#0f9b8e', nome: 'Verde-água' },
  { cor: '#2f80ed', nome: 'Azul' },
  { cor: '#e8590c', nome: 'Laranja' },
  { cor: '#d6336c', nome: 'Rosa' },
  { cor: '#4c6ef5', nome: 'Índigo' },
  { cor: '#b7791f', nome: 'Ouro' },
  { cor: '#0c8599', nome: 'Ciano' },
  { cor: '#5f6b7a', nome: 'Grafite' },
] as const;

export function primeiraCorLivre(usadas: readonly string[]): string {
  return (
    PALETA_DE_TRABALHOS.find((opcao) => !usadas.includes(opcao.cor))?.cor ??
    PALETA_DE_TRABALHOS[0].cor
  );
}
