import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { NomeIcone } from '../../shared/icone/icones';

export type GrupoDaBusca = 'encontrados' | 'acoes' | 'telas';

export interface ItemDaBusca {
  readonly id: string;
  readonly grupo: GrupoDaBusca;
  readonly titulo: string;
  readonly detalhe?: string;
  readonly icone: NomeIcone;
  readonly cor?: string;
  readonly palavras?: readonly string[];
  readonly executar: () => void;
}

export interface ProvedorDaBusca {
  itens(termo: string): Observable<readonly ItemDaBusca[]>;
}

export const PROVEDORES_DA_BUSCA = new InjectionToken<readonly ProvedorDaBusca[]>(
  'PROVEDORES_DA_BUSCA',
);
