import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { codigoDoErro, mensagemDoCampo, mensagemDoErro } from './erros-http';

describe('erros HTTP', () => {
  it('lê o código de um ProblemDetail', () => {
    const erro = new HttpErrorResponse({ error: { codigo: 'LIMITE_DE_CONTAS' }, status: 422 });
    expect(codigoDoErro(erro)).toBe('LIMITE_DE_CONTAS');
  });

  it('lê o detalhe de um ProblemDetail', () => {
    const erro = new HttpErrorResponse({ error: { detail: 'Só há duas contas.' }, status: 422 });
    expect(mensagemDoErro(erro)).toBe('Só há duas contas.');
  });

  it('lê a mensagem de campo no formato de mapa', () => {
    const erro = new HttpErrorResponse({
      error: { campos: { nome: 'Informe o nome.' } },
      status: 422,
    });
    expect(mensagemDoCampo(erro, 'nome')).toBe('Informe o nome.');
  });

  it('lê a mensagem de campo no formato de lista e mantém o padrão para erro desconhecido', () => {
    const erro = new HttpErrorResponse({
      error: { campos: [{ campo: 'novaSenha', mensagem: 'Use ao menos 8 caracteres.' }] },
      status: 400,
    });
    expect(mensagemDoCampo(erro, 'novaSenha')).toBe('Use ao menos 8 caracteres.');
    expect(mensagemDoErro(new Error('rede'), 'Tente de novo.')).toBe('Tente de novo.');
  });
});
