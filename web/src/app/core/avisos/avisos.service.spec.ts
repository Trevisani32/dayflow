import { HttpParams, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { Relogio } from '../tempo/relogio';
import { Aviso, DadosDoAviso } from './aviso';
import { AvisosService } from './avisos.service';

function aviso(parcial: Partial<Aviso> = {}): Aviso { return { id: 1, espacoId: 1, texto: 'A', cor: 'AMARELO', fixado: false, validade: null, criadoEm: '2026-12-10T10:00:00Z', atualizadoEm: '2026-12-10T10:00:00Z', ...parcial }; }
const dados: DadosDoAviso = { espacoId: 1, texto: 'A', cor: 'AMARELO', fixado: false, validade: null };

describe('AvisosService', () => {
  const usuario = signal<{ id: number; nome: string } | null>({ id: 1, nome: 'Ana' });
  const avisoRapido = { mostrar: vi.fn() };
  let httpAtual: HttpTestingController | null = null;
  function criar(agora = new Date('2026-12-10T12:00:00Z')): { service: AvisosService; http: HttpTestingController } {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { usuario } }, { provide: SelecaoDeEspaco, useValue: { paramsDoFiltro: (ids: readonly number[]) => ids.reduce((params, id) => params.append('espacos', id), new HttpParams()) } }, { provide: Relogio, useValue: { agora: signal(agora) } }, { provide: AvisoRapido, useValue: avisoRapido }] });
    const http = TestBed.inject(HttpTestingController); httpAtual = http;
    return { service: TestBed.inject(AvisosService), http };
  }
  async function carregar(service: AvisosService, http: HttpTestingController, lista: readonly Aviso[] = [aviso()]): Promise<void> { const pedido = service.carregar([2, 1]); http.expectOne('/api/avisos?espacos=2&espacos=1').flush(lista); await pedido; }
  afterEach(() => { try { httpAtual?.verify(); } finally { httpAtual = null; TestBed.resetTestingModule(); usuario.set({ id: 1, nome: 'Ana' }); avisoRapido.mostrar.mockReset(); } });

  it('carrega os espaços e registra a chave ordenada ao receber resposta', async () => { const { service, http } = criar(); await carregar(service, http); expect(service.idsCarregados()).toBe('1,2'); expect(service.estado()).toBe('pronto'); });
  it('só muda ids carregados depois da resposta', async () => { const { service, http } = criar(); await carregar(service, http); const pedido = service.carregar([3]); expect(service.idsCarregados()).toBe('1,2'); http.expectOne('/api/avisos?espacos=3').flush([]); await pedido; expect(service.idsCarregados()).toBe('3'); });
  it('descarta carga iniciada antes de escrita e pede nova carga', async () => { const { service, http } = criar(); const carga = service.carregar([1]); const get = http.expectOne('/api/avisos?espacos=1'); const fixar = service.fixar(1, true); get.flush([aviso()]); await carga; await Promise.resolve(); http.expectOne('/api/avisos/1/fixado').flush(aviso({ fixado: true })); await fixar; await Promise.resolve(); http.expectOne('/api/avisos?espacos=1').flush([aviso({ fixado: true })]); expect(service.avisos()[0]?.fixado).toBe(true); });
  it('ignora resposta quando a pessoa muda', async () => { const { service, http } = criar(); const pedido = service.carregar([1]); const req = http.expectOne('/api/avisos?espacos=1'); usuario.set({ id: 2, nome: 'Bia' }); req.flush([aviso()]); await pedido; expect(service.avisos()).toEqual([]); });
  it('marca estado de erro se a carga falha', async () => { const { service, http } = criar(); const pedido = service.carregar([1]); http.expectOne('/api/avisos?espacos=1').flush({}, { status: 500, statusText: 'Erro' }); await pedido; expect(service.estado()).toBe('erro'); });
  it('fixa otimisticamente, envia PUT e aplica a resposta do servidor', async () => { const { service, http } = criar(); await carregar(service, http); const pedido = service.fixar(1, true); expect(service.avisos()[0]?.fixado).toBe(true); const req = http.expectOne('/api/avisos/1/fixado'); expect(req.request.method).toBe('PUT'); expect(req.request.body).toEqual({ fixado: true }); req.flush(aviso({ fixado: true, texto: 'Confirmado pelo servidor' })); await expect(pedido).resolves.toMatchObject({ fixado: true }); expect(service.avisos()[0]?.texto).toBe('Confirmado pelo servidor'); });
  it('desfaz fixação no erro, mostra detalhe e recarrega', async () => { const { service, http } = criar(); await carregar(service, http); const pedido = service.fixar(1, true); http.expectOne('/api/avisos/1/fixado').flush({ detail: 'Espaço arquivado' }, { status: 422, statusText: 'Inválido' }); await expect(pedido).resolves.toBeNull(); expect(service.avisos()[0]?.fixado).toBe(false); expect(avisoRapido.mostrar).toHaveBeenCalledWith('Espaço arquivado'); http.expectOne('/api/avisos?espacos=2&espacos=1').flush([aviso()]); });
  it('não inclui criação fora da seleção e retira resposta vencida', async () => { const { service, http } = criar(); await carregar(service, http); const criarFora = service.criar({ ...dados, espacoId: 9 }); http.expectOne('/api/avisos').flush(aviso({ id: 2, espacoId: 9 })); await criarFora; expect(service.avisos()).toHaveLength(1); const editar = service.editar(1, { ...dados, validade: '2026-12-09' }); await Promise.resolve(); http.expectOne('/api/avisos/1').flush(aviso({ validade: '2026-12-09' })); await editar; expect(service.avisos()).toEqual([]); });
  it('mantém aviso válido no dia paulista quando resposta chega perto da meia-noite UTC', async () => { const { service, http } = criar(new Date('2026-12-11T01:30:00Z')); await carregar(service, http); const editar = service.editar(1, { ...dados, validade: '2026-12-10' }); await Promise.resolve(); http.expectOne('/api/avisos/1').flush(aviso({ validade: '2026-12-10' })); await editar; expect(service.avisos().map((item) => item.id)).toContain(1); });
  it('só remove depois do DELETE', async () => { const { service, http } = criar(); await carregar(service, http); const pedido = service.excluir(1); expect(service.avisos()).toHaveLength(1); const req = http.expectOne({ method: 'DELETE', url: '/api/avisos/1' }); req.flush(null, { status: 204, statusText: 'No Content' }); await pedido; expect(service.avisos()).toEqual([]); });
  it('limpa sinais quando a pessoa sai', async () => { const { service, http } = criar(); TestBed.tick(); await carregar(service, http); usuario.set(null); TestBed.tick(); expect(service.avisos()).toEqual([]); expect(service.estado()).toBe('vazio'); expect(service.idsCarregados()).toBeNull(); });
  it('mantém a última fixação quando respostas chegam em série', async () => { const { service, http } = criar(); await carregar(service, http); const primeira = service.fixar(1, true); const req1 = http.expectOne('/api/avisos/1/fixado'); const segunda = service.fixar(1, false); req1.flush(aviso({ fixado: true })); await primeira; await Promise.resolve(); const req2 = http.expectOne('/api/avisos/1/fixado'); expect(service.avisos()[0]?.fixado).toBe(false); req2.flush(aviso({ fixado: false })); await segunda; expect(service.avisos()[0]?.fixado).toBe(false); });
  it('rejeita editar e excluir no erro sem aviso rápido ou alteração', async () => { const { service, http } = criar(); await carregar(service, http); const editar = service.editar(1, dados); http.expectOne('/api/avisos/1').flush({ detail: 'Arquivado' }, { status: 422, statusText: 'Inválido' }); await expect(editar).rejects.toMatchObject({ status: 422 }); const excluir = service.excluir(1); http.expectOne('/api/avisos/1').flush({ detail: 'Arquivado' }, { status: 422, statusText: 'Inválido' }); await expect(excluir).rejects.toMatchObject({ status: 422 }); expect(service.avisos()[0]?.texto).toBe('A'); expect(avisoRapido.mostrar).not.toHaveBeenCalled(); });
});
