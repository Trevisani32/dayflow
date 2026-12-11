import { FormControl, FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { nomeNormalizado, senhasIguais } from './validadores';

describe('validadores', () => {
  it('marca senhas diferentes com os campos da criação de senha', () => {
    const formulario = new FormGroup(
      { novaSenha: new FormControl('uma'), confirmacao: new FormControl('outra') },
      { validators: senhasIguais },
    );
    expect(formulario.hasError('senhasDiferentes')).toBe(true);
  });

  it('aceita senhas iguais e também os nomes usados pelo Flux', () => {
    const formulario = new FormGroup(
      { senha: new FormControl('mesma'), repitaSenha: new FormControl('mesma') },
      { validators: senhasIguais },
    );
    expect(formulario.errors).toBeNull();
  });

  it('normaliza espaços, maiúsculas e acentos no nome', () => {
    expect(nomeNormalizado('  Lója  ')).toBe('loja');
  });
});
