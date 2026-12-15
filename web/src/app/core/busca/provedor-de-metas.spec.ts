import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { lastValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EspacosService } from '../espacos/espacos.service';
import { ItemDaBusca } from './busca';
import { ProvedorDeMetas } from './provedor-de-metas';

describe('ProvedorDeMetas', () => {
  const navegar = vi.fn(); let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), ProvedorDeMetas, { provide: Router, useValue: { navigate: navegar } }, { provide: EspacosService, useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123', tipo: 'PESSOAL', arquivado: false }]) } }] }); http = TestBed.inject(HttpTestingController); navegar.mockReset(); vi.useFakeTimers(); });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); vi.useRealTimers(); });
  it('não consulta com termo vazio', async () => { await expect(lastValueFrom(TestBed.inject(ProvedorDeMetas).itens(''))).resolves.toEqual([]); http.expectNone('/api/metas/busca'); });
  it('mapeia meta ativa com espaço e cor', async () => { const resultado = lastValueFrom(TestBed.inject(ProvedorDeMetas).itens('ler')); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/metas/busca?termo=ler').flush([{ tipo: 'META', id: 3, espacoId: 1, titulo: 'Ler 12 livros', situacao: 'ATIVA' }]); await expect(resultado).resolves.toContainEqual(expect.objectContaining({ id: 'meta:3', titulo: 'Ler 12 livros', detalhe: 'Pessoal', icone: 'metas', cor: '#123' })); });
  it('inclui a situação da meta pausada no detalhe', async () => { const resultado = lastValueFrom(TestBed.inject(ProvedorDeMetas).itens('ler')); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/metas/busca?termo=ler').flush([{ tipo: 'META', id: 3, espacoId: 1, titulo: 'Ler', situacao: 'PAUSADA' }]); await expect(resultado).resolves.toContainEqual(expect.objectContaining({ detalhe: 'Pessoal · pausada' })); });
  it('mapeia sonho e navega com o parâmetro sonho', async () => { const valores: (readonly ItemDaBusca[])[] = []; TestBed.inject(ProvedorDeMetas).itens('viagem').subscribe((itens) => valores.push(itens)); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/metas/busca?termo=viagem').flush([{ tipo: 'SONHO', id: 4, espacoId: 1, titulo: 'Viagem', situacao: null }]); const item = valores.at(-1)?.[0]; expect(item).toMatchObject({ id: 'sonho:4', detalhe: 'Pessoal · sonho' }); item?.executar(); expect(navegar).toHaveBeenCalledWith(['/metas'], { queryParams: { sonho: 4 } }); });
  it('executa a meta com o parâmetro meta', async () => { const resultado = lastValueFrom(TestBed.inject(ProvedorDeMetas).itens('ler')); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/metas/busca?termo=ler').flush([{ tipo: 'META', id: 3, espacoId: 1, titulo: 'Ler', situacao: 'ATIVA' }]); const item = (await resultado)[0]!; item.executar(); expect(navegar).toHaveBeenCalledWith(['/metas'], { queryParams: { meta: 3 } }); });
  it('mantém emissão vazia antes da resposta HTTP', () => { const valores: (readonly ItemDaBusca[])[] = []; TestBed.inject(ProvedorDeMetas).itens('ler').subscribe((itens) => valores.push(itens)); expect(valores).toEqual([[]]); });
  it('escreve a situação concluída com acento', async () => { const resultado = lastValueFrom(TestBed.inject(ProvedorDeMetas).itens('ler')); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/metas/busca?termo=ler').flush([{ tipo: 'META', id: 3, espacoId: 1, titulo: 'Ler', situacao: 'CONCLUIDA' }]); await expect(resultado).resolves.toContainEqual(expect.objectContaining({ detalhe: 'Pessoal · concluída' })); });
});
