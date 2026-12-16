import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EspacosService } from '../../../core/espacos/espacos.service';
import type { Ocorrencia } from '../../../core/financas/financas';
import { FinancasService } from '../../../core/financas/financas.service';
import { AvisoRapido } from '../../../shared/aviso-rapido/aviso-rapido';
import { PaineisDeFinancas } from '../paineis-de-financas';
import { ContaLinha } from './conta-linha';

function ocorrencia(parcial: Partial<Ocorrencia> = {}): Ocorrencia {
  return {
    conta: {
      id: 1,
      espacoId: 1,
      descricao: 'Aluguel',
      valor: 2100,
      valorVaria: false,
      categoriaId: 1,
      diaVencimento: 16,
      primeiroMes: '2026-01',
      ultimoMes: null,
      pagamentos: [],
      criadoEm: '',
      atualizadoEm: '',
    },
    mes: '2026-12',
    vencimento: '2026-12-16',
    pagamento: null,
    ...parcial,
  };
}

describe('ContaLinha', () => {
  const pagar = vi.fn();
  const abrirPagamento = vi.fn();
  const abrirConta = vi.fn();
  const mostrarAviso = vi.fn();
  let fixture: ComponentFixture<ContaLinha>;
  function criar(item = ocorrencia()): void {
    fixture = TestBed.createComponent(ContaLinha);
    fixture.componentRef.setInput('ocorrencia', item);
    fixture.componentRef.setInput('hoje', '2026-12-15');
    fixture.detectChanges();
  }
  beforeEach(() => {
    pagar.mockReset().mockResolvedValue({});
    abrirPagamento.mockReset();
    abrirConta.mockReset();
    mostrarAviso.mockReset();
    TestBed.configureTestingModule({
      imports: [ContaLinha],
      providers: [
        {
          provide: FinancasService,
          useValue: { pagar, contas: signal([]), contasDaJanela: signal([]) },
        },
        { provide: PaineisDeFinancas, useValue: { abrirPagamento, abrirConta } },
        { provide: AvisoRapido, useValue: { mostrar: mostrarAviso } },
        {
          provide: EspacosService,
          useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#7c5cff' }]) },
        },
      ],
    });
  });
  it('pinta a linha com a cor do espaço da conta', () => {
    criar();
    const linha: HTMLElement = fixture.nativeElement.querySelector('.linha');
    expect(linha.style.getPropertyValue('--c')).toBe('#7c5cff');
  });
  it('limits the overdue class to the due label', () => {
    criar(ocorrencia({ vencimento: '2026-12-10' }));
    expect(fixture.nativeElement.querySelector('.linha')?.classList.contains('atraso')).toBe(false);
    expect(fixture.nativeElement.querySelector('.meta .atraso')).not.toBeNull();
  });
  it('uses a comma without a preceding space in the repetition text', () => {
    criar(ocorrencia({ conta: { ...ocorrencia().conta, ultimoMes: '2027-03' } }));
    expect(fixture.nativeElement.textContent).toContain('todo dia 16, at');
  });
  it('uses the check icon for a paid account', () => {
    criar(
      ocorrencia({
        pagamento: { mes: '2026-12', lancamentoId: 1, valor: 2100, data: '2026-12-16' },
      }),
    );
    expect(fixture.nativeElement.querySelector('.ok-t path')?.getAttribute('d')).toBe(
      'M5 12l4 4 10-10',
    );
  });
  it('mostra vencimento e ação para conta não paga', () => {
    criar();
    expect(fixture.nativeElement.textContent).toContain('Vence amanhã');
    expect(fixture.nativeElement.textContent).toContain('todo dia 16');
    expect(fixture.nativeElement.querySelector('button.btn')?.textContent).toContain('Paguei');
  });
  it('mostra pagamento e valor real sem botão', () => {
    criar(
      ocorrencia({
        pagamento: { mes: '2026-12', lancamentoId: 1, valor: 1900, data: '2026-12-16' },
      }),
    );
    expect(fixture.nativeElement.querySelector('.ok-t')?.textContent).toContain('Paga');
    expect(fixture.nativeElement.textContent).toContain('R$ 1.900,00');
    expect(fixture.nativeElement.querySelector('button.btn')).toBeNull();
  });
  it('paga direto quando o valor não varia', async () => {
    criar();
    await fixture.componentInstance.pagar();
    expect(pagar).toHaveBeenCalledWith(1, '2026-12', 2100);
  });
  it('faz um pedido só em dois cliques seguidos', async () => {
    pagar.mockReturnValueOnce(new Promise(() => undefined));
    criar();
    void fixture.componentInstance.pagar();
    void fixture.componentInstance.pagar();
    expect(pagar).toHaveBeenCalledOnce();
  });
  it('avisa o erro da API ao pagar', async () => {
    pagar.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 422,
        error: { detail: 'Esta conta já foi paga neste mês.' },
      }),
    );
    criar();
    await fixture.componentInstance.pagar();
    expect(mostrarAviso).toHaveBeenCalledWith('Esta conta já foi paga neste mês.');
  });
  it('abre o painel de pagamento quando o valor varia', async () => {
    criar(ocorrencia({ conta: { ...ocorrencia().conta, valorVaria: true } }));
    await fixture.componentInstance.pagar();
    expect(abrirPagamento).toHaveBeenCalledWith(1, '2026-12');
    expect(pagar).not.toHaveBeenCalled();
  });
  it('marca vencimento atrasado', () => {
    criar(ocorrencia({ vencimento: '2026-12-14' }));
    expect(fixture.nativeElement.querySelector('.meta .atraso')).not.toBeNull();
  });
  it('indica que o valor varia enquanto não foi pago', () => {
    criar(ocorrencia({ conta: { ...ocorrencia().conta, valorVaria: true } }));
    expect(fixture.nativeElement.textContent).toContain('≈');
    expect(fixture.nativeElement.textContent).toContain('valor varia');
  });
  it('mostra o fim da repetição', () => {
    criar(ocorrencia({ conta: { ...ocorrencia().conta, ultimoMes: '2027-03' } }));
    expect(fixture.nativeElement.textContent).toContain('até mar 2027');
  });
  it('abre a conta ao clicar no nome', () => {
    criar();
    const botao = fixture.nativeElement.querySelector('.nome-c') as HTMLButtonElement;
    expect(botao.getAttribute('aria-label')).toBe('Editar Aluguel');
    botao.click();
    expect(abrirConta).toHaveBeenCalledWith(1);
  });
  it('mostra o espaco Pessoal com a bolinha por padrao', () => {
    criar();
    const linha = fixture.nativeElement.querySelector('.linha') as HTMLElement;
    expect(linha.classList.contains('e-pessoal')).toBe(true);
    expect(linha.querySelector('.chip i')).not.toBeNull();
    expect(linha.querySelector('.chip')?.textContent).toContain('Pessoal');
  });
});
