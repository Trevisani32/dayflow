import { describe, expect, it } from 'vitest';

import { medirSenha, primeiroNome, regraDoCampo, sugerirEmail } from './regras-do-acesso';

describe('regras do acesso', () => {
  it('mostra a mensagem de nome obrigatório', () => {
    expect(regraDoCampo('nome', '', 'cadastro')).toBe('Informe o seu nome.');
  });

  it('mostra a mensagem de nome longo', () => {
    expect(regraDoCampo('nome', 'a'.repeat(121), 'cadastro')).toBe('Use até 120 caracteres.');
  });

  it('mostra as mensagens de email obrigatório e inválido', () => {
    expect(regraDoCampo('email', '', 'cadastro')).toBe('Informe o e-mail.');
    expect(regraDoCampo('email', 'ana@sem-dominio', 'cadastro')).toBe('Confira o e-mail: falta o @ ou o domínio.');
  });

  it('valida a senha em cada ação e por bytes', () => {
    expect(regraDoCampo('senha', '', 'cadastro')).toBe('Informe a senha.');
    expect(regraDoCampo('senha', '', 'nova-senha')).toBe('Informe a nova senha.');
    expect(regraDoCampo('senha', '123456789', 'cadastro')).toBe('A senha precisa ter pelo menos 10 caracteres.');
    expect(regraDoCampo('senha', '123456789', 'entrar')).toBe('');
    expect(regraDoCampo('senha', 'ç'.repeat(37), 'cadastro')).toBe(
      'Senha longa demais. Use até 72 caracteres (letra com acento conta como duas).',
    );
  });

  it('sugere gmail quando o domínio está com as letras trocadas', () => {
    expect(sugerirEmail('ana@gmial.com')).toBe('ana@gmail.com');
  });

  it('sugere hotmail quando o domínio está com as letras trocadas', () => {
    expect(sugerirEmail('ana@hotmal.com')).toBe('ana@hotmail.com');
  });

  it('não sugere para domínio correto, sem ponto ou distante', () => {
    expect(sugerirEmail('ana@gmail.com')).toBeNull();
    expect(sugerirEmail('ana@gmail')).toBeNull();
    expect(sugerirEmail('ana@exemplo-distante.org')).toBeNull();
  });

  it('mede senha vazia', () => {
    expect(medirSenha('')).toEqual({ n: 0, rotulo: '', regraOk: false });
  });

  it('mede senha curta', () => {
    expect(medirSenha('curta')).toEqual({ n: 1, rotulo: 'Curta demais', regraOk: false });
  });

  it('mede senha fraca', () => {
    expect(medirSenha('abcdefghij')).toEqual({ n: 1, rotulo: 'Fraca', regraOk: true });
  });

  it('mede senha razoável', () => {
    expect(medirSenha('Abcdefgh12')).toEqual({ n: 2, rotulo: 'Razoável', regraOk: true });
  });

  it('mede senha boa', () => {
    expect(medirSenha('Abcdefgh1234!x')).toEqual({ n: 3, rotulo: 'Boa', regraOk: true });
  });

  it('mede senha forte', () => {
    expect(medirSenha('Senha-bem-forte-123!')).toEqual({ n: 4, rotulo: 'Forte', regraOk: true });
  });

  it('aceita regra somente com 10 a 72 bytes', () => {
    expect(medirSenha('123456789').regraOk).toBe(false);
    expect(medirSenha('ç'.repeat(37)).regraOk).toBe(false);
    expect(medirSenha('abcdefghij').regraOk).toBe(true);
  });

  it('extrai o primeiro nome sem os espaços', () => {
    expect(primeiroNome('  Ana Maria ')).toBe('Ana');
  });
});
