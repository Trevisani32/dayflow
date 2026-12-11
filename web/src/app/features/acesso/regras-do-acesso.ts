export type CampoDoAcesso = 'nome' | 'email' | 'senha';
export type AcaoDoAcesso = 'entrar' | 'cadastro' | 'esqueci' | 'nova-senha';

export const DOMINIOS = [
  'gmail.com',
  'hotmail.com',
  'outlook.com',
  'yahoo.com.br',
  'yahoo.com',
  'icloud.com',
  'live.com',
  'uol.com.br',
  'bol.com.br',
  'terra.com.br',
] as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function bytes(valor: string): number {
  return new TextEncoder().encode(valor).length;
}

export function primeiroNome(valor: string): string {
  return valor.trim().split(/\s+/)[0]?.slice(0, 18) ?? '';
}

export function regraDoCampo(campo: CampoDoAcesso, valor: string, acao: AcaoDoAcesso): string {
  if (campo === 'email') {
    if (!valor.trim()) return 'Informe o e-mail.';
    return EMAIL.test(valor.trim()) ? '' : 'Confira o e-mail: falta o @ ou o domínio.';
  }
  if (campo === 'nome') {
    if (!valor.trim()) return 'Informe o seu nome.';
    return valor.trim().length > 120 ? 'Use até 120 caracteres.' : '';
  }
  if (!valor) return acao === 'nova-senha' ? 'Informe a nova senha.' : 'Informe a senha.';
  if (acao !== 'entrar' && valor.length < 10) return 'A senha precisa ter pelo menos 10 caracteres.';
  return acao !== 'entrar' && bytes(valor) > 72
    ? 'Senha longa demais. Use até 72 caracteres (letra com acento conta como duas).'
    : '';
}

export function distancia(a: string, b: string): number {
  const linha = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    let anterior = linha[0];
    linha[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const atual = linha[j];
      linha[j] = Math.min(linha[j] + 1, linha[j - 1] + 1, anterior + (a[i - 1] === b[j - 1] ? 0 : 1));
      anterior = atual;
    }
  }
  return linha[b.length];
}

export function sugerirEmail(valor: string): string | null {
  const limpo = valor.trim();
  const arroba = limpo.lastIndexOf('@');
  if (arroba < 1) return null;
  const dominio = limpo.slice(arroba + 1).toLowerCase();
  if (!dominio.includes('.') || DOMINIOS.includes(dominio as (typeof DOMINIOS)[number])) return null;
  let melhor: string | null = null;
  let menor = 3;
  for (const candidato of DOMINIOS) {
    const atual = distancia(dominio, candidato);
    if (atual < menor) {
      menor = atual;
      melhor = candidato;
    }
  }
  return melhor ? limpo.slice(0, arroba + 1) + melhor : null;
}

export function medirSenha(valor: string): { n: number; rotulo: string; regraOk: boolean } {
  if (!valor) return { n: 0, rotulo: '', regraOk: false };
  if (valor.length < 10) return { n: 1, rotulo: 'Curta demais', regraOk: false };
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^\w\s]/].filter((expressao) => expressao.test(valor)).length;
  const n = Math.min(4, 1 + Number(valor.length >= 14) + Number(classes >= 3) + Number(valor.length >= 18));
  return { n, rotulo: ['', 'Fraca', 'Razoável', 'Boa', 'Forte'][n], regraOk: bytes(valor) <= 72 };
}
