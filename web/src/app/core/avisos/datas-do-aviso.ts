import { dataCivil, diasEntre } from '../atividades/prazo';
import { Aviso } from './aviso';

export function vigente(aviso: Pick<Aviso, 'validade'>, hoje: string): boolean {
  return aviso.validade === null || aviso.validade >= hoje;
}

export function quandoFoiPublicado(criadoEm: string, agora: Date): string {
  const dias = diasEntre(dataCivil(new Date(criadoEm)), dataCivil(agora));
  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'Ontem';
  return `Há ${dias} dias`;
}

export function textoDaValidade(validade: string): string {
  return `até ${validade.slice(8, 10)}/${validade.slice(5, 7)}`;
}

export function ordenarAvisos(avisos: readonly Aviso[]): Aviso[] {
  return [...avisos].sort(
    (a, b) =>
      Number(b.fixado) - Number(a.fixado) ||
      Date.parse(b.criadoEm) - Date.parse(a.criadoEm) ||
      b.id - a.id,
  );
}

export function rotacao(id: number): string {
  return ['-1.2deg', '0.9deg', '-0.5deg', '1.1deg', '-0.9deg', '0.5deg'][id % 6];
}
