import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type {
  Categoria,
  ContaFixa,
  Lancamento,
  Limite,
  MovimentoDoMes,
} from '../../core/financas/financas';
import { FinancasService } from '../../core/financas/financas.service';
import { EspacosService } from '../../core/espacos/espacos.service';
import type { Espaco } from '../../core/espacos/espaco';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { Relogio } from '../../core/tempo/relogio';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { FinancasTela } from './financas';
import { PaineisDeFinancas } from './paineis-de-financas';

function categoria(parcial: Partial<Categoria> = {}): Categoria {
  return {
    id: 1,
    espacoId: 1,
    tipo: 'DESPESA',
    maeId: null,
    nome: 'Moradia',
    arquivada: false,
    uso: { lancamentosNoMes: 0, contasFixas: 0, limite: null, emUso: false },
    ...parcial,
  };
}
function lancamento(parcial: Partial<Lancamento> = {}): Lancamento {
  return {
    id: 1,
    espacoId: 1,
    tipo: 'DESPESA',
    valor: 100,
    data: '2026-12-10',
    categoriaId: 1,
    descricao: 'Aluguel',
    contaFixaId: null,
    mesDaConta: null,
    criadoEm: '',
    atualizadoEm: '',
    ...parcial,
  };
}
function conta(parcial: Partial<ContaFixa> = {}): ContaFixa {
  return {
    id: 7,
    espacoId: 1,
    descricao: 'Luz',
    valor: 238.4,
    valorVaria: false,
    categoriaId: 1,
    diaVencimento: 10,
    primeiroMes: '2026-12',
    ultimoMes: null,
    pagamentos: [],
    criadoEm: '',
    atualizadoEm: '',
    ...parcial,
  };
}
function criar(parametros: Record<string, string> = {}) {
  const query = new BehaviorSubject(convertToParamMap(parametros));
  const selecaoAtual = signal({ tipo: 'pessoal' });
  const ids = signal<readonly number[] | null>([1]);
  const pessoal = signal<Espaco | null>({
    id: 1,
    tipo: 'PESSOAL',
    nome: 'Pessoal',
    cor: '#7c5cff',
    arquivado: false,
  } satisfies Espaco);
  const categorias = signal<readonly Categoria[]>([
    categoria(),
    categoria({ id: 2, maeId: 1, nome: 'Aluguel' }),
  ]);
  const lancamentos = signal<readonly Lancamento[]>([]);
  const contas = signal<readonly ContaFixa[]>([]);
  const limites = signal<readonly Limite[]>([]);
  const movimento12 = signal<readonly MovimentoDoMes[]>([]);
  const mes = signal<string | null>('2026-12');
  const estadoDoMes = signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto');
  const pessoalNaSelecao = computed(() => !!pessoal() && !!ids() && ids()!.includes(pessoal()!.id));
  const selecionar = vi.fn((valor: { tipo: 'pessoal' | 'tudo' }) => {
    selecaoAtual.set(valor);
    ids.set(valor.tipo === 'pessoal' ? [1] : [1, 2]);
  });
  const garantirPessoal = vi.fn(() => {
    if (!pessoal() || !ids()) return false;
    if (!pessoalNaSelecao()) selecionar({ tipo: 'tudo' });
    return true;
  });
  const financas = {
    categorias,
    lancamentos,
    contas,
    limites,
    movimento12,
    mes,
    estadoDoMes,
    pessoalNaSelecao,
    carregarMes: vi.fn(),
    carregarCategorias: vi.fn(),
    recarregar: vi.fn(),
    garantirPessoal,
  };
  const abrirLancamento = vi.fn();
  const abrirConta = vi.fn();
  const paineis = {
    abrirLancamento,
    abrirConta,
    abrirNovoLancamento: vi.fn(),
    abrirNovaConta: vi.fn(),
    abrirOrcamento: vi.fn(),
    abrirPagamento: vi.fn(),
  };
  const navegar = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    imports: [FinancasTela],
    providers: [
      { provide: FinancasService, useValue: financas },
      {
        provide: EspacosService,
        useValue: { pessoal, espacos: computed(() => (pessoal() ? [pessoal()!] : [])) },
      },
      {
        provide: SelecaoDeEspaco,
        useValue: { idsSelecionados: ids, selecao: selecaoAtual, selecionar },
      },
      { provide: PaineisDeFinancas, useValue: paineis },
      { provide: Relogio, useValue: { agora: signal(new Date('2026-12-10T15:00:00Z')) } },
      { provide: ActivatedRoute, useValue: { queryParamMap: query } },
      { provide: Router, useValue: { navigate: navegar } },
      { provide: AvisoRapido, useValue: { mostrar: vi.fn() } },
    ],
  });
  const fixture = TestBed.createComponent(FinancasTela);
  fixture.detectChanges();
  return {
    fixture,
    query,
    ids,
    selecaoAtual,
    pessoal,
    categorias,
    lancamentos,
    contas,
    limites,
    movimento12,
    mes,
    estadoDoMes,
    financas,
    selecionar,
    paineis,
    navegar,
  };
}

describe('FinancasTela', () => {
  it('explica que finanças ficam no Pessoal e oferece selecioná-lo', () => {
    const c = criar();
    c.ids.set([2]);
    c.fixture.detectChanges();
    expect(c.fixture.nativeElement.textContent).toContain('Finanças ficam no Pessoal');
    expect(c.fixture.nativeElement.textContent).toContain('Os trabalhos não têm finanças.');
    (c.fixture.nativeElement.querySelector('.bloco button') as HTMLButtonElement).click();
    expect(c.selecionar).toHaveBeenCalledWith({ tipo: 'pessoal' });
  });
  it('mostra os quatro números do mês', () => {
    const c = criar();
    c.lancamentos.set([
      lancamento({ tipo: 'RECEITA', valor: 1000 }),
      lancamento({ id: 2, valor: 250 }),
    ]);
    c.contas.set([
      conta({ valor: 100 }),
      conta({
        id: 8,
        valor: 300,
        pagamentos: [{ mes: '2026-12', lancamentoId: 3, valor: 300, data: '2026-12-10' }],
      }),
    ]);
    c.fixture.detectChanges();
    expect(c.fixture.nativeElement.querySelectorAll('.numeros .num')).toHaveLength(4);
    expect(c.fixture.nativeElement.textContent).toContain('R$ 1.000,00');
    expect(c.fixture.nativeElement.querySelectorAll('.numeros .num')[2].textContent).toContain(
      'R$ 100,00',
    );
  });
  it('mostra resultado negativo com sinal menos matemático', () => {
    const c = criar();
    c.lancamentos.set([lancamento({ valor: 250 })]);
    c.fixture.detectChanges();
    expect(c.fixture.nativeElement.querySelector('.num.res')?.textContent).toContain('−R$ 250,00');
  });
  it('agrupa despesas na mãe e as ordena no gráfico de categorias', () => {
    const c = criar();
    c.lancamentos.set([
      lancamento({ categoriaId: 2, valor: 300 }),
      lancamento({ id: 2, categoriaId: 1, valor: 100 }),
      lancamento({ id: 3, categoriaId: 3, valor: 50 }),
    ]);
    c.fixture.detectChanges();
    const barras = c.fixture.nativeElement.querySelector('app-barras-com-tabela') as HTMLElement;
    expect(barras.textContent).toContain('Moradia');
    expect(barras.textContent).toContain('R$ 400,00');
    expect((barras.querySelector('.r span') as HTMLElement).textContent).toContain('Moradia');
  });
  it('mostra o vazio de despesas', () =>
    expect(criar().fixture.nativeElement.textContent).toContain('Sem despesas no mês.'));
  it('lista contas do mês com não pagas primeiro', () => {
    const c = criar();
    c.contas.set([
      conta({
        id: 8,
        diaVencimento: 20,
        pagamentos: [{ mes: '2026-12', lancamentoId: 1, valor: 20, data: '2026-12-20' }],
      }),
      conta({ id: 7, diaVencimento: 10 }),
    ]);
    c.fixture.detectChanges();
    const linhas = c.fixture.nativeElement.querySelectorAll('app-conta-linha');
    expect(linhas).toHaveLength(2);
    expect(linhas[0].textContent).toContain('Luz');
    expect(linhas[0].querySelector('.linha.e-pessoal .chip i')).not.toBeNull();
    expect(linhas[0].textContent).toContain('Pessoal');
  });
  it('mostra contas que começam depois', () => {
    const c = criar();
    c.contas.set([
      conta({ id: 8, descricao: 'Academia', primeiroMes: '2027-01', diaVencimento: 3 }),
    ]);
    c.fixture.detectChanges();
    expect(c.fixture.nativeElement.textContent).toContain('Começam depois:');
    expect(c.fixture.nativeElement.textContent).toContain('Academia');
    expect(c.fixture.nativeElement.textContent).toContain('03/01');
  });
  it('marca orçamento acima do limite sem classe estouro', () => {
    const c = criar();
    c.limites.set([{ categoriaId: 1, espacoId: 1, limite: 120 }]);
    c.lancamentos.set([lancamento({ valor: 150 })]);
    c.fixture.detectChanges();
    const orcamento = c.fixture.nativeElement.querySelectorAll(
      'app-barras-com-tabela',
    )[1] as HTMLElement;
    expect(orcamento.querySelector('.acima')).not.toBeNull();
    expect(orcamento.querySelector('.estouro')).toBeNull();
    expect(orcamento.textContent).toContain('R$ 120,00');
  });
  it('navega para o mês anterior', () => {
    const c = criar();
    (
      c.fixture.nativeElement.querySelector('[aria-label="Mês anterior"]') as HTMLButtonElement
    ).click();
    expect(c.navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { mes: '2026-11' } }),
    );
  });
  it('desabilita as setas nos limites de mês', () => {
    const c = criar({ mes: '2000-01' });
    c.fixture.detectChanges();
    expect(
      (c.fixture.nativeElement.querySelector('[aria-label="Mês anterior"]') as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    c.query.next(convertToParamMap({ mes: '2027-12' }));
    c.fixture.detectChanges();
    expect(
      (c.fixture.nativeElement.querySelector('[aria-label="Próximo mês"]') as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
  it('troca mês inválido pelo atual', () =>
    expect(criar({ mes: '2026-13' }).fixture.componentInstance.mes()).toBe('2026-12'));
  it('troca mês além de doze meses à frente pelo atual', () =>
    expect(criar({ mes: '2028-12' }).fixture.componentInstance.mes()).toBe('2026-12'));
  it('recarrega os dados quando a query troca o mes', () => {
    const c = criar({ mes: '2026-12' });
    c.financas.carregarMes.mockClear();
    c.query.next(convertToParamMap({ mes: '2026-11' }));
    c.fixture.detectChanges();
    TestBed.tick();
    expect(c.financas.carregarMes).toHaveBeenCalledWith('2026-11');
  });
  it('separa as contas futuras sem espaco antes da virgula', () => {
    const c = criar();
    c.contas.set([
      conta({ id: 7, descricao: 'Luz', primeiroMes: '2027-01', diaVencimento: 10 }),
      conta({ id: 8, descricao: '\u00c1gua', primeiroMes: '2027-01', diaVencimento: 12 }),
    ]);
    c.fixture.detectChanges();
    const texto = (c.fixture.nativeElement.querySelector('.prox-c') as HTMLElement)
      .textContent!.replace(/\s+/gu, ' ')
      .trim();
    expect(texto).toBe('Come\u00e7am depois: Luz em 10/01, \u00c1gua em 12/01.');
  });
  it('mostra valores com sinal e categoria completa na tabela', () => {
    const c = criar();
    c.lancamentos.set([
      lancamento({ tipo: 'RECEITA', valor: 1000 }),
      lancamento({ id: 2, categoriaId: 2, valor: 25 }),
    ]);
    c.fixture.detectChanges();
    const tabela = c.fixture.nativeElement.querySelector('table.stack') as HTMLElement;
    expect(tabela.textContent).toContain('+R$ 1.000,00');
    expect(tabela.textContent).toContain('−R$ 25,00');
    expect(tabela.textContent).toContain('Moradia › Aluguel');
    expect(tabela.querySelector('td.v.pos')).not.toBeNull();
  });
  it('abre lançamento da query com mês pronto e limpa a URL', () => {
    const c = criar({ lancamento: '5' });
    c.fixture.detectChanges();
    expect(c.paineis.abrirLancamento).toHaveBeenCalledWith(5);
    expect(c.navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { lancamento: null, conta: null }, replaceUrl: true }),
    );
  });
  it('não abre o painel enquanto o mês carregado ainda é outro', () => {
    const c = criar({ mes: '2026-11', lancamento: '5' });
    c.mes.set('2026-12');
    c.estadoDoMes.set('pronto');
    c.fixture.detectChanges();
    TestBed.tick();
    expect(c.paineis.abrirLancamento).not.toHaveBeenCalled();
  });
  it('mostra erro e tenta carregar de novo', () => {
    const c = criar();
    c.estadoDoMes.set('erro');
    c.fixture.detectChanges();
    expect(c.fixture.nativeElement.textContent).toContain('Não foi possível carregar as finanças.');
    ([...c.fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[])
      .find((botao) => botao.textContent?.includes('Tentar de novo'))
      ?.click();
    expect(c.financas.recarregar).toHaveBeenCalledOnce();
  });
  it('navega para categorias em Configuração', () => {
    const c = criar();
    c.fixture.componentInstance.irParaCategorias();
    expect(c.navegar).toHaveBeenCalledWith(['/configuracao'], {
      queryParams: { secao: 'categorias' },
    });
  });
  it('calcula larguras proporcionais à maior despesa', () => {
    const c = criar();
    c.lancamentos.set([
      lancamento({ valor: 200 }),
      lancamento({ id: 2, categoriaId: 3, valor: 50 }),
    ]);
    c.categorias.set([categoria(), categoria({ id: 3, nome: 'Lazer' })]);
    c.fixture.detectChanges();
    expect(
      Array.from(
        c.fixture.nativeElement.querySelectorAll(
          'app-barras-com-tabela .t i',
        ) as NodeListOf<HTMLElement>,
      ).map((barra) => barra.style.width),
    ).toEqual(['100%', '25%']);
  });
  it('garante Pessoal uma vez antes de abrir lançamento da query', () => {
    const c = criar();
    c.ids.set([2]);
    c.mes.set('2026-11');
    c.query.next(convertToParamMap({ mes: '2026-11', lancamento: '5' }));
    c.fixture.detectChanges();
    expect(c.financas.garantirPessoal).toHaveBeenCalledTimes(1);
    expect(c.paineis.abrirLancamento).toHaveBeenCalledWith(5);
  });
  it('abre conta da query quando Tudo já inclui Pessoal', () => {
    const c = criar({ conta: '7' });
    c.selecaoAtual.set({ tipo: 'tudo' });
    c.ids.set([1, 2]);
    c.fixture.detectChanges();
    expect(c.paineis.abrirConta).toHaveBeenCalledWith(7);
    expect(c.selecionar).not.toHaveBeenCalled();
  });
  it('cancela pedido se a seleção deixa Pessoal durante o carregamento', () => {
    const c = criar();
    c.estadoDoMes.set('carregando');
    c.ids.set([2]);
    c.query.next(convertToParamMap({ lancamento: '5' }));
    c.fixture.detectChanges();
    c.selecaoAtual.set({ tipo: 'trabalho' });
    c.ids.set([2]);
    c.estadoDoMes.set('pronto');
    c.fixture.detectChanges();
    expect(c.paineis.abrirLancamento).not.toHaveBeenCalled();
    expect(c.navegar).toHaveBeenCalledWith([], expect.objectContaining({ replaceUrl: true }));
  });
  it('espera espaços carregarem antes de garantir Pessoal e abrir o pedido', () => {
    const c = criar();
    c.pessoal.set(null);
    c.ids.set(null);
    c.query.next(convertToParamMap({ lancamento: '5' }));
    c.fixture.detectChanges();
    expect(c.paineis.abrirLancamento).not.toHaveBeenCalled();
    c.financas.carregarMes.mockClear();
    c.financas.carregarCategorias.mockClear();
    c.pessoal.set({
      id: 1,
      tipo: 'PESSOAL',
      nome: 'Pessoal',
      cor: '#7c5cff',
      arquivado: false,
    } satisfies Espaco);
    c.ids.set([2]);
    c.fixture.detectChanges();
    expect(c.financas.garantirPessoal).toHaveBeenCalled();
    expect(c.financas.carregarMes).toHaveBeenCalledWith('2026-12');
    expect(c.financas.carregarCategorias).toHaveBeenCalledOnce();
  });
});
