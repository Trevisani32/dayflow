import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { EspacosService } from '../espacos/espacos.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { ItemDaBusca, ProvedorDaBusca } from './busca';
import { combina } from './provedor-de-telas';

@Injectable({ providedIn: 'root' })
export class ProvedorDeEspacos implements ProvedorDaBusca {
  private readonly espacos = inject(EspacosService);
  private readonly selecao = inject(SelecaoDeEspaco);
  private readonly router = inject(Router);

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    if (!termo) return of([]);
    return of(
      this.espacos
        .ativos()
        .filter((espaco) =>
          combina(termo, [espaco.nome, espaco.tipo === 'PESSOAL' ? 'espaço' : 'trabalho']),
        )
        .map((espaco) => ({
          id: `espaco:${espaco.id}`,
          grupo: 'encontrados' as const,
          titulo: espaco.nome,
          detalhe: espaco.tipo === 'PESSOAL' ? 'Espaço' : 'Trabalho',
          icone: 'hoje' as const,
          cor: espaco.cor,
          executar: () => {
            this.selecao.selecionar(
              espaco.tipo === 'PESSOAL' ? { tipo: 'pessoal' } : { tipo: 'trabalho', id: espaco.id },
            );
            void this.router.navigateByUrl('/');
          },
        })),
    );
  }
}
