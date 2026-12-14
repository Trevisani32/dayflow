import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, of, startWith, switchMap, timer } from 'rxjs';
import type { EventoEncontrado } from '../calendario/evento';
import { EspacosService } from '../espacos/espacos.service';
import { ItemDaBusca, ProvedorDaBusca } from './busca';

@Injectable({ providedIn: 'root' })
export class ProvedorDeEventos implements ProvedorDaBusca {
  private readonly http = inject(HttpClient);
  private readonly espacos = inject(EspacosService);
  private readonly router = inject(Router);

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    if (!termo) return of([]);
    return timer(200).pipe(
      switchMap(() =>
        this.http.get<readonly EventoEncontrado[]>('/api/eventos/busca', { params: { termo } }),
      ),
      map((eventos) =>
        eventos.map((evento) => {
          const espaco = this.espacos.espacos().find((item) => item.id === evento.espacoId);
          return {
            id: `evento:${evento.id}`,
            grupo: 'encontrados' as const,
            titulo: evento.titulo,
            detalhe: espaco?.nome ?? 'Espaço',
            icone: 'agenda' as const,
            cor: espaco?.cor,
            executar: () =>
              void this.router.navigate(['/calendario'], {
                queryParams: { dia: evento.dia, evento: evento.id },
              }),
          };
        }),
      ),
      startWith([]),
    );
  }
}
