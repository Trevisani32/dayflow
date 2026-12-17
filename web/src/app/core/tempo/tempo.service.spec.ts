import { HttpParams, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { TempoService } from './tempo.service';

describe('TempoService', () => {
  let http: HttpTestingController;
  let service: TempoService;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: SelecaoDeEspaco, useValue: { paramsDoFiltro: (ids: readonly number[]) => ids.reduce((params, id) => params.append('espacos', id), new HttpParams()) } }] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(TempoService);
  });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });

  it('manda espaços repetidos e o período em E2', async () => { const pedido = service.doPeriodo([1, 2], '2026-12-01', '2026-12-16'); const req = http.expectOne('/api/tempo/registros?espacos=1&espacos=2&de=2026-12-01&ate=2026-12-16'); req.flush([]); await expect(pedido).resolves.toEqual([]); });
  it('consulta E3 pela URL da atividade', async () => { const pedido = service.daAtividade(8); http.expectOne('/api/tempo/registros/da-atividade/8').flush({ minutos: 83, registros: [] }); await expect(pedido).resolves.toEqual({ minutos: 83, registros: [] }); });
  it('registra e aumenta a versão só depois da resposta', async () => { const pedido = service.registrar({ minutos: 30, dia: '2026-12-16', espacoId: 1, atividadeId: null }); expect(service.versao()).toBe(0); http.expectOne('/api/tempo/registros').flush({ id: 1 }); await pedido; expect(service.versao()).toBe(1); });
  it('edita pelo id e aumenta a versão', async () => { const pedido = service.editar(3, { minutos: 40, dia: '2026-12-16', espacoId: 1, atividadeId: null }); const req = http.expectOne('/api/tempo/registros/3'); expect(req.request.method).toBe('PUT'); req.flush({ id: 3 }); await pedido; expect(service.versao()).toBe(1); });
  it('exclui pelo id e aumenta a versão', async () => { const pedido = service.excluir(3); const req = http.expectOne('/api/tempo/registros/3'); expect(req.request.method).toBe('DELETE'); req.flush(null); await pedido; expect(service.versao()).toBe(1); });
});
