import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const senhasIguais: ValidatorFn = (controle: AbstractControl): ValidationErrors | null => {
  const senha = controle.get('novaSenha')?.value ?? controle.get('senha')?.value;
  const confirmacao = controle.get('confirmacao')?.value ?? controle.get('repitaSenha')?.value;
  return senha && confirmacao && senha !== confirmacao ? { senhasDiferentes: true } : null;
};

export function nomeNormalizado(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLocaleLowerCase('pt-BR');
}
