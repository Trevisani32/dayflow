import { describe, expect, it } from 'vitest';
import { inicioDoHistorico, janela, janelas, rotuloDaJanela, semanasDoHoje } from './janelas';

describe('janelas do desempenho', () => {
  const hoje = '2026-12-16';
  it('faz a janela 11 terminar hoje e começar seis dias antes', () => expect(janela(hoje, 11)).toMatchObject({ inicio: '2026-12-10', fim: hoje, atual: true }));
  it('chama o período atual de Esta', () => expect(janela(hoje, 11).curto).toBe('Esta'));
  it('explica que a janela atual vai até hoje', () => expect(janela(hoje, 11).longo).toContain('a hoje'));
  it('calcula a janela 8', () => expect(janela(hoje, 8)).toMatchObject({ inicio: '2026-11-19', fim: '2026-11-25' }));
  it('retorna os índices 8 a 11 para quatro semanas', () => expect(janelas(hoje, 4).map((item) => item.indice)).toEqual([8, 9, 10, 11]));
  it('retorna todos os índices para doze semanas', () => expect(janelas(hoje, 12).map((item) => item.indice)).toEqual(Array.from({ length: 12 }, (_, indice) => indice)));
  it('dá rótulo curto à janela atual e rótulo com datas às outras', () => { expect(rotuloDaJanela(hoje, 11)).toBe('últimos 7 dias'); expect(rotuloDaJanela(hoje, 10)).toMatch(/a/); });
  it('atravessa a virada do ano e oferece as seis semanas do Hoje', () => { expect(inicioDoHistorico('2027-01-02')).toBe('2026-10-11'); expect(semanasDoHoje(hoje)).toHaveLength(6); });
});
