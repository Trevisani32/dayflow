import { Injectable, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemDaBusca, ProvedorDaBusca } from './busca';
import { CARREGAR_PROVEDORES, ProvedoresSobDemanda } from './provedores-sob-demanda';
import { PROVEDORES } from './provedores';
import { ProvedorDeAcoes } from './provedor-de-acoes';
import { ProvedorDeAtividades } from './provedor-de-atividades';
import { ProvedorDeAvisos } from './provedor-de-avisos';
import { ProvedorDeEspacos } from './provedor-de-espacos';
import { ProvedorDeEventos } from './provedor-de-eventos';
import { ProvedorDeListas } from './provedor-de-listas';
import { ProvedorDeMetas } from './provedor-de-metas';
import { ProvedorDeFinancas } from './provedor-de-financas';
import { ProvedorDeTelas } from './provedor-de-telas';

@Injectable({ providedIn: 'root' })
class ProvedorA implements ProvedorDaBusca {
  itens(): Observable<readonly ItemDaBusca[]> {
    return of([{ id: 'a', grupo: 'telas', titulo: 'A', icone: 'busca', executar: vi.fn() }]);
  }
}

@Injectable({ providedIn: 'root' })
class ProvedorB implements ProvedorDaBusca {
  itens(): Observable<readonly ItemDaBusca[]> {
    return of([{ id: 'b', grupo: 'telas', titulo: 'B', icone: 'busca', executar: vi.fn() }]);
  }
}

@Injectable({ providedIn: 'root' })
class ProvedorComFalha implements ProvedorDaBusca {
  itens(): Observable<readonly ItemDaBusca[]> {
    return throwError(() => new Error('falhou'));
  }
}

describe('ProvedoresSobDemanda', () => {
  let carregar: ReturnType<typeof vi.fn>;
  let provedor: ProvedoresSobDemanda;

  function configurar(classes: readonly Type<ProvedorDaBusca>[]): void {
    carregar = vi.fn(() => Promise.resolve(classes));
    TestBed.configureTestingModule({
      providers: [{ provide: CARREGAR_PROVEDORES, useValue: carregar }],
    });
    provedor = TestBed.inject(ProvedoresSobDemanda);
  }

  function itensDoTermo(termo: string): Promise<readonly ItemDaBusca[]> {
    return new Promise((resolve) => provedor.itens(termo).subscribe(resolve));
  }

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('does not load providers on construction', () => {
    configurar([ProvedorA]);
    expect(carregar).not.toHaveBeenCalled();
  });

  it('loads providers only once for two searches', async () => {
    configurar([ProvedorA]);
    await Promise.all([itensDoTermo('a'), itensDoTermo('b')]);
    expect(carregar).toHaveBeenCalledOnce();
  });

  it('retries loading after a failed load', async () => {
    const tentativa = vi
      .fn<() => Promise<readonly Type<ProvedorDaBusca>[]>>()
      .mockRejectedValueOnce(new Error('falhou'))
      .mockResolvedValueOnce([ProvedorA]);
    TestBed.configureTestingModule({
      providers: [{ provide: CARREGAR_PROVEDORES, useValue: tentativa }],
    });
    provedor = TestBed.inject(ProvedoresSobDemanda);

    await expect(itensDoTermo('a')).resolves.toEqual([]);
    await expect(itensDoTermo('a')).resolves.toMatchObject([{ id: 'a' }]);
    expect(tentativa).toHaveBeenCalledTimes(2);
  });

  it('keeps results from providers that do not fail', async () => {
    configurar([ProvedorComFalha, ProvedorB]);
    await expect(itensDoTermo('a')).resolves.toMatchObject([{ id: 'b' }]);
  });

  it('flattens results in provider order', async () => {
    configurar([ProvedorB, ProvedorA]);
    await expect(itensDoTermo('a')).resolves.toMatchObject([{ id: 'b' }, { id: 'a' }]);
  });

  it('keeps the nine real providers in their search order', () => {
    expect(PROVEDORES).toEqual([ProvedorDeAtividades, ProvedorDeMetas, ProvedorDeFinancas, ProvedorDeEventos, ProvedorDeAvisos, ProvedorDeListas, ProvedorDeEspacos, ProvedorDeAcoes, ProvedorDeTelas]);
  });

  it('emits an empty list when there are no providers', async () => {
    configurar([]);
    const valores: (readonly ItemDaBusca[])[] = [];
    provedor.itens('a').subscribe((itens) => valores.push(itens));
    await vi.advanceTimersByTimeAsync(0);
    expect(valores).toEqual([[]]);
  });
});
