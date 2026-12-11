import { HttpErrorResponse } from '@angular/common/http';

interface Problema {
  readonly codigo?: string;
  readonly detail?: string;
  readonly campos?:
    | Readonly<Record<string, string>>
    | readonly { readonly campo?: string; readonly mensagem?: string }[];
}

export function codigoDoErro(erro: unknown): string | null {
  return erro instanceof HttpErrorResponse && typeof erro.error?.codigo === 'string'
    ? erro.error.codigo
    : null;
}

export function mensagemDoErro(
  erro: unknown,
  padrao = 'Não foi possível concluir. Tente novamente.',
): string {
  if (!(erro instanceof HttpErrorResponse)) {
    return padrao;
  }
  return typeof erro.error?.detail === 'string' ? erro.error.detail : padrao;
}

export function mensagemDoCampo(erro: unknown, campo: string): string | null {
  if (!(erro instanceof HttpErrorResponse)) {
    return null;
  }
  const problema = erro.error as Problema;
  if (Array.isArray(problema.campos)) {
    return problema.campos.find((item) => item.campo === campo)?.mensagem ?? null;
  }
  const campos = problema.campos;
  return campos && !Array.isArray(campos)
    ? ((campos as Readonly<Record<string, string>>)[campo] ?? null)
    : null;
}
