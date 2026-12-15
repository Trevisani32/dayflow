import { dataCompleta, dataCurta, lerNumero, quantiaCurta, textoDaQuantia, textoDoNumero } from './quantias';

describe('quantias', () => {
  it('lê moeda brasileira', () => expect(lerNumero('7.900,50')).toBe(7900.5));
  it('lê milhar sem casas', () => expect(lerNumero('1.000')).toBe(1000));
  it('lê ponto decimal', () => expect(lerNumero('2.5')).toBe(2.5));
  it('lê milhões com grupos de milhar', () => { expect(lerNumero('1.000.000')).toBe(1000000); expect(lerNumero('15.000.000')).toBe(15000000); });
  it('aceita espaços e o prefixo da moeda', () => expect(lerNumero(' R$ 12,30 ')).toBe(12.3));
  it('rejeita três ou mais casas decimais', () => { expect(lerNumero('1,234')).toBeNull(); expect(lerNumero('1.2345')).toBeNull(); });
  it('rejeita texto e vazio', () => { expect(lerNumero('abc')).toBeNull(); expect(lerNumero('')).toBeNull(); });
  it('formata moeda com duas casas', () => expect(textoDaQuantia('R$', 7900.5)).toBe('R$ 7.900,50'));
  it('formata unidade com até duas casas', () => expect(textoDaQuantia('km', 7.25)).toBe('7,25 km'));
  it('encurta moeda em milhares e preserva centavos abaixo de mil', () => { expect(quantiaCurta('R$', 12000)).toBe('R$ 12 mil'); expect(quantiaCurta('R$', 900)).toBe('R$ 900,00'); });
  it('encurta quantias sem mostrar a unidade', () => { expect(quantiaCurta('livros', 12)).toBe('12'); expect(quantiaCurta('km', 7.25)).toBe('7,3'); });
  it('preenche campo numérico com vírgula', () => expect(textoDoNumero(12.5)).toBe('12,5'));
  it('formata data sem depender do fuso', () => { expect(dataCurta('2026-12-03')).toBe('03/12'); expect(dataCompleta('2026-12-03')).toBe('03/12/2026'); });
  it('aceita o inteiro cercado de espaços e a moeda com centavos', () => { expect(lerNumero(' 12 ')).toBe(12); expect(lerNumero('R$ 1.234,56')).toBe(1234.56); });
  it('recusa negativo e notação científica', () => { expect(lerNumero('-3')).toBeNull(); expect(lerNumero('1e3')).toBeNull(); });
  it('formata a unidade inteira e compara moeda sem espaço não separável', () => { expect(textoDaQuantia('livros', 11)).toBe('11 livros'); expect(textoDaQuantia('R$', 7900.5).replace(/\u00a0/gu, ' ')).toBe('R$ 7.900,50'); });
  it('não acrescenta unidade ausente à quantia', () => expect(textoDaQuantia(null, 3)).toBe('3'));
  it('encurta mil reais no limite da escala', () => expect(quantiaCurta('R$', 1000)).toBe('R$ 1 mil'));
});
