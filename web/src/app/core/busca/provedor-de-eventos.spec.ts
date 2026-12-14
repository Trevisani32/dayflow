import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, lastValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EspacosService } from '../espacos/espacos.service';
import { ProvedorDeEventos } from './provedor-de-eventos';

describe('ProvedorDeEventos', () => {
  const navegar = vi.fn();
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ProvedorDeEventos,
        { provide: Router, useValue: { navigate: navegar } },
        { provide: EspacosService, useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123', tipo: 'PESSOAL', arquivado: false }]) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navegar.mockReset();
  });
  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
      vi.useRealTimers();
    }
  });
  function esperaBusca() {
    return http.expectOne((requisicao) =>
      requisicao.url === '/api/eventos/busca' && requisicao.params.get('termo') === 'reunião',
    );
  }

  it('não pede HTTP para termo vazio', async () => {
    expect(await firstValueFrom(TestBed.inject(ProvedorDeEventos).itens(''))).toEqual([]);
    http.expectNone('/api/eventos/busca');
  });
  it('emite vazio de imediato antes da busca', async () => {
    const valores: (readonly unknown[])[] = [];
    const inscricao = TestBed.inject(ProvedorDeEventos).itens('reunião').subscribe((itens) => valores.push(itens));
    expect(valores[0]).toEqual([]);
    inscricao.unsubscribe();
  });
  it('espera 200 ms antes de consultar', async () => {
    vi.useFakeTimers();
    TestBed.inject(ProvedorDeEventos).itens('reunião').subscribe();
    await vi.advanceTimersByTimeAsync(199);
    http.expectNone((requisicao) => requisicao.url === '/api/eventos/busca');
    await vi.advanceTimersByTimeAsync(1);
    esperaBusca().flush([]);
  });
  it('monta resultado com espaço, cor e ícone', async () => {
    vi.useFakeTimers();
    const resultado = lastValueFrom(TestBed.inject(ProvedorDeEventos).itens('reunião'));
    await vi.advanceTimersByTimeAsync(200);
    esperaBusca().flush([{ id: 4, espacoId: 1, titulo: 'Reunião', dia: '2030-05-10' }]);
    const itens = await resultado;
    expect(itens).toContainEqual(expect.objectContaining({ detalhe: 'Pessoal', cor: '#123', icone: 'agenda' }));
  });
  it('navega para o dia e evento encontrado', async () => {
    vi.useFakeTimers();
    const valores: (readonly { readonly executar: () => void }[])[] = [];
    TestBed.inject(ProvedorDeEventos).itens('reunião').subscribe((itens) => valores.push(itens));
    await vi.advanceTimersByTimeAsync(200);
    esperaBusca().flush([{ id: 4, espacoId: 1, titulo: 'Reunião', dia: '2030-05-10' }]);
    valores.at(-1)![0]!.executar();
    expect(navegar).toHaveBeenCalledWith(['/calendario'], { queryParams: { dia: '2030-05-10', evento: 4 } });
  });
  it('propaga erro da busca', async () => {
    vi.useFakeTimers();
    const resultado = lastValueFrom(TestBed.inject(ProvedorDeEventos).itens('reunião'));
    await vi.advanceTimersByTimeAsync(200);
    esperaBusca().flush({}, { status: 500, statusText: 'Erro' });
    await expect(resultado).rejects.toMatchObject({ status: 500 });
  });
});
