import { describe, expect, it } from 'vitest';
import { PALETA_DE_TRABALHOS, primeiraCorLivre } from './espaco';

describe('paleta de trabalhos', () => {
  it('mantém as oito cores na ordem contratada pela API', () => {
    expect(PALETA_DE_TRABALHOS.map((opcao) => opcao.cor)).toEqual([
      '#0f9b8e',
      '#2f80ed',
      '#e8590c',
      '#d6336c',
      '#4c6ef5',
      '#b7791f',
      '#0c8599',
      '#5f6b7a',
    ]);
  });

  it('escolhe a primeira cor que ainda não aparece nos espaços', () => {
    expect(primeiraCorLivre([PALETA_DE_TRABALHOS[0].cor])).toBe(PALETA_DE_TRABALHOS[1].cor);
  });

  it('volta à primeira cor quando a paleta está toda usada', () => {
    expect(primeiraCorLivre(PALETA_DE_TRABALHOS.map((opcao) => opcao.cor))).toBe(
      PALETA_DE_TRABALHOS[0].cor,
    );
  });
});
