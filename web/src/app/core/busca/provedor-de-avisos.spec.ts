import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, lastValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EspacosService } from '../espacos/espacos.service';
import { ItemDaBusca } from './busca';
import { ProvedorDeAvisos } from './provedor-de-avisos';

describe('ProvedorDeAvisos', () => {
  const navegar = vi.fn(); let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), ProvedorDeAvisos, { provide: Router, useValue: { navigate: navegar } }, { provide: EspacosService, useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123', tipo: 'PESSOAL', arquivado: false }]) } }] }); http = TestBed.inject(HttpTestingController); navegar.mockReset(); });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); vi.useRealTimers(); });
  it('não pesquisa quando o termo está vazio', async () => { expect(await firstValueFrom(TestBed.inject(ProvedorDeAvisos).itens(''))).toEqual([]); http.expectNone('/api/avisos/busca'); });
  it('consulta a busca depois de 200 ms', async () => { vi.useFakeTimers(); TestBed.inject(ProvedorDeAvisos).itens('recado').subscribe(); await vi.advanceTimersByTimeAsync(200); const req = http.expectOne('/api/avisos/busca?termo=recado'); req.flush([]); });
  it('mapeia título, ícone, espaço, cor e vencido', async () => { vi.useFakeTimers(); const resultado = lastValueFrom(TestBed.inject(ProvedorDeAvisos).itens('recado')); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/avisos/busca?termo=recado').flush([{ id: 3, espacoId: 1, texto: 'Recado', vencido: true }]); await expect(resultado).resolves.toContainEqual(expect.objectContaining({ titulo: 'Recado', icone: 'avisos', detalhe: 'Pessoal · vencido', cor: '#123' })); });
  it('não marca como vencido um aviso vigente', async () => { vi.useFakeTimers(); const resultado = lastValueFrom(TestBed.inject(ProvedorDeAvisos).itens('recado')); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/avisos/busca?termo=recado').flush([{ id: 3, espacoId: 1, texto: 'Recado', vencido: false }]); await expect(resultado).resolves.toContainEqual(expect.objectContaining({ detalhe: 'Pessoal' })); });
  it('abre o aviso encontrado pela rota e parâmetro', async () => { vi.useFakeTimers(); const valores: (readonly ItemDaBusca[])[] = []; TestBed.inject(ProvedorDeAvisos).itens('recado').subscribe((itens) => valores.push(itens)); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/avisos/busca?termo=recado').flush([{ id: 3, espacoId: 1, texto: 'Recado', vencido: false }]); valores.at(-1)?.[0]?.executar(); expect(navegar).toHaveBeenCalledWith(['/avisos'], { queryParams: { aviso: 3 } }); });
});
