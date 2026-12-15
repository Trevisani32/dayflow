import { describe, expect, it } from 'vitest';
import { APARENCIA_PADRAO, CANTOS, FONTES } from './aparencia';
import { atributosDaAparencia, variaveisDaAparencia } from './variaveis';

describe('variáveis da aparência', () => {
  const cores = { pessoal: '#7c5cff', trabalho: '#0f9b8e' };

  it('mantém os nomes, famílias e rótulos das fontes do protótipo aprovado', () => {
    expect(FONTES).toMatchObject({
      jakarta: {
        nome: 'Plus Jakarta Sans',
        titulo: '"Plus Jakarta Sans", system-ui',
        texto: '"Plus Jakarta Sans", system-ui',
        descricao: 'Moderna e equilibrada',
      },
      outfit: { descricao: 'Geométrica e limpa' },
      dm: { descricao: 'Discreta e fácil de ler' },
      nunito: { descricao: 'Arredondada e amigável' },
      grotesk: { descricao: 'Técnica, com personalidade' },
      fraunces: {
        texto: '"DM Sans", system-ui',
        descricao: 'Títulos com serifa e texto leve',
      },
    });
  });

  it.each(Object.entries(FONTES))('mapeia a fonte %s para as variáveis CSS', (fonte, dados) => {
    const variaveis = variaveisDaAparencia(
      { ...APARENCIA_PADRAO, fonte: fonte as keyof typeof FONTES },
      cores,
    );
    expect(variaveis['--ft']).toBe(dados.titulo);
    expect(variaveis['--fb']).toBe(dados.texto);
  });

  it.each(Object.entries(CANTOS))('mapeia os cantos %s para o raio CSS', (cantos, dados) => {
    const variaveis = variaveisDaAparencia(
      { ...APARENCIA_PADRAO, cantos: cantos as keyof typeof CANTOS },
      cores,
    );
    expect(variaveis['--r']).toBe(dados.valor);
  });

  it('troca imagem sem arquivo por aurora', () => {
    const atributos = atributosDaAparencia({ ...APARENCIA_PADRAO, fundo: 'imagem' }, false, false);
    expect(atributos['data-fundo']).toBe('aurora');
  });

  it('remove data-theme quando o tema é automático', () => {
    const atributos = atributosDaAparencia(APARENCIA_PADRAO, true, false);
    expect(atributos['data-theme']).toBeNull();
    expect(atributos['data-esc']).toBe('dark');
  });
});
