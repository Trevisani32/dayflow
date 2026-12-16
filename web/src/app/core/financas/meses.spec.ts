import { describe, expect, it } from 'vitest';
import {
  mesCurto,
  mesCurtoMinusculo,
  mesesEntre,
  mesValido,
  nomeDoMes,
  textoDoFim,
  vencimentoNoMes,
} from './meses';

describe('meses das finanças', () => {
  it('aceita somente meses no intervalo suportado', () => {
    expect(mesValido('2026-12')).toBe(true);
    expect(mesValido('2026-13')).toBe(false);
    expect(mesValido('1999-12')).toBe(false);
    expect(mesValido('2101-01')).toBe(false);
    expect(mesValido(null)).toBe(false);
  });
  it('aceita o primeiro mês de 2000 e o último de 2100', () => {
    expect(mesValido('2000-01')).toBe(true);
    expect(mesValido('2100-12')).toBe(true);
  });
  it('mostra o nome extenso do mês', () => expect(nomeDoMes('2026-12')).toBe('Dezembro de 2026'));
  it('mostra os dois formatos curtos', () => {
    expect(mesCurto('2026-12')).toBe('Dez');
    expect(mesCurtoMinusculo('2026-12')).toBe('dez');
  });
  it('forma o texto do fim', () => expect(textoDoFim('2027-03')).toBe('mar 2027'));
  it('limita vencimentos ao último dia de fevereiro', () => {
    expect(vencimentoNoMes('2027-02', 31)).toBe('2027-02-28');
    expect(vencimentoNoMes('2028-02', 31)).toBe('2028-02-29');
  });
  it('lista o intervalo inclusivo de meses', () =>
    expect(mesesEntre('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']));
});
