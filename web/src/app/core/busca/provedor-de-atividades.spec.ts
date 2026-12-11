import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EspacosService } from '../espacos/espacos.service';
import { ProvedorDeAtividades } from './provedor-de-atividades';

describe('ProvedorDeAtividades', () => {
  const navegar = vi.fn();
  function criar(): { provedor: ProvedorDeAtividades; http: HttpTestingController } {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: EspacosService,
          useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#7c5cff' }]) },
        },
        { provide: Router, useValue: { navigate: navegar } },
      ],
    });
    return {
      provedor: TestBed.inject(ProvedorDeAtividades),
      http: TestBed.inject(HttpTestingController),
    };
  }
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    navegar.mockReset();
  });
  it('termo vazio produz lista sem HTTP mesmo após o atraso', () => {
    vi.useFakeTimers();
    const { provedor, http } = criar();
    const valores: (readonly unknown[])[] = [];

    provedor.itens('').subscribe((itens) => valores.push(itens));
    vi.advanceTimersByTime(201);

    expect(valores).toEqual([[]]);
    http.expectNone('/api/atividades/busca');
  });
  it('emite vazio de imediato', () => {
    vi.useFakeTimers();
    const { provedor } = criar();
    const valores: number[] = [];
    provedor.itens('casa').subscribe((itens) => valores.push(itens.length));
    expect(valores).toEqual([0]);
  });
  it('espera 200ms para pedir', () => {
    vi.useFakeTimers();
    const { provedor, http } = criar();
    provedor.itens('casa').subscribe();
    vi.advanceTimersByTime(199);
    http.expectNone('/api/atividades/busca?termo=casa');
    vi.advanceTimersByTime(1);
    http.expectOne('/api/atividades/busca?termo=casa').flush([]);
  });
  it('monta item com espaço e ícone', () => {
    vi.useFakeTimers();
    const { provedor, http } = criar();
    let resultado: readonly { detalhe?: string; cor?: string; icone: string }[] = [];
    provedor.itens('casa').subscribe((itens) => (resultado = itens));
    vi.advanceTimersByTime(200);
    http
      .expectOne('/api/atividades/busca?termo=casa')
      .flush([{ id: 5, espacoId: 1, titulo: 'Casa', coluna: 'A_FAZER' }]);
    expect(resultado[0]).toMatchObject({ detalhe: 'Pessoal', cor: '#7c5cff', icone: 'quadro' });
  });
  it('navega ao executar o resultado', () => {
    vi.useFakeTimers();
    const { provedor, http } = criar();
    let executar!: () => void;
    provedor.itens('casa').subscribe((itens) => {
      if (itens.length) executar = itens[0].executar;
    });
    vi.advanceTimersByTime(200);
    http
      .expectOne('/api/atividades/busca?termo=casa')
      .flush([{ id: 5, espacoId: 1, titulo: 'Casa', coluna: 'A_FAZER' }]);
    executar();
    expect(navegar).toHaveBeenCalledWith(['/atividades'], { queryParams: { atividade: 5 } });
  });
  it('propaga erro HTTP para a busca rápida capturar', () => {
    vi.useFakeTimers();
    const { provedor, http } = criar();
    let erro: unknown;
    provedor.itens('casa').subscribe({ error: (valor) => (erro = valor) });
    vi.advanceTimersByTime(200);
    http
      .expectOne('/api/atividades/busca?termo=casa')
      .flush({ detail: 'indisponível' }, { status: 503, statusText: 'Indisponível' });
    expect(erro).toBeTruthy();
  });
});
