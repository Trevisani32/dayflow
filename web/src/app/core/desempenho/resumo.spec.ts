import { describe, expect, it } from 'vitest';
import type { AtividadeConcluida, DiaDoItem } from './desempenho';
import type { RegistroDeTempo } from '../tempo/tempo';
import { delta, entregaDe, porArea, resumir, tempoPorAtividade } from './resumo';

const atividade = (id: number, concluidaEm: string, prazo: string | null = '2026-12-16', etiquetas: readonly string[] = ['casa']): AtividadeConcluida => ({ id, espacoId: 1, titulo: `Atividade ${id}`, prazo, etiquetas, iniciadaEm: '2026-12-10T12:00:00Z', concluidaEm, criadoEm: '2026-12-09T12:00:00Z' });
const registro = (id: number, minutos: number, atividadeId: number | null, titulo: string | null = atividadeId === null ? null : `A${atividadeId}`): RegistroDeTempo => ({ id, espacoId: 1, atividadeId, atividadeTitulo: titulo, origem: 'MANUAL', dia: '2026-12-16', minutos, inicio: null, fim: null, criadoEm: '2026-12-16T12:00:00Z' });
const dias = (comTempo: readonly number[] = [], comReuniao = false): DiaDoItem[] => Array.from({ length: 84 }, (_, indice) => ({ data: `2026-12-${String((indice % 28) + 1).padStart(2, '0')}`, semana: indice % 7, minutosRegistrados: comTempo.includes(indice) ? 60 : 0, minutosDeReuniao: comReuniao && indice === 83 ? 30 : 0, entregas: [] }));

describe('resumo do desempenho', () => {
  it('considera uma entrega no prazo no dia do prazo', () => expect(entregaDe(atividade(1, '2026-12-16T12:00:00Z')).noPrazo).toBe(true));
  it('considera atrasada no dia seguinte', () => expect(entregaDe(atividade(1, '2026-12-17T12:00:00Z')).noPrazo).toBe(false));
  it('considera sem prazo como no prazo', () => expect(entregaDe(atividade(1, '2026-12-30T12:00:00Z', null)).noPrazo).toBe(true));
  it('usa o dia civil paulista para conclusão em 02:30Z', () => expect(entregaDe(atividade(1, '2026-12-17T02:30:00Z')).noPrazo).toBe(true));
  it('usa iniciadaEm antes de criadoEm', () => expect(entregaDe(atividade(1, '2026-12-16T12:00:00Z')).dias).toBe(6));
  it('capitaliza a primeira etiqueta', () => expect(entregaDe(atividade(1, '2026-12-16T12:00:00Z')).area).toBe('Casa'));
  it('nomeia a área sem etiqueta', () => expect(entregaDe(atividade(1, '2026-12-16T12:00:00Z', null, [])).area).toBe('Sem etiqueta'));
  it('recorta quatro semanas em 28 dias', () => expect(resumir(dias(), 4).semanas).toHaveLength(4));
  it('não inclui no período de quatro semanas o tempo anterior aos últimos 28 dias', () => expect(resumir(dias([50]), 4).periodo.horas).toBe(0));
  it('só traz comparação anterior em quatro semanas', () => { expect(resumir(dias(), 4).anterior).not.toBeNull(); expect(resumir(dias(), 12).anterior).toBeNull(); });
  it('calcula a comparação anterior entre os dias 28 e 55', () => { const lista = dias([30]); expect(resumir(lista, 4).anterior?.horas).toBe(1); });
  it('mantém no comparativo o fim da faixa entre os dias 28 e 55', () => expect(resumir(dias([52]), 4).anterior?.horas).toBe(1));
  it('inclui somente as bordas 28 e 55 no comparativo de quatro semanas', () => {
    const lista = dias().map((dia, indice) => ({ ...dia, minutosRegistrados: [60, 120, 180, 240][[27, 28, 55, 56].indexOf(indice)] ?? 0 }));
    const resumo = resumir(lista, 4);

    expect(resumo.anterior?.horas).toBe(5);
  });
  it('deixa dias para concluir nulo quando não houve entrega', () => expect(resumir(dias(), 4).periodo.diasParaConcluir).toBeNull());
  it('ordena os dias médios de segunda a domingo', () => expect(resumir(dias(), 4).porDia.map((item) => item.dia)).toEqual([1, 2, 3, 4, 5, 6, 0]));
  it('calcula média por ocorrência, não por sete dias', () => { const lista = dias([60]); expect(resumir(lista, 4).porDia.find((item) => item.dia === 4)?.minutos).toBe(60); });
  it('não quebra sequência porque hoje está vazio', () => expect(resumir(dias([80, 81]), 4).sequencia).toBe(2));
  it('quebra sequência em buraco anterior', () => expect(resumir(dias([79, 81]), 4).sequencia).toBe(1));
  it('conta sequência zero quando não há horas', () => expect(resumir(dias(), 4).sequencia).toBe(0));
  it('soma sábado e domingo no fim de semana', () => { const lista = dias([83]); expect(resumir(lista, 4).fimDeSemana).toBeGreaterThan(0); });
  it('conta reunião como dia com horas', () => expect(resumir(dias([], true), 4).periodo.diasComHoras).toBe(1));
  it('mantém Sem atividade fora de Outras atividades', () => expect(tempoPorAtividade([registro(1, 30, null)], 0)[0]?.nome).toBe('Sem atividade'));
  it('mantém Reuniões fora de Outras atividades', () => expect(tempoPorAtividade([], 30)[0]?.nome).toBe('Reuniões'));
  it('corta atividades abaixo de três minutos', () => expect(tempoPorAtividade([registro(1, 2, 1)], 0)).toHaveLength(0));
  it('agrega a oitava e a nona atividades em Outras', () => { const registros = Array.from({ length: 9 }, (_, indice) => registro(indice, 10 + indice, indice + 1)); const linhas = tempoPorAtividade(registros, 0); expect(linhas).toHaveLength(8); expect(linhas.at(-1)?.nome).toBe('Outras atividades'); });
  it('não cria Outras com sete atividades exatas', () => expect(tempoPorAtividade(Array.from({ length: 7 }, (_, indice) => registro(indice, 10, indice + 1)), 0).some((item) => item.chave === 'outras')).toBe(false));
  it('ordena empates de atividade pelo nome', () => expect(tempoPorAtividade([registro(1, 10, 1, 'Z'), registro(2, 10, 2, 'A')], 0).map((item) => item.nome)).toEqual(['A', 'Z']));
  it('deixa Sem etiqueta por último nas áreas', () => expect(porArea([entregaDe(atividade(1, '2026-12-16T12:00:00Z', null, [])), entregaDe(atividade(2, '2026-12-16T12:00:00Z'))]).at(-1)?.nome).toBe('Sem etiqueta'));
  it('mostra delta igual, positivo e negativo', () => { expect(delta(2, 2, 'n')?.classe).toBe('neutro'); expect(delta(3, 2, 'n')?.texto).toContain('+1'); expect(delta(1, 2, 'n')?.texto).toContain('−1'); });
  it('trata horas como neutras, dias invertidos e pontos no singular', () => { expect(delta(2, 1, 'h')?.classe).toBe('neutro'); expect(delta(1, 2, 'dias')?.classe).toBe('bom'); expect(delta(2, 1, 'pp')?.texto).toContain('1 ponto'); });
  it('arredonda delta de horas em uma casa decimal', () => expect(delta(2.06, 1, 'h')?.texto).toContain('1,1 h'));
});
