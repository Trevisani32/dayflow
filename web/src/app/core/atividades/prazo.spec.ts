import { describe, expect, it } from 'vitest';
import { Atividade } from './atividade';
import {
  atrasada,
  concluidaHoje,
  dataCivil,
  noFeitoRecente,
  paraHoje,
  prazoPorExtenso,
  textoDoAtraso,
  textoDoPrazo,
} from './prazo';

const agora = new Date('2026-12-10T17:31:00.000Z');
function atividade(parcial: Partial<Atividade> = {}): Atividade {
  return {
    id: 1,
    espacoId: 1,
    titulo: 'Atividade',
    descricao: null,
    prazo: null,
    prazoHora: null,
    prioridade: 'MEDIA',
    coluna: 'A_FAZER',
    etiquetas: [],
    itens: [],
    iniciadaEm: null,
    concluidaEm: null,
    criadoEm: '2026-12-01T12:00:00Z',
    atualizadoEm: '2026-12-01T12:00:00Z',
    ...parcial,
  };
}

describe('prazo', () => {
  it('calcula a data civil no fuso de São Paulo', () =>
    expect(dataCivil(new Date('2026-12-10T02:30:00Z'))).toBe('2026-12-09'));
  it('não marca atividade sem prazo como atrasada', () =>
    expect(atrasada(atividade(), agora)).toBe(false));
  it('marca ontem sem hora como atrasada', () =>
    expect(atrasada(atividade({ prazo: '2026-12-09' }), agora)).toBe(true));
  it('mantém prazo de hoje sem hora dentro do prazo', () =>
    expect(atrasada(atividade({ prazo: '2026-12-10' }), new Date('2026-12-11T02:59:00Z'))).toBe(
      false,
    ));
  it('atrasa no minuto seguinte à hora do prazo', () =>
    expect(atrasada(atividade({ prazo: '2026-12-10', prazoHora: '14:30' }), agora)).toBe(true));
  it('não atrasa exatamente na hora do prazo', () =>
    expect(
      atrasada(
        atividade({ prazo: '2026-12-10', prazoHora: '14:30' }),
        new Date('2026-12-10T17:30:00Z'),
      ),
    ).toBe(false));
  it('não atrasa atividade feita', () =>
    expect(atrasada(atividade({ coluna: 'FEITO', prazo: '2026-12-01' }), agora)).toBe(false));
  it('nomeia atraso sem dias completos', () =>
    expect(textoDoAtraso(atividade({ prazo: '2026-12-10' }), agora)).toBe('Atrasada'));
  it('nomeia atraso de um dia', () =>
    expect(textoDoAtraso(atividade({ prazo: '2026-12-09' }), agora)).toBe('Atrasada 1 dia'));
  it('nomeia atraso de vários dias', () =>
    expect(textoDoAtraso(atividade({ prazo: '2026-12-07' }), agora)).toBe('Atrasada 3 dias'));
  it('formata prazo de hoje com hora', () =>
    expect(textoDoPrazo(atividade({ prazo: '2026-12-10', prazoHora: '18:00' }), agora)).toBe(
      'Hoje às 18:00',
    ));
  it('formata amanhã', () =>
    expect(textoDoPrazo(atividade({ prazo: '2026-12-11' }), agora)).toBe('Amanhã'));
  it('formata data distante em UTC', () =>
    expect(textoDoPrazo(atividade({ prazo: '2026-12-22' }), agora)).toBe('22/12'));
  it('escreve prazo por extenso em UTC, diferente de um fuso fora de UTC', () => {
    const foraDeUtc = new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'America/Los_Angeles',
    }).format(new Date('2026-12-10T00:00:00Z'));

    expect(foraDeUtc).toMatch(/^quarta-feira, 9 de dezembro$/);
    expect(prazoPorExtenso('2026-12-10', null)).toMatch(/^Quinta-feira, 10 de dezembro$/);
  });
  it('mantém feito no trigésimo dia', () =>
    expect(noFeitoRecente('2026-11-10T12:00:00Z', agora)).toBe(true));
  it('remove feito no trigésimo primeiro dia', () =>
    expect(noFeitoRecente('2026-11-09T12:00:00Z', agora)).toBe(false));
  it('reconhece conclusão na virada paulista', () => {
    expect(
      concluidaHoje(
        atividade({ coluna: 'FEITO', concluidaEm: '2026-12-10T02:59:00Z' }),
        new Date('2026-12-10T03:00:00Z'),
      ),
    ).toBe(false);
    expect(
      concluidaHoje(
        atividade({ coluna: 'FEITO', concluidaEm: '2026-12-10T03:00:00Z' }),
        new Date('2026-12-10T03:00:00Z'),
      ),
    ).toBe(true);
  });
  it('filtra para hoje e exclui a concluída ontem', () => {
    const resultado = paraHoje(
      [
        atividade({ id: 4, prazo: '2026-12-11' }),
        atividade({ id: 1, prazo: '2026-12-09' }),
        atividade({ id: 2, prazo: '2026-12-10' }),
        atividade({
          id: 3,
          coluna: 'FEITO',
          prazo: '2026-12-20',
          concluidaEm: '2026-12-10T14:00:00Z',
        }),
        atividade({
          id: 5,
          coluna: 'FEITO',
          prazo: '2026-12-09',
          concluidaEm: '2026-12-09T14:00:00Z',
        }),
        atividade({ id: 6 }),
      ],
      agora,
    );

    expect(resultado.map((item) => item.id)).toEqual([1, 2, 3]);
  });

  it('ordena para hoje por prazo, hora e id mesmo com a entrada fora de ordem', () => {
    const resultado = paraHoje(
      [
        atividade({ id: 5, prazo: '2026-12-10' }),
        atividade({ id: 3, prazo: '2026-12-10', prazoHora: '14:30' }),
        atividade({ id: 1, prazo: '2026-12-09' }),
        atividade({ id: 2, prazo: '2026-12-10', prazoHora: '14:30' }),
        atividade({ id: 4, prazo: '2026-12-10', prazoHora: '09:00' }),
      ],
      agora,
    );

    expect(resultado.map((item) => item.id)).toEqual([1, 4, 2, 3, 5]);
  });
});
