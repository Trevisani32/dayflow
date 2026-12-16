import { HttpParams, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { EspacosService } from '../espacos/espacos.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { FinancasService } from './financas.service';

describe('FinancasService', () => {
  const pessoal = signal<{ id: number } | null>({ id: 9 });
  const ids = signal<readonly number[] | null>([9]);
  const selecao = signal<{ tipo: 'tudo' | 'pessoal' | 'trabalho' }>({ tipo: 'tudo' });
  const selecionar = vi.fn();
  let http: HttpTestingController;
  let financas: FinancasService;
  const parametros = (valores: readonly number[]) =>
    valores.reduce((resultado, id) => resultado.append('espacos', id), new HttpParams());
  beforeEach(() => {
    selecionar.mockReset();
    pessoal.set({ id: 9 });
    ids.set([9]);
    selecao.set({ tipo: 'tudo' });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        FinancasService,
        { provide: AuthService, useValue: { usuario: signal({ id: 1 }) } },
        { provide: EspacosService, useValue: { pessoal } },
        {
          provide: SelecaoDeEspaco,
          useValue: { idsSelecionados: ids, selecao, selecionar, paramsDoFiltro: parametros },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    financas = TestBed.inject(FinancasService);
  });
  afterEach(() => {
    http.match(() => true).forEach((pedido) => pedido.flush([]));
    http.verify();
    TestBed.resetTestingModule();
  });
  it('carrega categorias no espaço Pessoal', async () => {
    const pronto = financas.carregarCategorias();
    const pedido = http.expectOne(
      (requisicao) =>
        requisicao.url === '/api/financas/categorias' && requisicao.params.get('espacos') === '9',
    );
    pedido.flush([]);
    await pronto;
    expect(financas.estadoDasCategorias()).toBe('pronto');
  });
  it('não faz pedido sem Pessoal e termina pronto', async () => {
    pessoal.set(null);
    await financas.carregarCategorias();
    expect(financas.estadoDasCategorias()).toBe('pronto');
  });
  it('carrega os quatro conjuntos do mês com a janela correta', async () => {
    const pronto = financas.carregarMes('2026-12');
    const pedidos = http.match(() => true);
    expect(pedidos.map((pedido) => `${pedido.request.urlWithParams}`).sort()).toEqual(
      [
        '/api/financas/contas-fixas?espacos=9&de=2026-12&ate=2026-12',
        '/api/financas/lancamentos?espacos=9&mes=2026-12',
        '/api/financas/movimento?espacos=9&de=2026-01&ate=2026-12',
        '/api/financas/orcamento?espacos=9',
      ].sort(),
    );
    pedidos.forEach((pedido) => pedido.flush([]));
    await pronto;
    expect(financas.mes()).toBe('2026-12');
  });
  it('descarta a resposta do pedido antigo', async () => {
    const primeiro = financas.carregarMes('2026-11');
    const pedidosAntigos = http.match(() => true);
    const segundo = financas.carregarMes('2026-12');
    const pedidosNovos = http.match(() => true);
    pedidosNovos.forEach((pedido) => pedido.flush([]));
    await segundo;
    pedidosAntigos.forEach((pedido) => pedido.flush([]));
    await primeiro;
    expect(financas.mes()).toBe('2026-12');
  });
  it('ignora o erro da resposta antiga depois que o mês novo terminou', async () => {
    const primeiro = financas.carregarMes('2026-11');
    const pedidosAntigos = http.match(() => true);
    const segundo = financas.carregarMes('2026-12');
    http
      .match(() => true)
      .filter((pedido) => !pedidosAntigos.includes(pedido))
      .forEach((pedido) => pedido.flush([]));
    await segundo;
    pedidosAntigos[0]!.flush(null, { status: 500, statusText: 'erro' });
    await primeiro;
    expect(financas.estadoDoMes()).toBe('pronto');
  });
  it('converte números recebidos como texto', async () => {
    const pronto = financas.carregarMes('2026-12');
    const pedidos = http.match(() => true);
    pedidos
      .find((pedido) => pedido.request.url.endsWith('/lancamentos'))!
      .flush([
        {
          id: 1,
          espacoId: 9,
          tipo: 'DESPESA',
          valor: '2100.00',
          data: '2026-12-01',
          categoriaId: 1,
          descricao: 'Luz',
          contaFixaId: null,
          mesDaConta: null,
          criadoEm: '',
          atualizadoEm: '',
        },
      ]);
    pedidos
      .filter((pedido) => !pedido.request.url.endsWith('/lancamentos'))
      .forEach((pedido) => pedido.flush([]));
    await pronto;
    expect(financas.lancamentos()[0]?.valor).toBe(2100);
  });
  it('recarrega o mês depois de criar lançamento', async () => {
    const carregamento = financas.carregarMes('2026-12');
    http.match(() => true).forEach((pedido) => pedido.flush([]));
    await carregamento;
    const escrita = financas.criarLancamento({
      espacoId: 9,
      tipo: 'DESPESA',
      valor: 10,
      data: '2026-12-01',
      categoriaId: 1,
      descricao: 'Café',
    });
    const pedido = http.expectOne('/api/financas/lancamentos');
    expect(pedido.request.body).toMatchObject({ descricao: 'Café' });
    pedido.flush({
      id: 1,
      espacoId: 9,
      tipo: 'DESPESA',
      valor: 10,
      data: '2026-12-01',
      categoriaId: 1,
      descricao: 'Café',
      contaFixaId: null,
      mesDaConta: null,
      criadoEm: '',
      atualizadoEm: '',
    });
    http.match(() => true).forEach((requisicao) => requisicao.flush([]));
    await escrita;
    expect(financas.mes()).toBe('2026-12');
  });
  it('envia mês e valor ao pagar conta', async () => {
    const resposta = financas.pagar(7, '2026-12', 251.3);
    const pedido = http.expectOne('/api/financas/contas-fixas/7/pagamentos');
    expect(pedido.request.body).toEqual({ mes: '2026-12', valor: 251.3 });
    pedido.flush({
      id: 1,
      espacoId: 9,
      tipo: 'DESPESA',
      valor: 251.3,
      data: '2026-12-01',
      categoriaId: 1,
      descricao: 'Luz',
      contaFixaId: 7,
      mesDaConta: '2026-12',
      criadoEm: '',
      atualizadoEm: '',
    });
    await resposta;
  });
  it('envia espaço e limites ao salvar orçamento', async () => {
    const resposta = financas.salvarOrcamento([{ categoriaId: 2, limite: 500 }]);
    const pedido = http.expectOne('/api/financas/orcamento');
    expect(pedido.request.body).toEqual({
      espacoId: 9,
      limites: [{ categoriaId: 2, limite: 500 }],
    });
    pedido.flush([]);
    await resposta;
  });
  it('envia a categoria mãe ao criar categoria', async () => {
    const resposta = financas.criarCategoria('DESPESA', 'Aluguel', 4);
    const pedido = http.expectOne('/api/financas/categorias');
    expect(pedido.request.body).toEqual({
      espacoId: 9,
      tipo: 'DESPESA',
      nome: 'Aluguel',
      maeId: 4,
    });
    pedido.flush({
      id: 1,
      espacoId: 9,
      tipo: 'DESPESA',
      maeId: 4,
      nome: 'Aluguel',
      arquivada: false,
      uso: { lancamentosNoMes: 0, contasFixas: 0, limite: null, emUso: false },
    });
    await resposta;
  });
  it('não pede de novo uma janela pronta', async () => {
    const resposta = financas.carregarContas('2026-12', '2026-12');
    http.expectOne('/api/financas/contas-fixas?espacos=9&de=2026-12&ate=2026-12').flush([]);
    await resposta;
    await financas.carregarContas('2026-12', '2026-12');
  });
  it('limpa os dados no fim da sessão', async () => {
    const carregamento = financas.carregarMes('2026-12');
    const pedidos = http.match(() => true);
    pedidos
      .find((pedido) => pedido.request.url.endsWith('/lancamentos'))!
      .flush([
        {
          id: 1,
          espacoId: 9,
          tipo: 'DESPESA',
          valor: 1,
          data: '2026-12-01',
          categoriaId: 1,
          descricao: '',
          contaFixaId: null,
          mesDaConta: null,
          criadoEm: '',
          atualizadoEm: '',
        },
      ]);
    pedidos
      .filter((pedido) => !pedido.request.url.endsWith('/lancamentos'))
      .forEach((pedido) => pedido.flush([]));
    await carregamento;
    financas.limpar();
    expect(financas.lancamentos()).toEqual([]);
    expect(financas.estadoDoMes()).toBe('vazio');
  });
  it('não recarrega depois de limpar a sessão', async () => {
    const carregamento = financas.carregarMes('2026-12');
    http.match(() => true).forEach((pedido) => pedido.flush([]));
    await carregamento;
    financas.limpar();
    await financas.recarregar();
    expect(http.match(() => true)).toHaveLength(0);
  });
  it('reconhece Pessoal na seleção tudo e trabalho', () => {
    expect(financas.pessoalNaSelecao()).toBe(true);
    ids.set([10]);
    expect(financas.pessoalNaSelecao()).toBe(false);
  });
  it('recarrega a janela de contas depois de pagar', async () => {
    const janela = financas.carregarContas('2026-12', '2026-12');
    http.expectOne('/api/financas/contas-fixas?espacos=9&de=2026-12&ate=2026-12').flush([]);
    await janela;
    const pago = financas.pagar(7, '2026-12', 10);
    http.expectOne('/api/financas/contas-fixas/7/pagamentos').flush({
      id: 1,
      espacoId: 9,
      tipo: 'DESPESA',
      valor: 10,
      data: '2026-12-10',
      categoriaId: 1,
      descricao: 'Luz',
      contaFixaId: 7,
      mesDaConta: '2026-12',
      criadoEm: '',
      atualizadoEm: '',
    });
    await pago;
    await Promise.resolve();
    expect(http.match((pedido) => pedido.url === '/api/financas/contas-fixas')).toHaveLength(1);
  });
  it('recarrega o mês depois de excluir lançamento', async () => {
    const carregamento = financas.carregarMes('2026-12');
    http.match(() => true).forEach((pedido) => pedido.flush([]));
    await carregamento;
    const exclusao = financas.excluirLancamento(3);
    http.expectOne('/api/financas/lancamentos/3').flush(null);
    await exclusao;
    await Promise.resolve();
    expect(http.match((pedido) => pedido.url === '/api/financas/lancamentos')).toHaveLength(1);
  });
  it('converte o limite da categoria e o resumo recebidos como texto', async () => {
    const categorias = financas.carregarCategorias();
    http
      .expectOne((pedido) => pedido.url === '/api/financas/categorias')
      .flush([
        {
          id: 1,
          espacoId: 9,
          tipo: 'DESPESA',
          maeId: null,
          nome: 'Moradia',
          arquivada: false,
          uso: { lancamentosNoMes: 0, contasFixas: 0, limite: '500.00', emUso: true },
        },
      ]);
    await categorias;
    expect(financas.categorias()[0]?.uso.limite).toBe(500);
    const resumo = financas.carregarResumo('2026-12');
    http
      .expectOne((pedido) => pedido.url === '/api/financas/movimento')
      .flush([{ mes: '2026-12', receitas: '10.50', despesas: '2' }]);
    await resumo;
    expect(financas.movimentoDoMesAtual()).toEqual({
      mes: '2026-12',
      receitas: 10.5,
      despesas: 2,
    });
  });
  it('ignora a resposta antiga quando a janela muda', async () => {
    const primeira = financas.carregarContas('2026-11', '2026-11');
    const pedidoAntigo = http.expectOne(
      '/api/financas/contas-fixas?espacos=9&de=2026-11&ate=2026-11',
    );
    const segunda = financas.carregarContas('2026-12', '2026-12');
    const pedidoNovo = http.expectOne(
      '/api/financas/contas-fixas?espacos=9&de=2026-12&ate=2026-12',
    );
    pedidoNovo.flush([]);
    await segunda;
    pedidoAntigo.flush([]);
    await primeira;
    expect(financas.janelaDasContas()).toBe('2026-12|2026-12');
  });
  it('garante tudo sem trocar uma seleção que já inclui Pessoal', () => {
    ids.set([10]);
    expect(financas.garantirPessoal()).toBe(true);
    expect(selecionar).toHaveBeenCalledWith({ tipo: 'tudo' });
    selecionar.mockReset();
    ids.set([9]);
    expect(financas.garantirPessoal()).toBe(true);
    expect(selecionar).not.toHaveBeenCalled();
    pessoal.set(null);
    expect(financas.garantirPessoal()).toBe(false);
  });
});
