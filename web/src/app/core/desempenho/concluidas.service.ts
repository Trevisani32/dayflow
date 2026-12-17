import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import type { AtividadeConcluida } from './desempenho';

@Injectable({ providedIn: 'root' })
export class ConcluidasService {
  private readonly http = inject(HttpClient);
  private readonly selecao = inject(SelecaoDeEspaco);

  doPeriodo(ids: readonly number[], de: string, ate: string): Promise<readonly AtividadeConcluida[]> {
    return firstValueFrom(this.http.get<readonly AtividadeConcluida[]>('/api/atividades/concluidas', { params: this.selecao.paramsDoFiltro(ids).set('de', de).set('ate', ate) }));
  }
}
