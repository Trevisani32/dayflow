import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, of, startWith, switchMap, timer } from 'rxjs';
import { EspacosService } from '../espacos/espacos.service';
import { SITUACOES, type MetaEncontrada } from '../metas/meta';
import { ItemDaBusca, ProvedorDaBusca } from './busca';

@Injectable({ providedIn: 'root' })
export class ProvedorDeMetas implements ProvedorDaBusca {
  private readonly http = inject(HttpClient);
  private readonly espacos = inject(EspacosService);
  private readonly router = inject(Router);

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    if (!termo) return of([]);
    return timer(200).pipe(
      switchMap(() => this.http.get<readonly MetaEncontrada[]>('/api/metas/busca', { params: { termo } })),
      map((encontradas) => encontradas.map((encontrada) => {
        const espaco = this.espacos.espacos().find((item) => item.id === encontrada.espacoId);
        const sonho = encontrada.tipo === 'SONHO';
        const nomeDoEspaco = espaco?.nome ?? 'Espaço';
        return {
          id: `${sonho ? 'sonho' : 'meta'}:${encontrada.id}`,
          grupo: 'encontrados' as const,
          titulo: encontrada.titulo,
          detalhe: sonho ? `${nomeDoEspaco} · sonho` : encontrada.situacao === 'ATIVA' ? nomeDoEspaco : `${nomeDoEspaco} · ${SITUACOES.find((situacao) => situacao.chave === encontrada.situacao)?.nome.toLocaleLowerCase('pt-BR') ?? ''}`,
          icone: 'metas' as const,
          cor: espaco?.cor,
          executar: () => void this.router.navigate(['/metas'], { queryParams: sonho ? { sonho: encontrada.id } : { meta: encontrada.id } }),
        };
      })),
      startWith([]),
    );
  }
}
