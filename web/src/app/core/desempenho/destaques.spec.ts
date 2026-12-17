import { describe, expect, it } from 'vitest';
import type { ResumoDoItem } from './desempenho';
import { comparacao, destaques } from './destaques';

const resumo = (alteracoes: Partial<ResumoDoItem> = {}): ResumoDoItem => ({ periodo: { horas: 3, concluidas: 2, noPrazo: 2, diasParaConcluir: 1, diasComHoras: 2, entregas: [] }, anterior: null, semanas: [], porDia: [], sequencia: 4, fimDeSemana: 1.5, ...alteracoes });
describe('destaques', () => {
  it('descreve as conclusões do Pessoal', () => expect(destaques(true, resumo(), '2026-12-16', 3, 0)[0]?.partes.map((parte) => parte.texto).join('')).toContain('Você concluiu'));
  it('descreve as entregas do trabalho', () => expect(destaques(false, resumo(), '2026-12-16', 3, 0)[0]?.partes.map((parte) => parte.texto).join('')).toContain('Este trabalho entregou'));
  it('mostra a sequência', () => expect(destaques(true, resumo(), '2026-12-16', 3, 0).some((item) => item.partes[0]?.texto.includes('Sequência'))).toBe(true));
  it('usa singular para uma atividade e um dia de sequência', () => {
    const itens = destaques(true, resumo({ periodo: { ...resumo().periodo, concluidas: 1 }, sequencia: 1 }), '2026-12-16', 3, 0);

    expect(itens.find((item) => item.icone === 'check')?.partes.at(-1)?.texto).toBe('1 atividade.');
    expect(itens.find((item) => item.icone === 'raio')?.partes.at(-1)?.texto).toBe('1 dia.');
  });
  it('mostra tempo de fim de semana quando há horas', () => expect(destaques(true, resumo(), '2026-12-16', 3, 0).some((item) => item.partes[0]?.texto.includes('fim de semana'))).toBe(true));
  it('omite fim de semana sem horas', () => expect(destaques(true, resumo({ fimDeSemana: 0 }), '2026-12-16', 3, 0).some((item) => item.partes[0]?.texto.includes('fim de semana'))).toBe(false));
  it('informa metas abaixo do ritmo', () => expect(destaques(true, resumo(), '2026-12-16', 3, 1).at(-1)?.partes.map((parte) => parte.texto).join('')).toContain('abaixo do ritmo'));
  it('não inventa destaque de meta quando não há atraso', () => expect(destaques(true, resumo(), '2026-12-16', 3, 0).some((item) => item.partes[0]?.texto.includes('abaixo do ritmo'))).toBe(false));
  it('calcula a fatia do trabalho atual', () => expect(comparacao([{ id: 1, horas: 2 }, { id: 2, horas: 6 }], 1).fatia).toBe(.25));
  it('marca como outro todo trabalho que não é o aberto, qualquer que seja a fatia', () => {
    const segmentos = comparacao([{ id: 1, horas: 1 }, { id: 2, horas: 19 }, { id: 3, horas: 30 }], 2).segmentos;
    expect(segmentos.map((segmento) => segmento.outro)).toEqual([true, false, true]);
  });
  it('não marca como outro o trabalho aberto, mesmo com fatia pequena', () => {
    expect(comparacao([{ id: 1, horas: 1 }, { id: 2, horas: 19 }], 1).segmentos[0]?.outro).toBe(false);
  });
  it('marca a linha do item atual', () => expect(comparacao([{ id: 1, horas: 1 }, { id: 2, horas: 2 }], 2).linhas.find((linha) => linha.id === 2)?.atual).toBe(true));
});
