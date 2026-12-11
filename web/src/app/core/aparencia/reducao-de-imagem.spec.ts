import { describe, expect, it } from 'vitest';
import { medidasReduzidas } from './reducao-de-imagem';

describe('medidasReduzidas', () => {
  it.each([
    [4000, 3000, { largura: 1920, altura: 1440 }],
    [1000, 3000, { largura: 640, altura: 1920 }],
    [800, 600, { largura: 800, altura: 600 }],
  ])('reduz %ix%i sem distorcer a proporção', (largura, altura, esperado) => {
    expect(medidasReduzidas(largura, altura)).toEqual(esperado);
  });
});
