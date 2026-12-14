export type CorDoAviso = 'AMARELO' | 'ROSA' | 'AZUL' | 'VERDE';

export const CORES_DO_AVISO: readonly { readonly chave: CorDoAviso; readonly nome: string }[] = [
  { chave: 'AMARELO', nome: 'amarelo' },
  { chave: 'ROSA', nome: 'rosa' },
  { chave: 'AZUL', nome: 'azul' },
  { chave: 'VERDE', nome: 'verde' },
];

export interface Aviso {
  readonly id: number;
  readonly espacoId: number;
  readonly texto: string;
  readonly cor: CorDoAviso;
  readonly fixado: boolean;
  readonly validade: string | null;
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

export interface DadosDoAviso {
  readonly espacoId: number;
  readonly texto: string;
  readonly cor: CorDoAviso;
  readonly fixado: boolean;
  readonly validade: string | null;
}

export interface AvisoEncontrado {
  readonly id: number;
  readonly espacoId: number;
  readonly texto: string;
  readonly vencido: boolean;
}
