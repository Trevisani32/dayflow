import { Injectable, inject, signal } from '@angular/core';
import {
  Observable,
  Subject,
  catchError,
  combineLatest,
  map,
  of,
  switchMap,
} from 'rxjs';
import { ItemDaBusca, PROVEDORES_DA_BUSCA } from './busca';

@Injectable({ providedIn: 'root' })
export class BuscaRapidaService {
  private readonly provedores = inject(PROVEDORES_DA_BUSCA, { optional: true }) ?? [];
  private readonly termos = new Subject<string>();

  readonly aberta = signal(false);
  readonly termo = signal('');
  readonly itens = signal<readonly ItemDaBusca[]>([]);
  readonly pronto = signal(false);

  constructor() {
    this.termos
      .pipe(
        switchMap((termo) => this.buscar(this.normalizar(termo))),
      )
      .subscribe((itens) => {
        this.itens.set(itens);
        this.pronto.set(true);
      });
  }

  abrir(termo = ''): void {
    this.aberta.set(true);
    this.definirTermo(termo);
  }

  fechar(): void {
    this.aberta.set(false);
    this.definirTermo('');
  }

  definirTermo(termo: string): void {
    this.termo.set(termo);
    this.pronto.set(false);
    this.termos.next(termo);
  }

  executar(item: ItemDaBusca): void {
    item.executar();
    this.fechar();
  }

  private buscar(termo: string): Observable<readonly ItemDaBusca[]> {
    if (!this.provedores.length) return of([]);
    return combineLatest(
      this.provedores.map((provedor) => provedor.itens(termo).pipe(catchError(() => of([])))),
    ).pipe(
      map((listas) => {
        const porGrupo = listas.flat().filter((item) => termo || item.grupo !== 'encontrados');
        const encontrados = porGrupo.filter((item) => item.grupo === 'encontrados').slice(0, 8);
        return ['encontrados', 'acoes', 'telas'].flatMap((grupo) =>
          grupo === 'encontrados' ? encontrados : porGrupo.filter((item) => item.grupo === grupo),
        );
      }),
    );
  }

  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLocaleLowerCase()
      .trim();
  }
}
