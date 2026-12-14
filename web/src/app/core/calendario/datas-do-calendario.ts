import { diasEntre, somarDias } from '../atividades/prazo';

export const LIMITE_INICIAL = '2000-01-01';
export const LIMITE_FINAL = '2100-12-31';

function dataUtc(data: string): Date {
  return new Date(`${data}T00:00:00Z`);
}

function partes(data: string): readonly [number, number, number] {
  const [ano, mes, dia] = data.split('-').map(Number);
  return [ano!, mes!, dia!];
}

function diasNoMes(mes: string): number {
  const [ano, numero] = mes.split('-').map(Number);
  return new Date(Date.UTC(ano!, numero!, 0)).getUTCDate();
}

function formatar(data: string, opcoes: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('pt-BR', { ...opcoes, timeZone: 'UTC' }).format(dataUtc(data));
}

export function diaDaSemana(data: string): number {
  return dataUtc(data).getUTCDay();
}

export function mesDe(data: string): string {
  return data.slice(0, 7);
}

export function somarMeses(mes: string, quantidade: number): string {
  const [ano, numero] = mes.split('-').map(Number);
  const data = new Date(Date.UTC(ano!, numero! - 1 + quantidade, 1));
  return data.toISOString().slice(0, 7);
}

export function somarMesesAoDia(data: string, quantidade: number): string {
  const [, , dia] = partes(data);
  const mes = somarMeses(mesDe(data), quantidade);
  return `${mes}-${String(Math.min(dia, diasNoMes(mes))).padStart(2, '0')}`;
}

export function limitarPeriodo(de: string, ate: string): { readonly de: string; readonly ate: string } {
  return {
    de: de < LIMITE_INICIAL ? LIMITE_INICIAL : de,
    ate: ate > LIMITE_FINAL ? LIMITE_FINAL : ate,
  };
}

export function limitarDia(data: string): string {
  if (data < LIMITE_INICIAL) return LIMITE_INICIAL;
  if (data > LIMITE_FINAL) return LIMITE_FINAL;
  return data;
}

export function gradeDoMes(mes: string): readonly string[] {
  const primeiro = `${mes}-01`;
  const inicio = somarDias(primeiro, -diaDaSemana(primeiro));
  const ultimo = `${mes}-${String(diasNoMes(mes)).padStart(2, '0')}`;
  const fim = somarDias(ultimo, 6 - diaDaSemana(ultimo));
  return Array.from({ length: diasEntre(inicio, fim) + 1 }, (_, indice) =>
    somarDias(inicio, indice),
  );
}

export function semanaDe(data: string): readonly string[] {
  const inicio = somarDias(data, -diaDaSemana(data));
  return Array.from({ length: 7 }, (_, indice) => somarDias(inicio, indice));
}

export function dataValida(texto: string | null): texto is string {
  if (!texto || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const ano = Number(texto.slice(0, 4));
  return ano >= 2000 && ano <= 2100 && somarDias(texto, 0) === texto;
}

export function diaPorExtenso(data: string): string {
  return formatar(data, { weekday: 'long', day: 'numeric', month: 'long' });
}

export function diaDaSemanaCurto(data: string): string {
  return formatar(data, { weekday: 'short' }).replace('.', '');
}

export function tituloDoMes(mes: string): string {
  return formatar(`${mes}-01`, { month: 'long', year: 'numeric' });
}

export function tituloDaSemana(dias: readonly string[]): string {
  const primeiro = dias[0]!;
  const ultimo = dias[6]!;
  const [anoInicial, mesInicial, diaInicial] = partes(primeiro);
  const [anoFinal, mesFinal, diaFinal] = partes(ultimo);
  const mesInicialPorExtenso = formatar(primeiro, { month: 'long' });
  const mesFinalPorExtenso = formatar(ultimo, { month: 'long' });
  if (anoInicial === anoFinal && mesInicial === mesFinal) {
    return `${diaInicial} a ${diaFinal} de ${mesFinalPorExtenso} de ${anoFinal}`;
  }
  if (anoInicial === anoFinal) {
    return `${diaInicial} de ${mesInicialPorExtenso} a ${diaFinal} de ${mesFinalPorExtenso} de ${anoFinal}`;
  }
  return `${diaInicial} de ${mesInicialPorExtenso} de ${anoInicial} a ${diaFinal} de ${mesFinalPorExtenso} de ${anoFinal}`;
}

export function rotuloDoDia(data: string, hoje: string): string {
  if (data === hoje) return 'hoje';
  if (data === somarDias(hoje, 1)) return 'amanhã';
  return diaPorExtenso(data);
}
