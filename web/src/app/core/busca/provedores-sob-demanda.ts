import { Injectable, InjectionToken, Injector, inject } from '@angular/core';
import { Observable, catchError, combineLatest, from, map, of, switchMap } from 'rxjs';
import type { Type } from '@angular/core';
import type { ItemDaBusca, ProvedorDaBusca } from './busca';

export const CARREGAR_PROVEDORES = new InjectionToken<() => Promise<readonly Type<ProvedorDaBusca>[]>>(
  'CARREGAR_PROVEDORES',
  {
    providedIn: 'root',
    factory: () => () => import('./provedores').then((modulo) => modulo.PROVEDORES),
  },
);

@Injectable({ providedIn: 'root' })
export class ProvedoresSobDemanda implements ProvedorDaBusca {
  private readonly injetor = inject(Injector);
  private readonly carregar = inject(CARREGAR_PROVEDORES);
  private carregamento: Promise<readonly ProvedorDaBusca[]> | null = null;

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    return from(this.provedores()).pipe(
      switchMap((provedores) =>
        provedores.length
          ? combineLatest(provedores.map((provedor) => provedor.itens(termo).pipe(catchError(() => of([])))))
          : of([]),
      ),
      map((listas) => listas.flat()),
      catchError(() => of([])),
    );
  }

  private provedores(): Promise<readonly ProvedorDaBusca[]> {
    this.carregamento ??= this.carregar()
      .then((classes) => classes.map((classe) => this.injetor.get(classe)))
      .catch((erro: unknown) => {
        this.carregamento = null;
        throw erro;
      });
    return this.carregamento;
  }
}
