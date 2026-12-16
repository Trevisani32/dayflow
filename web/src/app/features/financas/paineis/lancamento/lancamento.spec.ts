import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import type { Categoria, Lancamento } from '../../../../core/financas/financas';
import { FinancasService } from '../../../../core/financas/financas.service';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { Relogio } from '../../../../core/tempo/relogio';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { LancamentoPainel } from './lancamento';

const categorias = signal<readonly Categoria[]>([
  {
    id: 1,
    espacoId: 1,
    tipo: 'DESPESA',
    maeId: null,
    nome: 'Moradia',
    arquivada: false,
    uso: { lancamentosNoMes: 0, contasFixas: 0, limite: null, emUso: false },
  },
  {
    id: 2,
    espacoId: 1,
    tipo: 'DESPESA',
    maeId: null,
    nome: 'Mercado',
    arquivada: false,
    uso: { lancamentosNoMes: 0, contasFixas: 0, limite: null, emUso: false },
  },
  {
    id: 3,
    espacoId: 1,
    tipo: 'RECEITA',
    maeId: null,
    nome: 'Salário',
    arquivada: false,
    uso: { lancamentosNoMes: 0, contasFixas: 0, limite: null, emUso: false },
  },
]);
function lancamento(parcial: Partial<Lancamento> = {}): Lancamento {
  return {
    id: 9,
    espacoId: 1,
    tipo: 'DESPESA',
    valor: 120,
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
function criar(dados: { id?: number; mes?: string } = {}, itens: readonly Lancamento[] = []) {
  const lancamentos = signal(itens);
  const fechar = vi.fn();
  const navegar = vi.fn().mockResolvedValue(true);
  const aviso = { mostrar: vi.fn() };
  const financas = {
    categorias,
    lancamentos,
    criarLancamento: vi.fn().mockResolvedValue(lancamento()),
    editarLancamento: vi.fn().mockResolvedValue(lancamento()),
    excluirLancamento: vi.fn().mockResolvedValue(undefined),
    criarCategoria: vi.fn().mockResolvedValue(categorias()[1]),
    obterLancamento: vi.fn().mockResolvedValue(lancamento()),
    garantirPessoal: vi.fn().mockReturnValue(true),
    garantirCategorias: vi.fn().mockImplementation(async () => {
      if (!categorias().length) categorias.set(todasAsCategorias);
    }),
  };
  TestBed.configureTestingModule({
    imports: [LancamentoPainel],
    providers: [
      { provide: DADOS_DO_PAINEL, useValue: dados },
      { provide: MatDialogRef, useValue: { close: fechar } },
      { provide: Router, useValue: { navigate: navegar } },
      { provide: Relogio, useValue: { agora: signal(new Date('2026-12-10T15:00:00Z')) } },
      { provide: FinancasService, useValue: financas },
      { provide: EspacosService, useValue: { pessoal: () => ({ id: 1 }) } },
      { provide: AvisoRapido, useValue: aviso },
    ],
  });
  const fixture = TestBed.createComponent(LancamentoPainel);
  fixture.detectChanges();
  return { fixture, financas, fechar, navegar, aviso };
}
function preencher(
  fixture: ComponentFixture<LancamentoPainel>,
  valores: Partial<{
    descricao: string;
    valor: string;
    categoriaId: number | 'nova';
    data: string;
  }> = {},
) {
  fixture.componentInstance.formulario.patchValue({
    descricao: 'Mercado',
    valor: '7.900,50',
    categoriaId: 2,
    data: '2026-12-10',
    ...valores,
  });
  fixture.detectChanges();
}

const todasAsCategorias = categorias();

describe('LancamentoPainel', () => {
  it('loads the categories when opened before they were loaded', async () => {
    categorias.set([]);
    try {
      const { fixture, financas } = criar();
      expect(fixture.componentInstance.formulario.controls.categoriaId.value).toBeNull();
      await fixture.whenStable();
      expect(financas.garantirCategorias).toHaveBeenCalledOnce();
      expect(fixture.componentInstance.formulario.controls.categoriaId.value).toBe(
        fixture.componentInstance.opcoes()[0].id,
      );
    } finally {
      categorias.set(todasAsCategorias);
    }
  });
  it('offers revenue categories when editing revenue', () => {
    const { fixture } = criar({ id: 9 }, [lancamento({ tipo: 'RECEITA', categoriaId: 3 })]);
    const opcoes = Array.from(
      fixture.nativeElement.querySelectorAll(
        '#lancamento-categoria option',
      ) as NodeListOf<HTMLOptionElement>,
    ).map((opcao) => opcao.textContent?.trim());
    expect(opcoes).toContain('Sal\u00e1rio');
    expect(opcoes).not.toContain('Moradia');
  });
  it('keeps the panel open when creating a category fails', async () => {
    const { fixture, financas, fechar } = criar();
    preencher(fixture, { categoriaId: 'nova' });
    fixture.componentInstance.formulario.controls.novaCategoria.setValue('Feira');
    financas.criarCategoria.mockRejectedValueOnce(
      new HttpErrorResponse({ error: { detail: 'already exists' } }),
    );
    await expect(fixture.componentInstance.salvar()).resolves.toBeUndefined();
    fixture.detectChanges();
    expect(fechar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('already exists');
  });
  it('keeps the panel open when deleting fails', async () => {
    const { fixture, financas, fechar } = criar({ id: 9 }, [lancamento()]);
    financas.excluirLancamento.mockRejectedValueOnce(
      new HttpErrorResponse({ error: { detail: 'delete failed' } }),
    );
    await expect(fixture.componentInstance.excluir()).resolves.toBeUndefined();
    fixture.detectChanges();
    expect(fechar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('delete failed');
  });
  it('marks every invalid field with aria-invalid', async () => {
    const { fixture } = criar();
    preencher(fixture, { descricao: '', valor: 'abc' });
    fixture.componentInstance.formulario.controls.categoriaId.setValue(null);
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    for (const seletor of ['#lancamento-descricao', '#lancamento-valor', '#lancamento-categoria'])
      expect(
        (fixture.nativeElement.querySelector(seletor) as HTMLElement).getAttribute('aria-invalid'),
      ).toBe('true');
  });
  it('places the payment explanation before the form', () => {
    const { fixture } = criar({ id: 9 }, [lancamento({ contaFixaId: 7, mesDaConta: '2026-12' })]);
    const explicacao = Array.from(
      fixture.nativeElement.querySelectorAll('p.sub') as NodeListOf<HTMLElement>,
    ).find((elemento) => elemento.textContent?.includes('Pagamento de'))!;
    const formulario = fixture.nativeElement.querySelector('form')!;
    expect(
      explicacao.compareDocumentPosition(formulario) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
  it('abre novo lançamento com hoje, despesa e Lançar', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.textContent).toContain('Novo lançamento');
    expect(fixture.componentInstance.formulario.controls.data.value).toBe('2026-12-10');
    expect(fixture.componentInstance.tipo()).toBe('DESPESA');
    expect(fixture.nativeElement.textContent).toContain('Lançar');
  });
  it('inicia no primeiro dia quando o mês pedido não é o atual', () =>
    expect(criar({ mes: '2026-11' }).fixture.componentInstance.formulario.controls.data.value).toBe(
      '2026-11-01',
    ));
  it('envia criação com Pessoal e converte valor brasileiro', async () => {
    const { fixture, financas } = criar();
    preencher(fixture);
    await fixture.componentInstance.salvar();
    expect(financas.criarLancamento).toHaveBeenCalledWith(
      expect.objectContaining({ espacoId: 1, valor: 7900.5 }),
    );
  });
  it('recusa valor inválido sem criar lançamento', async () => {
    const { fixture, financas } = criar();
    preencher(fixture, { valor: 'abc' });
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Informe um valor, por exemplo 120,50');
    expect(financas.criarLancamento).not.toHaveBeenCalled();
  });
  it('troca para receita e limpa categoria de despesa', () => {
    const { fixture } = criar();
    preencher(fixture, { categoriaId: 1 });
    fixture.componentInstance.formulario.controls.tipo.setValue('RECEITA');
    fixture.componentInstance.aoTrocarTipo();
    fixture.detectChanges();
    expect(fixture.componentInstance.formulario.controls.categoriaId.value).toBeNull();
    expect(fixture.nativeElement.querySelector('#lancamento-categoria')?.textContent).toContain(
      'Salário',
    );
    expect(fixture.nativeElement.querySelector('#lancamento-categoria')?.textContent).not.toContain(
      'Mercado',
    );
  });
  it('deixa Nova categoria por último e foca seu campo', async () => {
    const { fixture } = criar();
    const opcoes = fixture.nativeElement.querySelectorAll('#lancamento-categoria option');
    expect(opcoes[opcoes.length - 1].textContent).toContain('+ Nova categoria');
    fixture.componentInstance.formulario.controls.categoriaId.setValue('nova');
    fixture.componentInstance.aoTrocarCategoria();
    fixture.detectChanges();
    await Promise.resolve();
    expect(document.activeElement?.id).toBe('lancamento-nova-categoria');
  });
  it('reaproveita a categoria existente ao criar nova com o mesmo nome', async () => {
    const { fixture, financas } = criar();
    preencher(fixture, { categoriaId: 'nova' });
    fixture.componentInstance.formulario.controls.novaCategoria.setValue('mercado');
    await fixture.componentInstance.salvar();
    expect(financas.criarCategoria).not.toHaveBeenCalled();
    expect(financas.criarLancamento).toHaveBeenCalledWith(
      expect.objectContaining({ categoriaId: 2 }),
    );
  });
  it('cria categoria nova e usa seu id', async () => {
    const { fixture, financas } = criar();
    financas.criarCategoria.mockResolvedValueOnce({ ...categorias()[1], id: 8, nome: 'Feira' });
    preencher(fixture, { categoriaId: 'nova' });
    fixture.componentInstance.formulario.controls.novaCategoria.setValue('Feira');
    await fixture.componentInstance.salvar();
    expect(financas.criarCategoria).toHaveBeenCalledWith('DESPESA', 'Feira', null);
    expect(financas.criarLancamento).toHaveBeenCalledWith(
      expect.objectContaining({ categoriaId: 8 }),
    );
  });
  it('fecha antes de navegar e avisa depois da criação', async () => {
    const ordem: string[] = [];
    const contexto = criar();
    contexto.fechar.mockImplementation(() => ordem.push('close'));
    contexto.financas.garantirPessoal.mockImplementation(() => ordem.push('pessoal'));
    contexto.navegar.mockImplementation(() => {
      ordem.push('navigate');
      return Promise.resolve(true);
    });
    contexto.aviso.mostrar.mockImplementation(() => ordem.push('aviso'));
    preencher(contexto.fixture);
    await contexto.fixture.componentInstance.salvar();
    expect(ordem).toEqual(['close', 'pessoal', 'navigate', 'aviso']);
  });
  it('navega para o mês da data escolhida na criação', async () => {
    const { fixture, navegar } = criar({ mes: '2026-12' });
    preencher(fixture, { data: '2026-10-05' });
    await fixture.componentInstance.salvar();
    expect(navegar).toHaveBeenCalledWith(['/financas'], { queryParams: { mes: '2026-10' } });
  });
  it('mostra editar, salvar e excluir para lançamento existente', () => {
    const { fixture } = criar({ id: 9 }, [lancamento()]);
    expect(fixture.nativeElement.textContent).toContain('Editar lançamento');
    expect(fixture.nativeElement.textContent).toContain('Salvar');
    expect(fixture.nativeElement.textContent).toContain('Excluir lançamento');
  });
  it.each([
    [175.5, '175,50'],
    [32.4, '32,40'],
  ])('formata %d com duas casas ao editar', (valor, esperado) => {
    const { fixture } = criar({ id: 9 }, [lancamento({ valor })]);
    expect(fixture.componentInstance.formulario.controls.valor.value).toBe(esperado);
  });
  it('fecha o painel depois de editar e excluir', async () => {
    const { fixture, fechar } = criar({ id: 9 }, [lancamento()]);
    preencher(fixture);
    await fixture.componentInstance.salvar();
    await fixture.componentInstance.excluir();
    expect(fechar).toHaveBeenCalledTimes(2);
  });
  it('descreve pagamento e bloqueia seu tipo', () => {
    const { fixture } = criar({ id: 9 }, [lancamento({ contaFixaId: 7, mesDaConta: '2026-12' })]);
    expect(fixture.nativeElement.textContent).toContain(
      'Pagamento de Aluguel em dezembro de 2026.',
    );
    expect(
      (fixture.nativeElement.querySelector('#lancamento-tipo') as HTMLSelectElement).disabled,
    ).toBe(true);
  });
  it('liga erro da API ao campo e erro geral ao alerta', async () => {
    const contexto = criar();
    preencher(contexto.fixture);
    contexto.financas.criarLancamento.mockRejectedValueOnce(
      new HttpErrorResponse({ error: { campos: { valor: 'Valor inválido' } } }),
    );
    await contexto.fixture.componentInstance.salvar();
    contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).toContain('Valor inválido');
    contexto.financas.criarLancamento.mockRejectedValueOnce(
      new HttpErrorResponse({ error: { detail: 'Falha geral' } }),
    );
    await contexto.fixture.componentInstance.salvar();
    contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.querySelector('app-alerta')?.textContent).toContain(
      'Falha geral',
    );
  });
  it('não renderiza alerta vazio', () =>
    expect(criar().fixture.nativeElement.querySelector('app-alerta')).toBeNull());
  it('mantém a categoria arquivada atual na edição', () => {
    categorias.set([
      ...categorias(),
      {
        id: 6,
        espacoId: 1,
        tipo: 'DESPESA',
        maeId: null,
        nome: 'Antiga',
        arquivada: true,
        uso: { lancamentosNoMes: 0, contasFixas: 0, limite: null, emUso: false },
      },
    ]);
    const { fixture } = criar({ id: 9 }, [lancamento({ categoriaId: 6 })]);
    expect(fixture.nativeElement.querySelector('#lancamento-categoria')?.textContent).toContain(
      'Antiga',
    );
    categorias.set(categorias().filter((categoria) => categoria.id !== 6));
  });
  it('garante Pessoal entre fechar e navegar quando a seleção era Trabalho', async () => {
    const ordem: string[] = [];
    const contexto = criar();
    contexto.fechar.mockImplementation(() => ordem.push('close'));
    contexto.financas.garantirPessoal.mockImplementation(() => ordem.push('pessoal'));
    contexto.navegar.mockImplementation(() => {
      ordem.push('navigate');
      return Promise.resolve(true);
    });
    contexto.aviso.mostrar.mockImplementation(() => ordem.push('aviso'));
    preencher(contexto.fixture);
    await contexto.fixture.componentInstance.salvar();
    expect(ordem).toEqual(['close', 'pessoal', 'navigate', 'aviso']);
  });
  it('limita a data de pagamento ao mês da conta e mostra erro do campo', async () => {
    const contexto = criar({ id: 9 }, [lancamento({ contaFixaId: 7, mesDaConta: '2026-02' })]);
    const data = contexto.fixture.nativeElement.querySelector(
      '#lancamento-data',
    ) as HTMLInputElement;
    expect([data.min, data.max]).toEqual(['2026-02-01', '2026-02-28']);
    preencher(contexto.fixture);
    contexto.financas.editarLancamento.mockRejectedValueOnce(
      new HttpErrorResponse({ error: { campos: { data: 'Pagamento fora do mês' } } }),
    );
    await contexto.fixture.componentInstance.salvar();
    contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).toContain('Pagamento fora do mês');
  });
});
