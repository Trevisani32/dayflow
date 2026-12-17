import { describe, expect, it } from 'vitest';
import { relogioDecorrido, textoDasHoras, textoDosMinutos, umaCasa } from './formatos';

describe('formatos de tempo', () => {
  it('mostra 59 minutos sem horas', () => expect(textoDosMinutos(59)).toBe('59 min'));
  it('troca 60 minutos por uma hora', () => expect(textoDosMinutos(60)).toBe('1 h'));
  it('mantém o resto acima de uma hora', () => expect(textoDosMinutos(61)).toBe('1 h 1 min'));
  it('arredonda 1,04 hora para uma casa', () => expect(textoDasHoras(1.04)).toBe('1 h'));
  it('arredonda 1,05 hora para uma casa', () => expect(textoDasHoras(1.05)).toBe('1,1 h'));
  it('não mostra decimal para horas inteiras', () => expect(textoDasHoras(2)).toBe('2 h'));
  it('formata cinco segundos com minuto preenchido', () => expect(relogioDecorrido(5_000)).toBe('00:05'));
  it('formata hora, minuto e segundo', () => { expect(relogioDecorrido(3_605_000)).toBe('1:00:05'); expect(umaCasa(1.05)).toBe('1,1'); });
});
