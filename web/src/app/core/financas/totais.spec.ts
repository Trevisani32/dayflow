import { describe, expect, it } from 'vitest';
import type { Categoria, ContaFixa, Lancamento, Limite, Ocorrencia } from './financas';
import {
  contasAPagar,
  despesasPorPrincipal,
  orcamentoDoMes,
  textoDoResultado,
  totaisDoMes,
  valorDoCampo,
} from './totais';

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
function lancamento(parcial: Partial<Lancamento>): Lancamento {
  return {
    id: 1,
    espacoId: 1,
    tipo: 'DESPESA',
    valor: 1,
    data: '2026-12-01',
    categoriaId: 1,
    descricao: '',
    contaFixaId: null,
    mesDaConta: null,
    criadoEm: '',
    atualizadoEm: '',
    ...parcial,
  };
}
const categorias = [
  categoria({ id: 1, nome: 'Moradia' }),
  categoria({ id: 2, maeId: 1, nome: 'Aluguel' }),
  categoria({ id: 3, nome: 'Lazer' }),
];

describe('totais financeiros', () => {
  it('calcula receitas, despesas e resultado', () =>
    expect(
      totaisDoMes([
        lancamento({ tipo: 'RECEITA', valor: 6800 }),
        lancamento({ id: 2, tipo: 'RECEITA', valor: 900 }),
        lancamento({ id: 3, valor: 412.35 }),
        lancamento({ id: 4, valor: 46.9 }),
      ]),
    ).toEqual({ receitas: 7700, despesas: 459.25, resultado: 7240.75 }));
  it('soma valores decimais em centavos', () =>
    expect(
      totaisDoMes([lancamento({ valor: 0.1 }), lancamento({ id: 2, valor: 0.2 })]).despesas,
    ).toBe(0.3));
  it('soma filha na categoria principal e ignora receita', () =>
    expect(
      despesasPorPrincipal(
        [
          lancamento({ categoriaId: 2, valor: 20 }),
          lancamento({ id: 2, categoriaId: 1, valor: 10 }),
          lancamento({ id: 3, tipo: 'RECEITA', categoriaId: 1, valor: 99 }),
        ],
        categorias,
      ),
    ).toEqual([{ categoriaId: 1, nome: 'Moradia', total: 30 }]));
  it('ordena gasto decrescente e empate por nome', () =>
    expect(
      despesasPorPrincipal(
        [
          lancamento({ categoriaId: 1, valor: 10 }),
          lancamento({ id: 2, categoriaId: 3, valor: 10 }),
        ],
        categorias,
      ).map((item) => item.nome),
    ).toEqual(['Lazer', 'Moradia']));
  it('inclui as filhas no gasto do orçamento', () =>
    expect(
      orcamentoDoMes([{ categoriaId: 1, espacoId: 1, limite: 100 }], categorias, [
        lancamento({ categoriaId: 2, valor: 80 }),
      ])[0]?.gasto,
    ).toBe(80));
  it('só estoura acima do limite', () => {
    const limites: readonly Limite[] = [{ categoriaId: 1, espacoId: 1, limite: 100 }];
    expect(orcamentoDoMes(limites, categorias, [lancamento({ valor: 100 })])[0]?.estouro).toBe(
      false,
    );
    expect(orcamentoDoMes(limites, categorias, [lancamento({ valor: 101 })])[0]?.estouro).toBe(
      true,
    );
  });
  it('limita a largura do orçamento a cem', () =>
    expect(
      orcamentoDoMes([{ categoriaId: 1, espacoId: 1, limite: 100 }], categorias, [
        lancamento({ valor: 250 }),
      ])[0]?.largura,
    ).toBe(100));
  it('ignora o limite de categoria arquivada', () =>
    expect(
      orcamentoDoMes(
        [{ categoriaId: 5, espacoId: 1, limite: 100 }],
        [categoria({ id: 5, arquivada: true })],
        [],
      ),
    ).toEqual([]));
  it('ordena o orçamento por nome', () =>
    expect(
      orcamentoDoMes(
        [
          { categoriaId: 2, espacoId: 1, limite: 1 },
          { categoriaId: 1, espacoId: 1, limite: 1 },
        ],
        [categoria({ id: 1, nome: 'Lazer' }), categoria({ id: 2, nome: 'Mercado' })],
        [],
      ).map((item) => item.nome),
    ).toEqual(['Lazer', 'Mercado']));
  it('soma apenas contas sem pagamento', () => {
    const conta: ContaFixa = {
      id: 1,
      espacoId: 1,
      descricao: '',
      valor: 20,
      valorVaria: false,
      categoriaId: 1,
      diaVencimento: 1,
      primeiroMes: '2026-01',
      ultimoMes: null,
      pagamentos: [],
      criadoEm: '',
      atualizadoEm: '',
    };
    const ocorrencias: readonly Ocorrencia[] = [
      { conta, mes: '2026-12', vencimento: '2026-12-01', pagamento: null },
      {
        conta: { ...conta, id: 2, valor: 40 },
        mes: '2026-12',
        vencimento: '2026-12-02',
        pagamento: { mes: '2026-12', lancamentoId: 1, valor: 40, data: '2026-12-02' },
      },
    ];
    expect(contasAPagar(ocorrencias)).toBe(20);
  });
  it('usa sinal de menos matemático no resultado negativo', () =>
    expect(textoDoResultado(-10).startsWith('−')).toBe(true));
  it('não mostra sinal no resultado zerado', () => expect(textoDoResultado(0)).toBe('R$ 0,00'));
  it('formata o valor do campo sempre com duas casas', () =>
    expect(valorDoCampo(1200)).toBe('1.200,00'));
});
