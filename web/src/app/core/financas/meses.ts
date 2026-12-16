import { somarMeses } from '../calendario/datas-do-calendario';

export function mesValido(texto: string | null): texto is string {
  if (!texto || !/^\d{4}-(0[1-9]|1[0-2])$/u.test(texto)) return false;
  const ano = Number(texto.slice(0, 4));
  return ano >= 2000 && ano <= 2100;
}

export function somarMes(mes: string, quantidade: number): string {
  return somarMeses(mes, quantidade);
}

export function mesesEntre(de: string, ate: string): readonly string[] {
  const meses: string[] = [];
  for (let atual = de; atual <= ate; atual = somarMes(atual, 1)) meses.push(atual);
  return meses;
}

function dataDoMes(mes: string): Date {
  return new Date(`${mes}-01T00:00:00Z`);
}

function primeiraMaiuscula(texto: string): string {
  return texto ? texto[0]!.toLocaleUpperCase('pt-BR') + texto.slice(1) : texto;
}

export function nomeDoMes(mes: string): string {
  return primeiraMaiuscula(
    new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      dataDoMes(mes),
    ),
  );
}

export function mesCurto(mes: string): string {
  return primeiraMaiuscula(
    new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
      .format(dataDoMes(mes))
      .replace('.', ''),
  );
}

export function mesCurtoMinusculo(mes: string): string {
  return mesCurto(mes).toLocaleLowerCase('pt-BR');
}

export function textoDoFim(ultimoMes: string): string {
  return `${mesCurtoMinusculo(ultimoMes)} ${ultimoMes.slice(0, 4)}`;
}

export function vencimentoNoMes(mes: string, dia: number): string {
  const [ano, numero] = mes.split('-').map(Number);
  const dias = new Date(Date.UTC(ano!, numero!, 0)).getUTCDate();
  return `${mes}-${String(Math.min(dia, dias)).padStart(2, '0')}`;
}
