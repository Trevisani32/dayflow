import { describe, expect, it } from 'vitest';
import { inicial } from './inicial';

describe('inicial', () => {
  it('usa a primeira letra do nome ignorando espaço inicial', () => {
    expect(inicial('  Dono DayFlow')).toBe('D');
  });

  it('usa alternativa quando não há nome', () => {
    expect(inicial('   ')).toBe('?');
  });
});
