import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, lastValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EspacosService } from '../espacos/espacos.service';
import { ItemDaBusca } from './busca';
import { ProvedorDeListas } from './provedor-de-listas';

describe('ProvedorDeListas', () => {
  const navegar = vi.fn(); let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), ProvedorDeListas, { provide: Router, useValue: { navigate: navegar } }, { provide: EspacosService, useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123', tipo: 'PESSOAL', arquivado: false }]) } }] }); http = TestBed.inject(HttpTestingController); navegar.mockReset(); });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); vi.useRealTimers(); });
  it('não pede busca com termo vazio', async () => { expect(await firstValueFrom(TestBed.inject(ProvedorDeListas).itens(''))).toEqual([]); http.expectNone('/api/listas/busca'); });
  it('mapeia nome, ícone, espaço e cor da lista', async () => { vi.useFakeTimers(); const resultado = lastValueFrom(TestBed.inject(ProvedorDeListas).itens('compra')); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/listas/busca?termo=compra').flush([{ id: 3, espacoId: 1, nome: 'Compras' }]); await expect(resultado).resolves.toContainEqual(expect.objectContaining({ id: 'lista:3', titulo: 'Compras', icone: 'listas', detalhe: 'Pessoal', cor: '#123' })); });
  it('navega para checklists com id da lista', async () => { vi.useFakeTimers(); const valores: (readonly ItemDaBusca[])[] = []; TestBed.inject(ProvedorDeListas).itens('compra').subscribe((itens) => valores.push(itens)); await vi.advanceTimersByTimeAsync(200); http.expectOne('/api/listas/busca?termo=compra').flush([{ id: 3, espacoId: 1, nome: 'Compras' }]); valores.at(-1)?.[0]?.executar(); expect(navegar).toHaveBeenCalledWith(['/checklists'], { queryParams: { lista: 3 } }); });
});
