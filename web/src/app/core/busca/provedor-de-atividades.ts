import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, of, startWith, switchMap, timer } from 'rxjs';
import type { AtividadeEncontrada } from '../atividades/atividade';
import { EspacosService } from '../espacos/espacos.service';
import { ItemDaBusca, ProvedorDaBusca } from './busca';

@Injectable({ providedIn: 'root' })
export class ProvedorDeAtividades implements ProvedorDaBusca {
  private readonly http = inject(HttpClient);
  private readonly espacos = inject(EspacosService);
  private readonly router = inject(Router);

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    if (!termo) return of([]);
    return timer(200).pipe(
      switchMap(() =>
        this.http.get<readonly AtividadeEncontrada[]>('/api/atividades/busca', {
          params: { termo },
        }),
      ),
      map((atividades) =>
        atividades.map((atividade) => {
          const espaco = this.espacos.espacos().find((item) => item.id === atividade.espacoId);
          return {
            id: `atividade:${atividade.id}`,
            grupo: 'encontrados' as const,
            titulo: atividade.titulo,
            detalhe: espaco?.nome ?? 'Espaço',
            icone: 'quadro' as const,
            cor: espaco?.cor,
            executar: () =>
              void this.router.navigate(['/atividades'], {
                queryParams: { atividade: atividade.id },
              }),
          };
        }),
      ),
      startWith([]),
    );
  }
}
