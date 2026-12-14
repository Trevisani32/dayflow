import { describe, expect, it } from 'vitest';
import { Lista } from './lista';
import { aplicarMovimentoDoItem, desmarcarTodos, ordenarListas } from './ordem-dos-itens';

function lista(parcial: Partial<Lista> = {}): Lista {
  return { id: 1, espacoId: 1, nome: 'Compras', itens: [{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: true }, { id: 3, texto: 'C', feito: false }], criadoEm: '2026-12-10T10:00:00Z', atualizadoEm: '2026-12-10T10:00:00Z', ...parcial };
}

describe('ordem dos itens', () => {
  it('move um item para o início', () => expect(aplicarMovimentoDoItem(lista(), 3, 1).itens.map((item) => item.id)).toEqual([3, 1, 2]));
  it('move um item para o meio', () => expect(aplicarMovimentoDoItem(lista(), 1, 3).itens.map((item) => item.id)).toEqual([2, 1, 3]));
  it('move um item para o fim', () => expect(aplicarMovimentoDoItem(lista(), 1, null).itens.map((item) => item.id)).toEqual([2, 3, 1]));
  it('preserva a referência quando o item é a referência', () => { const atual = lista(); expect(aplicarMovimentoDoItem(atual, 1, 1)).toBe(atual); });
  it('preserva a referência quando a referência não existe', () => { const atual = lista(); expect(aplicarMovimentoDoItem(atual, 1, 99)).toBe(atual); });
  it('desmarca todos sem trocar textos ou ordem', () => { const resultado = desmarcarTodos(lista()); expect(resultado.itens).toEqual([{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }, { id: 3, texto: 'C', feito: false }]); });
  it('ordena listas por instante e id', () => expect(ordenarListas([lista({ id: 1, criadoEm: '2026-12-10T10:00:00Z' }), lista({ id: 2, criadoEm: '2026-12-10T10:00:00.500Z' }), lista({ id: 3, criadoEm: '2026-12-10T10:00:00Z' })]).map((item) => item.id)).toEqual([2, 3, 1]));
});
