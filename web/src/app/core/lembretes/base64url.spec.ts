import { describe, expect, it } from 'vitest';
import { deBase64Url, mesmosBytes } from './base64url';

describe('base64url', () => {
  it('decodifica uma chave sem preenchimento', () => {
    expect([...deBase64Url('AQID')]).toEqual([1, 2, 3]);
  });

  it('decodifica os caracteres próprios de base64url', () => {
    expect([...deBase64Url('-_8')]).toEqual([251, 255]);
  });

  it('mantém a chave pública de 87 caracteres como ponto de 65 bytes', () => {
    const chave = `B${'A'.repeat(86)}`;
    const bytes = deBase64Url(chave);

    expect(bytes).toHaveLength(65);
    expect(bytes[0]).toBe(4);
  });

  it('aceita texto vazio', () => {
    expect([...deBase64Url('')]).toEqual([]);
  });

  it('cria uma view baseada em ArrayBuffer', () => {
    expect(deBase64Url('AQ').buffer).toBeInstanceOf(ArrayBuffer);
  });

  it('compara bytes iguais, diferentes e buffer nulo', () => {
    const esperado = deBase64Url('AQID');

    expect(mesmosBytes(new Uint8Array([1, 2, 3]).buffer, esperado)).toBe(true);
    expect(mesmosBytes(new Uint8Array([1, 2, 4]).buffer, esperado)).toBe(false);
    expect(mesmosBytes(null, esperado)).toBe(false);
  });

  it('recusa buffers com tamanhos diferentes', () => {
    expect(mesmosBytes(new Uint8Array([1, 2]).buffer, new Uint8Array([1, 2, 3]))).toBe(false);
  });
});
