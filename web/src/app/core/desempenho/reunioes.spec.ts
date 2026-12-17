import { describe, expect, it } from 'vitest';
import type { Ocorrencia } from '../calendario/evento';
import type { RegistroDeTempo } from '../tempo/tempo';
import { instanteDeSaoPaulo, minutosDeReuniao } from './reunioes';

const evento = (alteracoes: Partial<Ocorrencia> = {}): Ocorrencia => ({ eventoId: 1, espacoId: 2, titulo: 'Reunião', data: '2026-12-16', inicio: '09:00', fim: '10:00', local: null, repeticao: null, ...alteracoes });
const cronometro = (alteracoes: Partial<RegistroDeTempo> = {}): RegistroDeTempo => ({ id: 1, espacoId: 2, atividadeId: null, atividadeTitulo: null, origem: 'CRONOMETRO', dia: '2026-12-16', minutos: 60, inicio: '2026-12-16T12:30:00Z', fim: '2026-12-16T13:30:00Z', criadoEm: '', ...alteracoes });
const minutos = (eventos: readonly Ocorrencia[], registros: readonly RegistroDeTempo[] = [], agora = Date.parse('2026-12-16T15:00:00Z')) => minutosDeReuniao(eventos, registros, new Set([2]), agora).get(2)?.get('2026-12-16') ?? 0;

describe('reuniões', () => {
  it('converte 09:00 de São Paulo para 12:00Z', () => expect(new Date(instanteDeSaoPaulo('2026-12-16', '09:00')).toISOString()).toBe('2026-12-16T12:00:00.000Z'));
  it('ignora evento sem fim', () => expect(minutos([evento({ fim: null })])).toBe(0));
  it('ignora evento do Pessoal', () => expect(minutos([evento({ espacoId: 1 })])).toBe(0));
  it('não cria série de reunião para o espaço Pessoal', () => expect(minutosDeReuniao([evento({ espacoId: 1 })], [], new Set([2]), Date.parse('2026-12-16T15:00:00Z')).has(1)).toBe(false));
  it('não conta evento futuro', () => expect(minutos([evento()], [], Date.parse('2026-12-16T11:00:00Z'))).toBe(0));
  it('corta reunião em andamento no agora', () => expect(minutos([evento({ fim: '12:00' })], [], Date.parse('2026-12-16T13:30:00Z'))).toBe(90));
  it('conta reunião passada inteira', () => expect(minutos([evento()])).toBe(60));
  it('une reuniões sobrepostas', () => expect(minutos([evento(), evento({ inicio: '09:30', fim: '10:30' })])).toBe(90));
  it('une reuniões encostadas', () => expect(minutos([evento(), evento({ inicio: '10:00', fim: '11:00' })])).toBe(120));
  it('desconta cronômetro do mesmo espaço', () => expect(minutos([evento()], [cronometro({ inicio: '2026-12-16T12:30:00Z', fim: '2026-12-16T13:00:00Z' })])).toBe(30));
  it('não desconta cronômetro de outro espaço', () => expect(minutos([evento()], [cronometro({ espacoId: 3 })])).toBe(60));
  it('não desconta registro manual', () => expect(minutos([evento()], [cronometro({ origem: 'MANUAL' })])).toBe(60));
  it('desconta cronômetro que cobre duas reuniões', () => expect(minutos([evento(), evento({ inicio: '10:30', fim: '11:00' })], [cronometro({ inicio: '2026-12-16T12:00:00Z', fim: '2026-12-16T14:00:00Z' })])).toBe(0));
  it('separa reunião que atravessa a meia-noite', () => { const mapa = minutosDeReuniao([evento({ inicio: '23:00', fim: '01:00' })], [], new Set([2]), Date.parse('2026-12-17T06:00:00Z')).get(2); expect(mapa?.get('2026-12-16')).toBe(60); expect(mapa?.get('2026-12-17')).toBe(60); });
  it('soma ocorrências em dias diferentes de repetição', () => { const mapa = minutosDeReuniao([evento(), evento({ data: '2026-12-17' })], [], new Set([2]), Date.parse('2026-12-18T12:00:00Z')).get(2); expect(mapa?.get('2026-12-16')).toBe(60); expect(mapa?.get('2026-12-17')).toBe(60); });
});
