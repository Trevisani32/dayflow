import { describe, expect, it } from 'vitest';
import { dataPorExtenso } from './data-por-extenso';

describe('dataPorExtenso', () => {
  it.each([
    ['2026-12-09T12:00:00Z', 'Quarta-feira, 9 de dezembro'],
    ['2026-12-10T02:30:00Z', 'Quarta-feira, 9 de dezembro'],
    ['2026-12-10T03:00:00Z', 'Quinta-feira, 10 de dezembro'],
  ])('formata %s no fuso do negócio sem incluir ano', (instant, esperado) => {
    expect(dataPorExtenso(new Date(instant))).toBe(esperado);
  });
});
