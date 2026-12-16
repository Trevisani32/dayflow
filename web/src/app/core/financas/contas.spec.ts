import { describe, expect, it } from 'vitest';
import type { ContaFixa, Ocorrencia } from './financas';
import {
  comecamDepois,
  contasAVencer,
  contasDoMes,
  ocorreEm,
  ocorrenciasDoPeriodo,
  textoDoVencimento,
  vencida,
} from './contas';

function conta(parcial: Partial<ContaFixa>): ContaFixa {
  return {
    id: 1,
    espacoId: 1,
    descricao: 'Conta',
    valor: 100,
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

describe('contas fixas', () => {
  it('respeita os dois limites inclusivos da recorrência', () => {
    const item = conta({ ultimoMes: '2027-03' });
    expect(ocorreEm(item, '2026-11')).toBe(false);
    expect(ocorreEm(item, '2026-12')).toBe(true);
    expect(ocorreEm(item, '2027-03')).toBe(true);
    expect(ocorreEm(item, '2027-04')).toBe(false);
  });
  it('gera vencimentos com ajuste para mês curto', () => {
    expect(
      ocorrenciasDoPeriodo(
        [conta({ diaVencimento: 31, primeiroMes: '2026-01' })],
        '2026-01-30',
        '2026-03-12',
      ).map((item) => item.vencimento),
    ).toEqual(['2026-01-31', '2026-02-28']);
  });
  it('vincula o pagamento ao mês correspondente', () => {
    const itens = ocorrenciasDoPeriodo(
      [
        conta({
          primeiroMes: '2026-01',
          pagamentos: [{ mes: '2026-02', lancamentoId: 2, valor: 90, data: '2026-02-10' }],
        }),
      ],
      '2026-01-01',
      '2026-02-28',
    );
    expect(itens.map((item) => item.pagamento?.mes ?? null)).toEqual([null, '2026-02']);
  });
  it('ordena contas não pagas antes das pagas', () => {
    const itens = contasDoMes(
      [
        conta({
          id: 1,
          descricao: 'Z',
          diaVencimento: 4,
          pagamentos: [{ mes: '2026-12', lancamentoId: 1, valor: 1, data: '2026-12-04' }],
        }),
        conta({ id: 2, descricao: 'A', diaVencimento: 20 }),
      ],
      '2026-12',
    );
    expect(itens.map((item) => item.conta.id)).toEqual([2, 1]);
  });
  it('mostra somente contas que começam depois', () => {
    expect(
      comecamDepois(
        [conta({ id: 1, primeiroMes: '2026-12' }), conta({ id: 2, primeiroMes: '2027-01' })],
        '2026-12',
      ).map((item) => item.id),
    ).toEqual([2]);
  });
  it('desempata contas do mesmo vencimento pela descrição', () => {
    expect(
      contasDoMes(
        [
          conta({ id: 1, descricao: 'Zeta', diaVencimento: 10 }),
          conta({ id: 2, descricao: 'Água', diaVencimento: 10 }),
        ],
        '2026-12',
      ).map((ocorrencia) => ocorrencia.conta.descricao),
    ).toEqual(['Água', 'Zeta']);
  });
  it('ordena as que começam depois pelo primeiro mês', () => {
    expect(
      comecamDepois(
        [conta({ id: 1, primeiroMes: '2027-03' }), conta({ id: 2, primeiroMes: '2027-01' })],
        '2026-12',
      ).map((item) => item.id),
    ).toEqual([2, 1]);
  });
  it('inclui exatamente a janela de três dias antes a sete depois', () => {
    const itens = contasAVencer(
      [
        conta({ id: 1, diaVencimento: 12 }),
        conta({ id: 2, diaVencimento: 11 }),
        conta({ id: 3, diaVencimento: 22 }),
        conta({ id: 4, diaVencimento: 23 }),
      ],
      '2026-12-15',
    );
    expect(itens.map((item) => item.conta.id)).toEqual([1, 3]);
  });
  it('exclui vencimentos já pagos', () => {
    expect(
      contasAVencer(
        [
          conta({
            pagamentos: [{ mes: '2026-12', lancamentoId: 1, valor: 100, data: '2026-12-10' }],
          }),
        ],
        '2026-12-10',
      ),
    ).toEqual([]);
  });
  it('atravessa o ano ao buscar contas a vencer', () => {
    expect(
      contasAVencer([conta({ diaVencimento: 3, primeiroMes: '2026-01' })], '2026-12-30')[0]
        ?.vencimento,
    ).toBe('2027-01-03');
  });
  it('ordena contas a vencer pelo vencimento mesmo atravessando o mês', () => {
    expect(
      contasAVencer(
        [conta({ id: 1, diaVencimento: 3 }), conta({ id: 2, diaVencimento: 31 })],
        '2026-12-30',
      ).map((ocorrencia) => ocorrencia.vencimento),
    ).toEqual(['2026-12-31', '2027-01-03']);
  });
  it('descreve hoje, amanhã e ontem', () => {
    expect(textoDoVencimento('2026-12-15', '2026-12-15')).toBe('Vence hoje');
    expect(textoDoVencimento('2026-12-16', '2026-12-15')).toBe('Vence amanhã');
    expect(textoDoVencimento('2026-12-14', '2026-12-15')).toBe('Vence ontem');
  });
  it('marca atraso apenas para ocorrência sem pagamento', () => {
    const ocorrencia: Ocorrencia = {
      conta: conta({}),
      mes: '2026-12',
      vencimento: '2026-12-14',
      pagamento: null,
    };
    expect(vencida(ocorrencia, '2026-12-15')).toBe(true);
    expect(
      vencida(
        {
          ...ocorrencia,
          pagamento: { mes: '2026-12', lancamentoId: 1, valor: 1, data: '2026-12-14' },
        },
        '2026-12-15',
      ),
    ).toBe(false);
  });
  it('não marca como vencida a conta que vence hoje', () => {
    expect(
      vencida(
        { conta: conta({}), mes: '2026-12', vencimento: '2026-12-15', pagamento: null },
        '2026-12-15',
      ),
    ).toBe(false);
  });
  it('descreve intervalos mais distantes', () => {
    expect(textoDoVencimento('2026-12-18', '2026-12-15')).toBe('Vence em 3 dias');
    expect(textoDoVencimento('2026-12-13', '2026-12-15')).toBe('Vence há 2 dias');
  });
});
