import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Categoria } from '../../../core/financas/financas';
import { FinancasService } from '../../../core/financas/financas.service';
import { PaineisDeFinancas } from '../../financas/paineis-de-financas';
import { BlocoDeCategorias } from './categorias';

function categoria(parcial: Partial<Categoria>): Categoria {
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
const iniciais: readonly Categoria[] = [
  categoria({
    id: 1,
    nome: 'Moradia',
    uso: { lancamentosNoMes: 2, contasFixas: 1, limite: 500, emUso: true },
  }),
  categoria({ id: 2, maeId: 1, nome: 'Aluguel' }),
  categoria({ id: 3, nome: 'Salário', tipo: 'RECEITA' }),
  categoria({ id: 4, nome: 'Viagens', arquivada: true }),
];
const dados = signal<readonly Categoria[]>(iniciais);

describe('BlocoDeCategorias', () => {
  let fixture: ComponentFixture<BlocoDeCategorias>;
  const abrirCategoria = vi.fn();
  const abrirNovaCategoria = vi.fn();
  beforeEach(() => {
    dados.set(iniciais);
    abrirCategoria.mockReset();
    abrirNovaCategoria.mockReset();
    TestBed.configureTestingModule({
      imports: [BlocoDeCategorias],
      providers: [
        {
          provide: FinancasService,
          useValue: {
            categorias: dados,
            estadoDasCategorias: signal('pronto'),
            carregarCategorias: vi.fn().mockResolvedValue(undefined),
          },
        },
        { provide: PaineisDeFinancas, useValue: { abrirCategoria, abrirNovaCategoria } },
      ],
    });
    fixture = TestBed.createComponent(BlocoDeCategorias);
    fixture.detectChanges();
  });
  it('abre em Despesas e mostra a quantidade dentro do botão', () => {
    expect(
      (
        fixture.nativeElement.querySelectorAll('.seg-p button')[0] as HTMLButtonElement
      ).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(fixture.nativeElement.querySelector('.seg-p')?.textContent).toContain('Despesas2');
  });
  it('troca para Receitas mantendo foco no botão', () => {
    const botao = fixture.nativeElement.querySelectorAll('.seg-p button')[1] as HTMLButtonElement;
    botao.focus();
    botao.click();
    fixture.detectChanges();
    expect(botao.getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('Salário');
    expect(document.activeElement).toBe(botao);
  });
  it('mostra filha depois da mãe com nome completo', () =>
    expect(fixture.nativeElement.textContent).toContain('Moradia › Aluguel'));
  it('descreve uso plural, singular e sem uso', () => {
    dados.set([
      categoria({ uso: { lancamentosNoMes: 2, contasFixas: 1, limite: 500, emUso: true } }),
      categoria({
        id: 2,
        nome: 'Mercado',
        uso: { lancamentosNoMes: 1, contasFixas: 0, limite: null, emUso: true },
      }),
      categoria({ id: 3, nome: 'Livre' }),
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      '2 lançamentos no mês · 1 conta fixa · orçamento de R$ 500,00',
    );
    expect(fixture.nativeElement.textContent).toContain('1 lançamento no mês');
    expect(fixture.nativeElement.textContent).toContain('Sem uso ainda');
  });
  it('mantém arquivadas dentro de details', () => {
    const detalhes = fixture.nativeElement.querySelector('details.arq') as HTMLDetailsElement;
    expect(detalhes.textContent).toContain('Arquivadas 1');
    expect(detalhes.textContent).toContain('Viagens');
  });
  it('mostra o vazio quando não há ativas', () => {
    dados.set([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nenhuma categoria ativa.');
  });
  it('abre edição da subcategoria pelo nome completo', () => {
    const botao = [...fixture.nativeElement.querySelectorAll('.cats-g .btn')].find(
      (item: HTMLButtonElement) => item.getAttribute('aria-label') === 'Editar Moradia › Aluguel',
    ) as HTMLButtonElement;
    botao.click();
    expect(abrirCategoria).toHaveBeenCalledWith(2);
  });
  it('abre a nova categoria do tipo da aba', () => {
    (fixture.nativeElement.querySelector('.cats-cab > .btn') as HTMLButtonElement).click();
    expect(abrirNovaCategoria).toHaveBeenCalledWith('DESPESA');
    (fixture.nativeElement.querySelectorAll('.seg-p button')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.cats-cab > .btn') as HTMLButtonElement).click();
    expect(abrirNovaCategoria).toHaveBeenLastCalledWith('RECEITA');
  });
  it('mostra o texto de ajuda', () =>
    expect(fixture.nativeElement.querySelector('.sub')?.textContent).toContain(
      'lançamento, nas contas fixas, no orçamento',
    ));
});
