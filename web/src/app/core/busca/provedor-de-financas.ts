import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, from, map, of, startWith, switchMap, timer } from 'rxjs';
import { EspacosService } from '../espacos/espacos.service';
import { FinancasService } from '../financas/financas.service';
import { mesValido } from '../financas/meses';
import type { ItemDaBusca, ProvedorDaBusca } from './busca';

@Injectable({ providedIn: 'root' })
export class ProvedorDeFinancas implements ProvedorDaBusca {
  private readonly financas = inject(FinancasService);
  private readonly espacos = inject(EspacosService);
  private readonly router = inject(Router);

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    if (!termo) return of([]);
    return timer(200).pipe(
      switchMap(() => from(this.financas.buscar(termo))),
      map((encontradas) =>
        encontradas.map((encontrada) => {
          const espaco = this.espacos.espacos().find((item) => item.id === encontrada.espacoId);
          const lancamento = encontrada.tipo === 'LANCAMENTO';
          const data = encontrada.data ?? '';
          const mes = mesValido(data.slice(0, 7)) ? data.slice(0, 7) : null;
          return {
            id: `${lancamento ? 'lancamento' : 'conta'}:${encontrada.id}`,
            grupo: 'encontrados' as const,
            titulo: encontrada.titulo,
            detalhe: `${espaco?.nome ?? 'Pessoal'} · ${lancamento ? `lançamento de ${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}` : 'conta fixa'}`,
            icone: 'financas' as const,
            cor: espaco?.cor,
            executar: () =>
              void this.router.navigate(['/financas'], {
                queryParams: lancamento
                  ? { mes, lancamento: encontrada.id }
                  : { conta: encontrada.id },
              }),
          };
        }),
      ),
      startWith([]),
    );
  }
}
