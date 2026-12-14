import { describe, expect, it } from 'vitest';
import {
  dataValida,
  diaDaSemanaCurto,
  diaPorExtenso,
  gradeDoMes,
  limitarDia,
  limitarPeriodo,
  rotuloDoDia,
  semanaDe,
  somarMeses,
  somarMesesAoDia,
  tituloDaSemana,
  tituloDoMes,
} from './datas-do-calendario';

describe('datas do calendário', () => {
  it('monta fevereiro de 2026 em quatro semanas', () =>
    expect(gradeDoMes('2026-02')).toEqual([
      '2026-02-01', '2026-02-02', '2026-02-03', '2026-02-04', '2026-02-05', '2026-02-06',
      '2026-02-07', '2026-02-08', '2026-02-09', '2026-02-10', '2026-02-11', '2026-02-12',
      '2026-02-13', '2026-02-14', '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18',
      '2026-02-19', '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23', '2026-02-24',
      '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28',
    ]));
  it('monta dezembro de 2026 em cinco semanas', () => {
    const grade = gradeDoMes('2026-12');
    expect([grade.length, grade[0], grade.at(-1)]).toEqual([35, '2026-11-29', '2027-01-02']);
  });
  it('monta agosto de 2026 em seis semanas', () => {
    const grade = gradeDoMes('2026-08');
    expect([grade.length, grade[0], grade.at(-1)]).toEqual([42, '2026-07-26', '2026-09-05']);
  });
  it('monta a semana a partir do domingo', () =>
    expect(semanaDe('2026-12-16')).toEqual([
      '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19',
    ]));
  it('mantém o domingo como início da semana', () =>
    expect(semanaDe('2026-12-13')[0]).toBe('2026-12-13'));
  it('soma meses atravessando o fim do ano', () =>
    expect(somarMeses('2026-12', 1)).toBe('2027-01'));
  it('subtrai meses atravessando o início do ano', () =>
    expect(somarMeses('2026-01', -1)).toBe('2025-12'));
  it('mantém o dia ao somar meses quando ele existe', () =>
    expect(somarMesesAoDia('2026-12-10', 2)).toBe('2027-02-10'));
  it('corta o dia 31 em fevereiro comum', () =>
    expect(somarMesesAoDia('2030-01-31', 1)).toBe('2030-02-28'));
  it('corta o dia 31 em fevereiro bissexto', () =>
    expect(somarMesesAoDia('2028-01-31', 1)).toBe('2028-02-29'));
  it('corta o dia ao voltar para fevereiro', () =>
    expect(somarMesesAoDia('2030-03-31', -1)).toBe('2030-02-28'));
  it('limita a grade de janeiro de 2000', () =>
    expect(limitarPeriodo('1999-12-26', '2000-02-05')).toEqual({ de: '2000-01-01', ate: '2000-02-05' }));
  it('limita a grade de dezembro de 2100', () =>
    expect(limitarPeriodo('2100-11-28', '2101-01-01')).toEqual({ de: '2100-11-28', ate: '2100-12-31' }));
  it('mantém períodos já aceitos', () =>
    expect(limitarPeriodo('2030-02-01', '2030-02-28')).toEqual({ de: '2030-02-01', ate: '2030-02-28' }));
  it('limita dia anterior ao começo permitido', () =>
    expect(limitarDia('1999-12-29')).toBe('2000-01-01'));
  it('formata data civil em UTC', () =>
    expect(diaPorExtenso('2026-12-10')).toBe('quinta-feira, 10 de dezembro'));
  it('abrevia domingo sem ponto', () => expect(diaDaSemanaCurto('2026-12-13')).toBe('dom'));
  it('abrevia sábado sem ponto', () => expect(diaDaSemanaCurto('2026-12-19')).toBe('sáb'));
  it('dá título ao mês', () => expect(tituloDoMes('2026-12')).toBe('dezembro de 2026'));
  it('dá título de semana no mesmo mês', () =>
    expect(tituloDaSemana(semanaDe('2026-12-16'))).toBe('13 a 19 de dezembro de 2026'));
  it('dá título de semana em meses diferentes', () =>
    expect(tituloDaSemana(semanaDe('2026-12-01'))).toBe('29 de novembro a 5 de dezembro de 2026'));
  it('dá título de semana em anos diferentes', () =>
    expect(tituloDaSemana(semanaDe('2026-12-30'))).toBe('27 de dezembro de 2026 a 2 de janeiro de 2027'));
  it('dá os rótulos relativos do dia', () => {
    expect([rotuloDoDia('2026-12-10', '2026-12-10'), rotuloDoDia('2026-12-11', '2026-12-10'), rotuloDoDia('2026-12-12', '2026-12-10')]).toEqual(['hoje', 'amanhã', 'sábado, 12 de dezembro']);
  });
  it('aceita somente datas civis no intervalo', () =>
    expect(['2030-02-28', '2030-02-30', '2030-2-1', '1999-12-31'].map(dataValida)).toEqual([true, false, false, false]));
});
