import { describe, expect, it } from 'vitest';
import { sobreCor } from './contraste';

describe('sobreCor', () => {
  it.each([
    ['#16161b', '#ffffff'],
    ['#ffffff', '#16161b'],
    ['#7c5cff', '#ffffff'],
    ['#ff6b3d', '#16161b'],
  ])('calcula texto legível sobre %s', (cor, esperado) => {
    expect(sobreCor(cor)).toBe(esperado);
  });
});
