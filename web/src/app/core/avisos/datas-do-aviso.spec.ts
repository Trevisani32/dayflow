import { describe, expect, it } from 'vitest';
import { Aviso } from './aviso';
import { ordenarAvisos, quandoFoiPublicado, rotacao, textoDaValidade, vigente } from './datas-do-aviso';

function aviso(parcial: Partial<Aviso> = {}): Aviso {
  return { id: 1, espacoId: 1, texto: 'Aviso', cor: 'AMARELO', fixado: false, validade: null, criadoEm: '2026-12-10T10:00:00Z', atualizadoEm: '2026-12-10T10:00:00Z', ...parcial };
}

describe('datas do aviso', () => {
  it('considera vigente sem validade', () => expect(vigente(aviso(), '2026-12-10')).toBe(true));
  it('considera vigente na data limite', () => expect(vigente(aviso({ validade: '2026-12-10' }), '2026-12-10')).toBe(true));
  it('considera vencido no dia seguinte', () => expect(vigente(aviso({ validade: '2026-12-09' }), '2026-12-10')).toBe(false));
  it('mostra Hoje para publicação no mesmo dia paulista', () => expect(quandoFoiPublicado('2026-12-10T02:59:00Z', new Date('2026-12-10T02:59:30Z'))).toBe('Hoje'));
  it('mostra Ontem mesmo com menos de 24 horas', () => expect(quandoFoiPublicado('2026-12-10T02:59:00Z', new Date('2026-12-10T03:01:00Z'))).toBe('Ontem'));
  it('mostra dias passados pelo calendário', () => expect(quandoFoiPublicado('2026-12-07T15:00:00Z', new Date('2026-12-10T15:00:00Z'))).toBe('Há 3 dias'));
  it('usa a data de São Paulo para instante que já é outro dia UTC', () => expect(quandoFoiPublicado('2026-12-11T01:00:00Z', new Date('2026-12-11T02:00:00Z'))).toBe('Hoje'));
  it('formata a validade sem converter fuso', () => expect(textoDaValidade('2026-12-05')).toBe('até 05/12'));
  it('ordena fixados primeiro mesmo quando são mais antigos e têm menor id', () => expect(ordenarAvisos([aviso({ id: 2, criadoEm: '2026-12-10T10:00:00Z' }), aviso({ id: 1, fixado: true, criadoEm: '2026-12-09T10:00:00Z' })]).map((item) => item.id)).toEqual([1, 2]));
  it('ordena pela criação com Date.parse antes do desempate por id', () => expect(ordenarAvisos([aviso({ id: 2, criadoEm: '2026-12-10T10:00:00Z' }), aviso({ id: 1, criadoEm: '2026-12-10T10:00:00.500Z' })]).map((item) => item.id)).toEqual([1, 2]));
  it('desempata avisos pelo id decrescente', () => expect(ordenarAvisos([aviso({ id: 1 }), aviso({ id: 2 })]).map((item) => item.id)).toEqual([2, 1]));
  it('repete a sequência de rotação a cada seis avisos', () => expect([rotacao(0), rotacao(5), rotacao(6)]).toEqual(['-1.2deg', '0.5deg', '-1.2deg']));
});
