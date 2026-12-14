export interface ItemDaLista {
  readonly id: number;
  readonly texto: string;
  readonly feito: boolean;
}

export interface Lista {
  readonly id: number;
  readonly espacoId: number;
  readonly nome: string;
  readonly itens: readonly ItemDaLista[];
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

export interface NovaLista {
  readonly espacoId: number;
  readonly nome: string;
  readonly itens: readonly string[];
}

export interface DadosDaLista {
  readonly espacoId: number;
  readonly nome: string;
}

export interface ListaEncontrada {
  readonly id: number;
  readonly espacoId: number;
  readonly nome: string;
}
