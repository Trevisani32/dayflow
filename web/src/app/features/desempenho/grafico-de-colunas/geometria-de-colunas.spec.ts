import { describe, expect, it } from 'vitest';
import { geometria, passoDaEscala } from './geometria-de-colunas';

const colunas = Array.from({ length: 5 }, (_, indice) => ({ curto: String(indice), longo: `Coluna ${indice}` }));
const serie = [{ nome: 'Tempo', cor: '#000', valores: [0, .4, 1.2, 4, 7] }];

describe('geometria de colunas', () => {
  it('usa passos inteiros para gráficos inteiros', () => expect(passoDaEscala(3.2, true)).toBe(1));
  it('não usa meio passo em gráfico inteiro pequeno', () => expect(passoDaEscala(1.7, true)).toBe(1));
  it('permite meio passo para valores fracionários', () => expect(passoDaEscala(1.7, false)).toBe(.5));
  it('arredonda o máximo para o passo', () => expect(geometria(colunas, serie, 300).maximo).toBe(8));
  it('limita a largura da barra', () => { const desenho = geometria(colunas, serie, 1200); expect(desenho.barras[0]?.largura).toBe(24); });
  it('rotula todas as colunas quando há até quatro', () => expect(geometria(colunas.slice(0, 4), serie, 300).barras.every((barra) => barra.rotulo || barra.total === 0)).toBe(true));
  it('rotula a última e a coluna selecionada', () => { const desenho = geometria(colunas, serie, 300, 220, { inteiro: false, selecionada: 1 }); expect(desenho.barras[1]?.rotulo).toBe(true); expect(desenho.barras[4]?.rotulo).toBe(true); });
  it('não escreve rótulo de valor para total zero', () => expect(geometria(colunas, serie, 300).barras[0]?.rotulo).toBe(false));
  it('empilha segmentos e só arredonda o topo visível', () => { const desenho = geometria(colunas, [{ nome: 'A', cor: '#111', valores: [3] }, { nome: 'B', cor: '#222', valores: [2] }], 100); expect(desenho.barras[0]?.segmentos.map((segmento) => segmento.arredondado)).toEqual([false, true]); });
});
