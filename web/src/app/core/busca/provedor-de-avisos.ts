import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, of, startWith, switchMap, timer } from 'rxjs';
import type { AvisoEncontrado } from '../avisos/aviso';
import { EspacosService } from '../espacos/espacos.service';
import { ItemDaBusca, ProvedorDaBusca } from './busca';

@Injectable({ providedIn: 'root' })
export class ProvedorDeAvisos implements ProvedorDaBusca {
  private readonly http = inject(HttpClient);
  private readonly espacos = inject(EspacosService);
  private readonly router = inject(Router);

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    if (!termo) return of([]);
    return timer(200).pipe(
      switchMap(() => this.http.get<readonly AvisoEncontrado[]>('/api/avisos/busca', { params: { termo } })),
      map((avisos) => avisos.map((aviso) => {
        const espaco = this.espacos.espacos().find((item) => item.id === aviso.espacoId);
        return {
          id: `aviso:${aviso.id}`,
          grupo: 'encontrados' as const,
          titulo: aviso.texto,
          detalhe: (espaco?.nome ?? 'Espaço') + (aviso.vencido ? ' · vencido' : ''),
          icone: 'avisos' as const,
          cor: espaco?.cor,
          executar: () => void this.router.navigate(['/avisos'], { queryParams: { aviso: aviso.id } }),
        };
      })),
      startWith([]),
    );
  }
}
