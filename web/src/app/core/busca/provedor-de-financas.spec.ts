import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { lastValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { EspacosService } from '../espacos/espacos.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { FinancasService } from '../financas/financas.service';
import { ProvedorDeFinancas } from './provedor-de-financas';

describe('ProvedorDeFinancas', () => {
  const navegar = vi.fn();
  let http: HttpTestingController;
  beforeEach(() => {
    navegar.mockReset();
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        FinancasService,
        ProvedorDeFinancas,
        { provide: Router, useValue: { navigate: navegar } },
        { provide: AuthService, useValue: { usuario: signal({ id: 1 }) } },
        {
          provide: EspacosService,
          useValue: {
            pessoal: signal({ id: 1 }),
            espacos: signal([
              { id: 1, nome: 'Pessoal', cor: '#123', tipo: 'PESSOAL', arquivado: false },
            ]),
          },
        },
        {
          provide: SelecaoDeEspaco,
          useValue: {
            paramsDoFiltro: vi.fn(),
            idsSelecionados: signal([1]),
            selecao: signal({ tipo: 'tudo' }),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });
  it('não consulta quando não há termo', async () => {
    await expect(lastValueFrom(TestBed.inject(ProvedorDeFinancas).itens(''))).resolves.toEqual([]);
    http.expectNone('/api/financas/busca');
  });
  it('consulta a busca após duzentos milissegundos', async () => {
    const resultado = lastValueFrom(TestBed.inject(ProvedorDeFinancas).itens('merc'));
    await vi.advanceTimersByTimeAsync(199);
    http.expectNone('/api/financas/busca?termo=merc');
    await vi.advanceTimersByTimeAsync(1);
    http.expectOne('/api/financas/busca?termo=merc').flush([]);
    await expect(resultado).resolves.toEqual([]);
  });
  it('mapeia lançamento e navega para o mês correspondente', async () => {
    const resultado = lastValueFrom(TestBed.inject(ProvedorDeFinancas).itens('merc'));
    await vi.advanceTimersByTimeAsync(200);
    http
      .expectOne('/api/financas/busca?termo=merc')
      .flush([{ tipo: 'LANCAMENTO', id: 5, espacoId: 1, titulo: 'Mercado', data: '2026-12-14' }]);
    const item = (await resultado)[0]!;
    expect(item).toMatchObject({
      id: 'lancamento:5',
      detalhe: 'Pessoal · lançamento de 14/12/2026',
      icone: 'financas',
      cor: '#123',
    });
    item.executar();
    expect(navegar).toHaveBeenCalledWith(['/financas'], {
      queryParams: { mes: '2026-12', lancamento: 5 },
    });
  });
  it('mapeia conta fixa e abre a conta', async () => {
    const resultado = lastValueFrom(TestBed.inject(ProvedorDeFinancas).itens('luz'));
    await vi.advanceTimersByTimeAsync(200);
    http
      .expectOne('/api/financas/busca?termo=luz')
      .flush([{ tipo: 'CONTA_FIXA', id: 7, espacoId: 1, titulo: 'Luz', data: null }]);
    const item = (await resultado)[0]!;
    expect(item).toMatchObject({ id: 'conta:7', detalhe: 'Pessoal · conta fixa' });
    item.executar();
    expect(navegar).toHaveBeenCalledWith(['/financas'], { queryParams: { conta: 7 } });
  });
});
