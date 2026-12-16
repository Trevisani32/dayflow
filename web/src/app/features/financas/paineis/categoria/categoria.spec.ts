import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { describe, expect, it, vi } from 'vitest';
import type { Categoria } from '../../../../core/financas/financas';
import { FinancasService } from '../../../../core/financas/financas.service';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { CategoriaPainel } from './categoria';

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
function criar(
  dados: { id?: number; tipo?: 'DESPESA' | 'RECEITA' } = {},
  itens: readonly Categoria[] = [categoria()],
) {
  const categorias = signal(itens);
  const fechar = vi.fn();
  const aviso = { mostrar: vi.fn() };
  const financas = {
    categorias,
    criarCategoria: vi.fn().mockResolvedValue(categoria({ id: 9, nome: 'Feira' })),
    renomearCategoria: vi.fn().mockResolvedValue(categoria()),
    arquivarCategoria: vi.fn().mockResolvedValue(categoria({ arquivada: true })),
    reativarCategoria: vi.fn().mockResolvedValue(categoria()),
    excluirCategoria: vi.fn().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    imports: [CategoriaPainel],
    providers: [
      { provide: DADOS_DO_PAINEL, useValue: dados },
      { provide: MatDialogRef, useValue: { close: fechar } },
      { provide: FinancasService, useValue: financas },
      { provide: AvisoRapido, useValue: aviso },
    ],
  });
  const fixture = TestBed.createComponent(CategoriaPainel);
  fixture.detectChanges();
  return { fixture, financas, fechar, aviso };
}
describe('CategoriaPainel', () => {
  it('changes parent options when selecting revenue', () => {
    const { fixture } = criar({ tipo: 'DESPESA' }, [
      categoria(),
      categoria({ id: 2, tipo: 'RECEITA', nome: 'Sal\u00e1rio' }),
    ]);
    (fixture.nativeElement.querySelector('input[value="RECEITA"]') as HTMLInputElement).click();
    fixture.detectChanges();
    const opcoes = Array.from(
      fixture.nativeElement.querySelectorAll(
        '#categoria-mae option',
      ) as NodeListOf<HTMLOptionElement>,
    ).map((opcao) => opcao.textContent?.trim());
    expect(opcoes).toContain('Sal\u00e1rio');
    expect(opcoes).not.toContain('Moradia');
  });
  it('describes fixed-account and budget use', () => {
    const { fixture } = criar({ id: 1 }, [
      categoria({ uso: { lancamentosNoMes: 0, contasFixas: 1, limite: 500, emUso: true } }),
    ]);
    expect(fixture.nativeElement.textContent.replace(/\s+/gu, ' ')).toContain(
      'usada em 1 conta fixa, o or\u00e7amento.',
    );
  });
  it('shows the rename and archive explanations', () => {
    const { fixture } = criar({ id: 1 });
    expect(fixture.nativeElement.textContent).toContain('Renomear muda o nome em todos os lan');
    expect(fixture.nativeElement.textContent).toContain('Arquivada, ela some das op');
  });
  it('keeps the panel open when archive and deletion fail', async () => {
    const contexto = criar({ id: 1 });
    contexto.financas.arquivarCategoria.mockRejectedValueOnce(
      new HttpErrorResponse({ error: { detail: 'archive failed' } }),
    );
    await expect(contexto.fixture.componentInstance.arquivar()).resolves.toBeUndefined();
    contexto.fixture.detectChanges();
    expect(contexto.fechar).not.toHaveBeenCalled();
    expect(contexto.fixture.nativeElement.textContent).toContain('archive failed');
    contexto.financas.excluirCategoria.mockRejectedValueOnce(
      new HttpErrorResponse({ error: { detail: 'deletion failed' } }),
    );
    await expect(contexto.fixture.componentInstance.excluir()).resolves.toBeUndefined();
    contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).toContain('deletion failed');
  });
  it('abre nova categoria com o tipo recebido', () => {
    const { fixture } = criar({ tipo: 'RECEITA' });
    expect(fixture.nativeElement.textContent).toContain('Nova categoria');
    expect(fixture.componentInstance.formulario.controls.tipo.value).toBe('RECEITA');
  });
  it('desabilita rádios ao escolher mãe e envia maeId', async () => {
    const { fixture, financas } = criar();
    fixture.componentInstance.formulario.patchValue({ nome: 'Aluguel', maeId: 1 });
    fixture.componentInstance.aoTrocarMae();
    fixture.detectChanges();
    expect(
      (fixture.nativeElement.querySelector('input[type="radio"]') as HTMLInputElement).disabled,
    ).toBe(true);
    await fixture.componentInstance.salvar();
    expect(financas.criarCategoria).toHaveBeenCalledWith('DESPESA', 'Aluguel', 1);
  });
  it('avisa a categoria criada', async () => {
    const { fixture, aviso } = criar();
    fixture.componentInstance.formulario.controls.nome.setValue('Feira');
    await fixture.componentInstance.salvar();
    expect(aviso.mostrar).toHaveBeenCalledWith('Categoria Feira criada.');
  });
  it('envia uma categoria por clique rápido', () => {
    const { fixture, financas } = criar();
    fixture.componentInstance.formulario.controls.nome.setValue('Feira');
    financas.criarCategoria.mockImplementationOnce(() => new Promise(() => undefined));
    void fixture.componentInstance.salvar();
    void fixture.componentInstance.salvar();
    expect(financas.criarCategoria).toHaveBeenCalledOnce();
  });
  it('mostra uso, nome e Arquivar na categoria ativa', () => {
    const { fixture } = criar({ id: 1 }, [
      categoria({ uso: { lancamentosNoMes: 2, contasFixas: 0, limite: null, emUso: true } }),
    ]);
    expect(fixture.nativeElement.textContent).toContain('usada em 2 lançamentos no mês');
    expect(fixture.nativeElement.querySelector('#categoria-nome')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Arquivar');
  });
  it('mostra arquivada sem formulário e com Reativar', () => {
    const { fixture } = criar({ id: 1 }, [categoria({ arquivada: true })]);
    expect(fixture.nativeElement.textContent).toContain('Categoria arquivada');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Reativar');
  });
  it('esconde excluir quando há uso e explica a regra', () => {
    const { fixture } = criar({ id: 1 }, [
      categoria({ uso: { lancamentosNoMes: 1, contasFixas: 0, limite: null, emUso: true } }),
    ]);
    expect(fixture.nativeElement.textContent).not.toContain('Excluir categoria');
    expect(fixture.nativeElement.textContent).toContain('não pode ter lançamentos');
  });
  it('oferece excluir sem uso', () =>
    expect(criar({ id: 1 }).fixture.nativeElement.textContent).toContain('Excluir categoria'));
  it('liga NOME_REPETIDO ao campo Nome', async () => {
    const { fixture, financas } = criar();
    fixture.componentInstance.formulario.controls.nome.setValue('Mercado');
    financas.criarCategoria.mockRejectedValueOnce(
      new HttpErrorResponse({ error: { campos: { nome: 'Já existe uma categoria.' } } }),
    );
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Já existe uma categoria.');
  });
  it('renomeia com o nome limpo, fecha e avisa', async () => {
    const { fixture, financas, fechar, aviso } = criar({ id: 1 });
    fixture.componentInstance.formulario.controls.nome.setValue('  Casa  ');
    await fixture.componentInstance.salvar();
    expect(financas.renomearCategoria).toHaveBeenCalledWith(1, 'Casa');
    expect(fechar).toHaveBeenCalledOnce();
    expect(aviso.mostrar).toHaveBeenCalledWith('Categoria salva.');
  });
  it('mantém o painel aberto e mostra erro ao reativar mãe arquivada', async () => {
    const { fixture, financas, fechar } = criar({ id: 1 }, [categoria({ arquivada: true })]);
    financas.reativarCategoria.mockRejectedValueOnce(
      new HttpErrorResponse({ error: { detail: 'A categoria mãe está arquivada.' } }),
    );
    await fixture.componentInstance.reativar();
    fixture.detectChanges();
    expect(fechar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('A categoria mãe está arquivada.');
  });
});
