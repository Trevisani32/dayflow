import { HttpParams, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { Ocorrencia } from './evento';
import { EventosService, chaveDaJanela } from './eventos.service';

const de = '2026-11-29';
const ate = '2027-01-02';
const usuario = signal<{ readonly id: number } | null>({ id: 1 });

function ocorrencia(parcial: Partial<Ocorrencia> = {}): Ocorrencia {
  return { eventoId: 1, espacoId: 1, titulo: 'Reunião', data: '2026-12-10', inicio: null, fim: null, local: null, repeticao: null, ...parcial };
}

describe('EventosService', () => {
  let controlador: HttpTestingController | null = null;
  function criar(): EventosService {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { usuario } },
        { provide: SelecaoDeEspaco, useValue: { paramsDoFiltro: (ids: readonly number[]) => ids.reduce((params, id) => params.append('espacos', id), new HttpParams()) } },
      ],
    });
    controlador = TestBed.inject(HttpTestingController);
    return TestBed.inject(EventosService);
  }
  function pedido(url = '/api/eventos?espacos=1&espacos=2&de=2026-11-29&ate=2027-01-02') {
    return controlador!.expectOne(url);
  }
  async function carregar(service: EventosService, itens: readonly Ocorrencia[] = [ocorrencia()]): Promise<void> {
    const carga = service.carregar([1, 2], de, ate);
    pedido().flush(itens);
    await carga;
  }
  afterEach(() => {
    try {
      controlador?.verify();
    } finally {
      controlador = null;
      TestBed.resetTestingModule();
      usuario.set({ id: 1 });
    }
  });

  it('carrega todos os espaços da janela e fica pronto', async () => {
    const service = criar();
    TestBed.tick();
    await carregar(service);
    expect([service.estado(), service.ocorrencias()[0]?.titulo]).toEqual(['pronto', 'Reunião']);
  });
  it('mantém janela nula até aplicar a resposta e ordena os ids na chave', async () => {
    const service = criar();
    const carga = service.carregar([1, 2], de, ate);
    expect(service.janelaCarregada()).toBeNull();
    pedido().flush([]);
    await carga;
    expect([service.janelaCarregada(), chaveDaJanela([2, 1], de, ate)]).toEqual([chaveDaJanela([1, 2], de, ate), chaveDaJanela([1, 2], de, ate)]);
  });
  it('mantém a janela aplicada enquanto a próxima resposta está pendente', async () => {
    const service = criar();
    await carregar(service);
    const carga = service.carregar([1], '2027-01-01', '2027-01-07');
    const requisicao = controlador!.expectOne('/api/eventos?espacos=1&de=2027-01-01&ate=2027-01-07');
    expect([service.estado(), service.janelaCarregada()]).toEqual(['pronto', chaveDaJanela([1, 2], de, ate)]);
    requisicao.flush([]);
    await carga;
  });
  it('mantém a janela anterior quando o último pedido falha', async () => {
    const service = criar();
    await carregar(service);
    const carga = service.carregar([1], '2027-01-01', '2027-01-07');
    controlador!.expectOne('/api/eventos?espacos=1&de=2027-01-01&ate=2027-01-07').flush({}, { status: 500, statusText: 'Erro' });
    await carga;
    expect(service.janelaCarregada()).toBe(chaveDaJanela([1, 2], de, ate));
  });
  it('descarta a resposta antiga depois de uma carga mais nova', async () => {
    const service = criar();
    const antiga = service.carregar([1], de, ate);
    const primeira = controlador!.expectOne('/api/eventos?espacos=1&de=2026-11-29&ate=2027-01-02');
    const nova = service.carregar([2], de, ate);
    const segunda = controlador!.expectOne('/api/eventos?espacos=2&de=2026-11-29&ate=2027-01-02');
    segunda.flush([ocorrencia({ eventoId: 2, espacoId: 2, titulo: 'Nova' })]);
    primeira.flush([ocorrencia({ titulo: 'Antiga' })]);
    await Promise.all([antiga, nova]);
    expect(service.ocorrencias().map((item) => item.titulo)).toEqual(['Nova']);
  });
  it('ignora resposta que chega para outra pessoa', async () => {
    const service = criar();
    const carga = service.carregar([1], de, ate);
    usuario.set({ id: 2 });
    controlador!.expectOne('/api/eventos?espacos=1&de=2026-11-29&ate=2027-01-02').flush([ocorrencia()]);
    await carga;
    expect(service.ocorrencias()).toEqual([]);
  });
  it('informa erro quando o pedido atual falha', async () => {
    const service = criar();
    const carga = service.carregar([1], de, ate);
    controlador!.expectOne('/api/eventos?espacos=1&de=2026-11-29&ate=2027-01-02').flush({}, { status: 500, statusText: 'Erro' });
    await carga;
    expect(service.estado()).toBe('erro');
  });
  it('fica carregando somente quando ainda não há dados', async () => {
    const service = criar();
    const primeira = service.carregar([1], de, ate);
    expect(service.estado()).toBe('carregando');
    controlador!.expectOne('/api/eventos?espacos=1&de=2026-11-29&ate=2027-01-02').flush([ocorrencia()]);
    await primeira;
    const segunda = service.carregar([1], '2027-01-01', '2027-01-07');
    expect(service.estado()).toBe('pronto');
    controlador!.expectOne('/api/eventos?espacos=1&de=2027-01-01&ate=2027-01-07').flush([]);
    await segunda;
  });
  it('permanece vazio quando não há pessoa logada', async () => {
    const service = criar();
    usuario.set(null);
    TestBed.tick();
    await service.carregar([1], de, ate);
    expect(service.estado()).toBe('vazio');
  });
  it('recarrega a última janela', async () => {
    const service = criar();
    await carregar(service);
    const recarga = service.recarregar();
    pedido().flush([ocorrencia({ titulo: 'Atualizada' })]);
    await recarga;
    expect(service.ocorrencias()[0]?.titulo).toBe('Atualizada');
  });
  it('não pede nada ao recarregar sem janela', async () => {
    const service = criar();
    await service.recarregar();
    expect(service.ocorrencias()).toEqual([]);
  });
  it('cria e recarrega a janela', async () => {
    const service = criar();
    await carregar(service);
    const dados = { espacoId: 1, titulo: 'Novo', data: '2026-12-10', inicio: null, fim: null, local: null, descricao: null, repeticao: null, repeteAte: null };
    const criado = service.criar(dados);
    const requisicao = controlador!.expectOne('/api/eventos');
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toEqual(dados);
    requisicao.flush({ id: 7, espacoId: 1, titulo: 'Novo' });
    await Promise.resolve();
    pedido().flush([]);
    expect((await criado).id).toBe(7);
  });
  it('edita e recarrega a janela', async () => {
    const service = criar();
    await carregar(service);
    const editado = service.editar(5, { espacoId: 1, titulo: 'Novo', data: '2026-12-10', inicio: null, fim: null, local: null, descricao: null, repeticao: null, repeteAte: null });
    const requisicao = controlador!.expectOne('/api/eventos/5');
    expect(requisicao.request.method).toBe('PUT');
    requisicao.flush({ id: 5, espacoId: 1, titulo: 'Novo' });
    await Promise.resolve();
    pedido().flush([]);
    expect((await editado).titulo).toBe('Novo');
  });
  it('exclui e recarrega a janela', async () => {
    const service = criar();
    await carregar(service);
    const excluido = service.excluir(5);
    const requisicao = controlador!.expectOne('/api/eventos/5');
    expect([requisicao.request.method, requisicao.request.url]).toEqual(['DELETE', '/api/eventos/5']);
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await Promise.resolve();
    pedido().flush([]);
    await excluido;
    expect(service.ocorrencias()).toEqual([]);
  });
  it('limpa dados e janela quando a pessoa sai', async () => {
    const service = criar();
    TestBed.tick();
    await carregar(service);
    usuario.set(null);
    TestBed.tick();
    expect([service.ocorrencias(), service.janelaCarregada(), service.estado()]).toEqual([[], null, 'vazio']);
  });
});
