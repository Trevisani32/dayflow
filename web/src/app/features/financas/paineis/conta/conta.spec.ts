import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import type { Categoria, ContaFixa } from '../../../../core/financas/financas';
import { FinancasService } from '../../../../core/financas/financas.service';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { Relogio } from '../../../../core/tempo/relogio';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { ContaPainel } from './conta';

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
]);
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
function criar(dados: { id?: number } = {}, itens: readonly ContaFixa[] = []) {
  const contas = signal(itens);
  const fechar = vi.fn();
  const navegar = vi.fn().mockResolvedValue(true);
  const aviso = { mostrar: vi.fn() };
  const financas = {
    categorias,
    contas,
    contasDaJanela: signal([]),
    criarConta: vi.fn().mockResolvedValue(conta()),
    editarConta: vi.fn().mockResolvedValue(conta()),
    excluirConta: vi.fn().mockResolvedValue(undefined),
    criarCategoria: vi.fn().mockResolvedValue(categorias()[0]),
    garantirPessoal: vi.fn().mockReturnValue(true),
    garantirCategorias: vi.fn().mockImplementation(async () => {
      if (!categorias().length) categorias.set(todasAsCategorias);
    }),
  };
  TestBed.configureTestingModule({
    imports: [ContaPainel],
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
  const fixture = TestBed.createComponent(ContaPainel);
  fixture.detectChanges();
  return { fixture, financas, fechar, navegar, aviso };
}
function preencher(
  fixture: ComponentFixture<ContaPainel>,
  valores: Partial<{
    descricao: string;
    valor: string;
    diaVencimento: string;
    ultimoMes: string;
    inicio: 'ESTE_MES' | 'PROXIMO_MES';
    categoriaId: number | 'nova';
  }> = {},
) {
  fixture.componentInstance.formulario.patchValue({
    descricao: 'Luz',
    valor: '238,40',
    diaVencimento: '10',
    ultimoMes: '',
    inicio: 'ESTE_MES',
    categoriaId: 1,
    ...valores,
  });
  fixture.detectChanges();
}

const todasAsCategorias = categorias();

describe('ContaPainel', () => {
  it('carrega as categorias quando abre antes delas e marca Moradia', async () => {
    categorias.set([]);
    try {
      const { fixture, financas } = criar();
      expect(fixture.componentInstance.formulario.controls.categoriaId.value).toBeNull();
      await fixture.whenStable();
      expect(financas.garantirCategorias).toHaveBeenCalledOnce();
      expect(fixture.componentInstance.formulario.controls.categoriaId.value).toBe(1);
    } finally {
      categorias.set(todasAsCategorias);
    }
  });
  it('abre nova com Moradia e Este mês marcados', () => {
    const { fixture } = criar();
    expect(fixture.componentInstance.formulario.controls.categoriaId.value).toBe(1);
    expect(
      (fixture.nativeElement.querySelector('input[value="ESTE_MES"]') as HTMLInputElement).checked,
    ).toBe(true);
  });
  it('cria conta convertendo valor, dia e valor variável', async () => {
    const { fixture, financas } = criar();
    preencher(fixture);
    fixture.componentInstance.formulario.controls.valorVaria.setValue(true);
    await fixture.componentInstance.salvar();
    expect(financas.criarConta).toHaveBeenCalledWith(
      expect.objectContaining({ espacoId: 1, valor: 238.4, diaVencimento: 10, valorVaria: true }),
    );
  });
  it('envia último mês quando informado', async () => {
    const contexto = criar();
    preencher(contexto.fixture, { ultimoMes: '2027-03' });
    await contexto.fixture.componentInstance.salvar();
    expect(contexto.financas.criarConta).toHaveBeenCalledWith(
      expect.objectContaining({ ultimoMes: '2027-03' }),
    );
  });
  it('envia último mês nulo quando fica vazio', async () => {
    const contexto = criar();
    preencher(contexto.fixture);
    await contexto.fixture.componentInstance.salvar();
    expect(contexto.financas.criarConta).toHaveBeenCalledWith(
      expect.objectContaining({ ultimoMes: null }),
    );
  });
  it('recusa dia fora de 1 a 31 sem pedido', async () => {
    const { fixture, financas } = criar();
    preencher(fixture, { diaVencimento: '32' });
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Escolha um dia de 1 a 31.');
    expect(financas.criarConta).not.toHaveBeenCalled();
  });
  it('limpa o erro do dia quando o reenvio fica válido', async () => {
    const { fixture } = criar();
    preencher(fixture, { diaVencimento: '32' });
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Escolha um dia de 1 a 31.');
    preencher(fixture, { diaVencimento: '15' });
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Escolha um dia de 1 a 31.');
    expect(
      (fixture.nativeElement.querySelector('#conta-dia') as HTMLInputElement).getAttribute(
        'aria-invalid',
      ),
    ).toBeNull();
  });
  it('mostra o erro da API no campo Até', async () => {
    const { fixture, financas } = criar();
    preencher(fixture, { ultimoMes: '2026-11' });
    financas.criarConta.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 400,
        error: {
          detail: 'Um ou mais campos são inválidos.',
          campos: [
            {
              campo: 'ultimoMes',
              mensagem: 'O fim não pode ser antes do primeiro vencimento.',
            },
          ],
        },
      }),
    );
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'O fim não pode ser antes do primeiro vencimento.',
    );
    expect(
      (fixture.nativeElement.querySelector('#conta-ate') as HTMLInputElement).getAttribute(
        'aria-invalid',
      ),
    ).toBe('true');
  });
  it('envia uma criação de conta por clique rápido', () => {
    const { fixture, financas } = criar();
    preencher(fixture);
    financas.criarConta.mockImplementationOnce(() => new Promise(() => undefined));
    void fixture.componentInstance.salvar();
    void fixture.componentInstance.salvar();
    expect(financas.criarConta).toHaveBeenCalledOnce();
  });
  it('protege a criação da categoria em linha contra clique duplo', () => {
    const { fixture, financas } = criar();
    preencher(fixture, { categoriaId: 'nova' });
    fixture.componentInstance.formulario.controls.novaCategoria.setValue('Feira');
    financas.criarCategoria.mockImplementationOnce(() => new Promise(() => undefined));
    void fixture.componentInstance.salvar();
    void fixture.componentInstance.salvar();
    expect(financas.criarCategoria).toHaveBeenCalledOnce();
  });
  it('avisa a entrada neste mês', async () => {
    const contexto = criar();
    preencher(contexto.fixture);
    await contexto.fixture.componentInstance.salvar();
    expect(contexto.aviso.mostrar).toHaveBeenCalledWith('Luz entrou nas contas fixas do mês.');
  });
  it('avisa a entrada no próximo mês', async () => {
    const contexto = criar();
    preencher(contexto.fixture, { inicio: 'PROXIMO_MES' });
    await contexto.fixture.componentInstance.salvar();
    expect(contexto.aviso.mostrar).toHaveBeenCalledWith(
      'Luz entra nas contas a partir do próximo mês.',
    );
  });
  it('edita sem primeiro vencimento e oferece parar de repetir', () => {
    const { fixture } = criar({ id: 7 }, [conta()]);
    expect(fixture.nativeElement.textContent).not.toContain('Primeiro vencimento');
    expect(fixture.nativeElement.textContent).toContain('Parar de repetir');
  });
  it('formata o valor da edição com duas casas brasileiras', () => {
    const { fixture } = criar({ id: 7 }, [conta({ valor: 238.4 })]);
    expect(fixture.componentInstance.formulario.controls.valor.value).toBe('238,40');
  });
  it('exclui a conta e avisa que não se repete mais', async () => {
    const { fixture, financas, aviso } = criar({ id: 7 }, [conta()]);
    await fixture.componentInstance.excluir();
    expect(financas.excluirConta).toHaveBeenCalledWith(7);
    expect(aviso.mostrar).toHaveBeenCalledWith('Luz não se repete mais.');
  });
  it('usa checkbox dentro de label.chk para valor variável', () =>
    expect(
      criar().fixture.nativeElement.querySelector('label.chk input[type="checkbox"]'),
    ).not.toBeNull());
  it('fecha antes de navegar ao criar', async () => {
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
  it('fecha e avisa ao salvar uma edição', async () => {
    const { fixture, fechar, aviso } = criar({ id: 7 }, [conta()]);
    preencher(fixture);
    await fixture.componentInstance.salvar();
    expect(fechar).toHaveBeenCalledOnce();
    expect(aviso.mostrar).toHaveBeenCalledWith('Conta fixa salva.');
  });
  it('navega para o mês atual depois da criação', async () => {
    const { fixture, navegar } = criar();
    preencher(fixture);
    await fixture.componentInstance.salvar();
    expect(navegar).toHaveBeenCalledWith(['/financas'], { queryParams: { mes: '2026-12' } });
  });
  it('cria categoria nova como despesa', async () => {
    const { fixture, financas } = criar();
    preencher(fixture, { categoriaId: 'nova' });
    fixture.componentInstance.formulario.controls.novaCategoria.setValue('Feira');
    await fixture.componentInstance.salvar();
    expect(financas.criarCategoria).toHaveBeenCalledWith('DESPESA', 'Feira', null);
  });
  it('garante Pessoal antes da navegação quando cria na seleção Trabalho', async () => {
    const contexto = criar();
    preencher(contexto.fixture);
    await contexto.fixture.componentInstance.salvar();
    expect(contexto.financas.garantirPessoal.mock.invocationCallOrder[0]).toBeLessThan(
      contexto.navegar.mock.invocationCallOrder[0],
    );
  });
});
