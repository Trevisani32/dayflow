import { describe, expect, it } from 'vitest';
import type { MovimentoDoMes } from '../../../core/financas/financas';
import { geometriaDeMeses } from './geometria-de-meses';

function movimento(receitas: number, despesas: number): readonly MovimentoDoMes[] {
  return Array.from({ length: 12 }, (_, indice) => ({
    mes: `2026-${String(indice + 1).padStart(2, '0')}`,
    receitas,
    despesas,
  }));
}

describe('geometria do gráfico de meses', () => {
  it('não cria geometria sem largura', () =>
    expect(geometriaDeMeses(movimento(1, 1), 0)).toBeNull());
  it('escolhe passos e máximo legíveis', () => {
    const resultado = geometriaDeMeses(
      [...movimento(0, 0).slice(0, 11), { mes: '2026-12', receitas: 7700, despesas: 1 }],
      800,
    )!;
    expect(resultado.passo).toBe(2000);
    expect(resultado.maximo).toBe(8000);
    expect(resultado.linhas).toHaveLength(5);
  });
  it('não gera NaN quando todos os valores são zero', () => {
    const resultado = geometriaDeMeses(movimento(0, 0), 800)!;
    expect(resultado.passo).toBe(500);
    expect(resultado.barras.every((barra) => barra.rec.h === 0 && barra.des.h === 0)).toBe(true);
    expect(JSON.stringify(resultado)).not.toContain('NaN');
  });
  it('mostra rótulos alternados em largura estreita', () =>
    expect(
      geometriaDeMeses(movimento(1, 1), 400)!.barras.map((barra) => barra.mostrarRotulo),
    ).toEqual([false, true, false, true, false, true, false, true, false, true, false, true]));
  it('marca o último mês como atual', () =>
    expect(geometriaDeMeses(movimento(1, 1), 800)!.barras.at(-1)?.rotulo).toBe('atual'));
  it('mantém a largura das barras entre três e dezesseis', () => {
    const estreita = geometriaDeMeses(movimento(1, 1), 90)!;
    const larga = geometriaDeMeses(movimento(1, 1), 1600)!;
    expect(estreita.barras[0]!.des.x - estreita.barras[0]!.rec.x).toBeGreaterThanOrEqual(3);
    expect(larga.barras[0]!.des.x - larga.barras[0]!.rec.x).toBeLessThanOrEqual(33);
  });
  it('formata o eixo em milhares quando necessário', () => {
    const resultado = geometriaDeMeses(
      [...movimento(0, 0).slice(0, 11), { mes: '2026-12', receitas: 9999, despesas: 500 }],
      800,
    )!;
    expect(resultado.linhas.map((linha) => linha.texto)).toContain('2,5 mil');
    expect(
      geometriaDeMeses(
        [...movimento(0, 0).slice(0, 11), { mes: '2026-12', receitas: 500, despesas: 0 }],
        800,
      )!.linhas.map((linha) => linha.texto),
    ).toContain('500');
  });
  it('mostra mil singular no eixo', () =>
    expect(geometriaDeMeses(movimento(1000, 0), 600)!.linhas.map((linha) => linha.texto)).toContain(
      '1 mil',
    ));
  it('não deixa receita e despesa se sobreporem em largura estreita', () => {
    const barra = geometriaDeMeses(movimento(100, 0), 300)!.barras[0]!;
    expect(barra.rec.x + barra.largura).toBeLessThanOrEqual(barra.des.x);
  });
});
