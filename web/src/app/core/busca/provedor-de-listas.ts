import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, of, startWith, switchMap, timer } from 'rxjs';
import type { ListaEncontrada } from '../listas/lista';
import { EspacosService } from '../espacos/espacos.service';
import { ItemDaBusca, ProvedorDaBusca } from './busca';

@Injectable({ providedIn: 'root' })
export class ProvedorDeListas implements ProvedorDaBusca {
  private readonly http = inject(HttpClient);
  private readonly espacos = inject(EspacosService);
  private readonly router = inject(Router);

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    if (!termo) return of([]);
    return timer(200).pipe(
      switchMap(() => this.http.get<readonly ListaEncontrada[]>('/api/listas/busca', { params: { termo } })),
      map((listas) => listas.map((lista) => {
        const espaco = this.espacos.espacos().find((item) => item.id === lista.espacoId);
        return {
          id: `lista:${lista.id}`,
          grupo: 'encontrados' as const,
          titulo: lista.nome,
          detalhe: espaco?.nome ?? 'Espaço',
          icone: 'listas' as const,
          cor: espaco?.cor,
          executar: () => void this.router.navigate(['/checklists'], { queryParams: { lista: lista.id } }),
        };
      })),
      startWith([]),
    );
  }
}
