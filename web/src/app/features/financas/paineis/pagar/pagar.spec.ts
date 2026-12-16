import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { describe, expect, it, vi } from 'vitest';
import type { ContaFixa } from '../../../../core/financas/financas';
import { FinancasService } from '../../../../core/financas/financas.service';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { PagarPainel } from './pagar';

function conta(): ContaFixa {
  return {
    id: 7,
    espacoId: 1,
    descricao: 'Luz',
    valor: 238.4,
    valorVaria: true,
    categoriaId: 1,
    diaVencimento: 10,
    primeiroMes: '2026-12',
    ultimoMes: null,
    pagamentos: [],
    criadoEm: '',
    atualizadoEm: '',
  };
}
function criar() {
  const pagar = vi.fn().mockResolvedValue({});
  const aviso = { mostrar: vi.fn() };
  TestBed.configureTestingModule({
    imports: [PagarPainel],
    providers: [
      { provide: DADOS_DO_PAINEL, useValue: { contaId: 7, mes: '2026-12' } },
      { provide: MatDialogRef, useValue: { close: vi.fn() } },
      {
        provide: FinancasService,
        useValue: { contas: signal([conta()]), contasDaJanela: signal([]), pagar },
      },
      { provide: AvisoRapido, useValue: aviso },
    ],
  });
  const fixture = TestBed.createComponent(PagarPainel);
  fixture.detectChanges();
  return { fixture, pagar, aviso };
}
describe('PagarPainel', () => {
  it('mostra título e valor inicial da conta', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.textContent).toContain('Pagar Luz');
    expect((fixture.nativeElement.querySelector('#pagar-valor') as HTMLInputElement).value).toBe(
      '238,40',
    );
  });
  it('paga com o valor brasileiro informado', async () => {
    const { fixture, pagar } = criar();
    fixture.componentInstance.formulario.controls.valor.setValue('251,30');
    await fixture.componentInstance.salvar();
    expect(pagar).toHaveBeenCalledWith(7, '2026-12', 251.3);
  });
  it('recusa zero sem pagar', async () => {
    const { fixture, pagar } = criar();
    fixture.componentInstance.formulario.controls.valor.setValue('0');
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Informe um valor, por exemplo 98,40');
    expect(pagar).not.toHaveBeenCalled();
  });
  it('recusa valor negativo sem pagar', async () => {
    const { fixture, pagar } = criar();
    fixture.componentInstance.formulario.controls.valor.setValue('-5');
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(pagar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Informe um valor, por exemplo 98,40');
  });
  it('avisa que o lançamento entrou no mês', async () => {
    const { fixture, aviso } = criar();
    fixture.componentInstance.formulario.controls.valor.setValue('238,40');
    await fixture.componentInstance.salvar();
    expect(aviso.mostrar).toHaveBeenCalledWith('Luz paga. O lançamento entrou no mês.');
  });
  it('envia um pagamento por clique rápido', () => {
    const { fixture, pagar } = criar();
    fixture.componentInstance.formulario.controls.valor.setValue('238,40');
    pagar.mockImplementationOnce(() => new Promise(() => undefined));
    void fixture.componentInstance.salvar();
    void fixture.componentInstance.salvar();
    expect(pagar).toHaveBeenCalledOnce();
  });
});
