import { describe, expect, it } from 'vitest';
import { Atividade } from './atividade';
import { aplicarMovimento, movimentoPeloTeclado, porColuna, semEfeito } from './ordem';

function atividade(id: number, coluna: Atividade['coluna'] = 'A_FAZER'): Atividade {
  return {
    id,
    espacoId: 1,
    titulo: `T${id}`,
    descricao: null,
    prazo: null,
    prazoHora: null,
    prioridade: 'MEDIA',
    coluna,
    etiquetas: [],
    itens: [],
    iniciadaEm: null,
    concluidaEm: null,
    criadoEm: '2026-12-01T00:00:00Z',
    atualizadoEm: '2026-12-01T00:00:00Z',
  };
}
const instante = new Date('2026-12-10T12:00:00Z');

describe('ordem', () => {
  it('agrupa preservando a ordem da lista', () =>
    expect(
      porColuna([atividade(1), atividade(2, 'FEITO'), atividade(3)]).A_FAZER.map((item) => item.id),
    ).toEqual([1, 3]));
  it('move para o fim de outra coluna preservando a ordem', () =>
    expect(
      aplicarMovimento(
        [atividade(1), atividade(2, 'FAZENDO'), atividade(3, 'FAZENDO')],
        1,
        'FAZENDO',
        null,
        instante,
      ).map((item) => item.id),
    ).toEqual([2, 3, 1]));
  it('insere antes de um cartão', () =>
    expect(
      aplicarMovimento([atividade(1), atividade(2), atividade(3)], 3, 'A_FAZER', 1, instante).map(
        (item) => item.id,
      ),
    ).toEqual([3, 1, 2]));
  it('move para cima dentro da coluna', () =>
    expect(
      aplicarMovimento([atividade(1), atividade(2), atividade(3)], 3, 'A_FAZER', 2, instante).map(
        (item) => item.id,
      ),
    ).toEqual([1, 3, 2]));
  it('move para baixo dentro da coluna', () =>
    expect(
      aplicarMovimento([atividade(1), atividade(2), atividade(3)], 1, 'A_FAZER', 3, instante).map(
        (item) => item.id,
      ),
    ).toEqual([2, 1, 3]));
  it('trata referência de outra coluna como fim', () =>
    expect(
      porColuna(
        aplicarMovimento(
          [atividade(1), atividade(2, 'FAZENDO'), atividade(3)],
          1,
          'A_FAZER',
          2,
          instante,
        ),
      ).A_FAZER.map((item) => item.id),
    ).toEqual([3, 1]));
  it('é idempotente ao reaplicar movimento', () => {
    const uma = aplicarMovimento([atividade(1), atividade(2)], 2, 'A_FAZER', 1, instante);
    expect(aplicarMovimento(uma, 2, 'A_FAZER', 1, instante).map((item) => item.id)).toEqual(
      uma.map((item) => item.id),
    );
  });
  it('grava e apaga a conclusão ao entrar e sair de feito', () => {
    const feita = aplicarMovimento([atividade(1)], 1, 'FEITO', null, instante)[0];
    expect(feita.concluidaEm).toBe(instante.toISOString());
    const reaberta = aplicarMovimento([feita], 1, 'A_FAZER', null, instante)[0];
    expect(reaberta.concluidaEm).toBeNull();
  });
  it('grava início não nulo apenas na primeira ida a fazendo', () => {
    const iniciada = aplicarMovimento([atividade(1)], 1, 'FAZENDO', null, instante)[0];
    expect(iniciada.iniciadaEm).toBe(instante.toISOString());
    expect(
      aplicarMovimento([iniciada], 1, 'FAZENDO', null, new Date('2026-12-11T12:00:00Z'))[0]
        .iniciadaEm,
    ).toBe(iniciada.iniciadaEm);
  });
  it('detecta movimentos com e sem efeito', () => {
    const lista = [atividade(1), atividade(2)];
    expect([
      semEfeito(lista, 1, 'A_FAZER', 1),
      semEfeito(lista, 1, 'A_FAZER', 2),
      semEfeito(lista, 2, 'A_FAZER', null),
      semEfeito(lista, 1, 'FAZENDO', null),
      semEfeito(lista, 1, 'A_FAZER', null),
    ]).toEqual([true, true, true, false, false]);
  });
  it('mapeia as quatro setas e suas bordas', () => {
    const colunas = porColuna([atividade(1), atividade(2), atividade(3, 'FAZENDO')]);
    expect([
      movimentoPeloTeclado(colunas, 2, 'ArrowUp'),
      movimentoPeloTeclado(colunas, 1, 'ArrowDown'),
      movimentoPeloTeclado(colunas, 1, 'ArrowRight'),
      movimentoPeloTeclado(colunas, 3, 'ArrowLeft'),
      movimentoPeloTeclado(colunas, 1, 'ArrowLeft'),
      movimentoPeloTeclado(colunas, 2, 'ArrowDown'),
      movimentoPeloTeclado(colunas, 3, 'ArrowRight'),
    ]).toEqual([
      { coluna: 'A_FAZER', antesDe: 1 },
      { coluna: 'A_FAZER', antesDe: null },
      { coluna: 'FAZENDO', antesDe: null },
      { coluna: 'A_FAZER', antesDe: null },
      null,
      null,
      { coluna: 'FEITO', antesDe: null },
    ]);
  });
});
