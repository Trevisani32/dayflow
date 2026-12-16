import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { describe, expect, it, vi } from 'vitest';
import type { Categoria } from '../../../../core/financas/financas';
import { FinancasService } from '../../../../core/financas/financas.service';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { OrcamentoPainel } from './orcamento';

const categorias = signal<readonly Categoria[]>([
  {
    id: 1,
    espacoId: 1,
    tipo: 'DESPESA',
    maeId: null,
    nome: 'Moradia',
    arquivada: false,
    uso: { lancamentosNoMes: 0, contasFixas: 0, limite: 1200, emUso: true },
  },
  {
    id: 2,
    espacoId: 1,
    tipo: 'DESPESA',
    maeId: 1,
    nome: 'Aluguel',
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
  {
    id: 4,
    espacoId: 1,
    tipo: 'DESPESA',
    maeId: null,
    nome: 'Antiga',
    arquivada: true,
    uso: { lancamentosNoMes: 0, contasFixas: 0, limite: null, emUso: false },
  },
]);
function criar() {
  const salvarOrcamento = vi.fn().mockResolvedValue([]);
  const aviso = { mostrar: vi.fn() };
  TestBed.configureTestingModule({
    imports: [OrcamentoPainel],
    providers: [
      { provide: MatDialogRef, useValue: { close: vi.fn() } },
      { provide: FinancasService, useValue: { categorias, salvarOrcamento } },
      { provide: AvisoRapido, useValue: aviso },
    ],
  });
  const fixture = TestBed.createComponent(OrcamentoPainel);
  fixture.detectChanges();
  return { fixture, salvarOrcamento, aviso };
}
function campoDoOrcamento(fixture: ReturnType<typeof criar>['fixture'], id: string) {
  return fixture.componentInstance.formulario.get(id) as unknown as {
    setValue(valor: string): void;
  };
}
describe('OrcamentoPainel', () => {
  it('explica o limite mensal e as subcategorias', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.querySelector('.sub')?.textContent).toContain(
      'Quanto vocês querem gastar, no máximo, em cada categoria por mês. Deixe em branco a categoria sem limite. O limite vale também para as subcategorias.',
    );
  });
  it('mostra somente as principais ativas de despesa', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.querySelectorAll('.orc-l')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Moradia');
    expect(fixture.nativeElement.textContent).not.toContain('Aluguel');
  });
  it('preenche o limite atual formatado', () =>
    expect(
      (criar().fixture.nativeElement.querySelector('#limite-1') as HTMLInputElement).value,
    ).toBe('1.200,00'));
  it('omite campo em branco do salvamento', async () => {
    const { fixture, salvarOrcamento } = criar();
    campoDoOrcamento(fixture, '1').setValue('');
    await fixture.componentInstance.salvar();
    expect(salvarOrcamento).toHaveBeenCalledWith([]);
  });
  it('recusa texto inválido no campo sem salvar', async () => {
    const { fixture, salvarOrcamento } = criar();
    campoDoOrcamento(fixture, '1').setValue('abc');
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Informe um valor, por exemplo 500,00, ou deixe em branco',
    );
    expect(salvarOrcamento).not.toHaveBeenCalled();
  });
  it('avisa depois de salvar o orçamento', async () => {
    const { fixture, aviso } = criar();
    await fixture.componentInstance.salvar();
    expect(aviso.mostrar).toHaveBeenCalledWith('Orçamento salvo.');
  });
  it('envia um orçamento por clique rápido', () => {
    const { fixture, salvarOrcamento } = criar();
    salvarOrcamento.mockImplementationOnce(() => new Promise(() => undefined));
    void fixture.componentInstance.salvar();
    void fixture.componentInstance.salvar();
    expect(salvarOrcamento).toHaveBeenCalledOnce();
  });
  it('mantém o painel aberto e mostra o erro da API ao salvar', async () => {
    const { fixture, salvarOrcamento } = criar();
    salvarOrcamento.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { detail: 'O limite não pode ser alterado.' } }),
    );
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('O limite não pode ser alterado.');
  });
  it('recusa limite negativo sem enviar', async () => {
    const { fixture, salvarOrcamento } = criar();
    campoDoOrcamento(fixture, '1').setValue('-10');
    await fixture.componentInstance.salvar();
    expect(salvarOrcamento).not.toHaveBeenCalled();
  });
});
