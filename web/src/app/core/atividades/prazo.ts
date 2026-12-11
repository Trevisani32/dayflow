import { Atividade } from './atividade';

const fuso = 'America/Sao_Paulo';

function partes(instante: Date, opcoes: Intl.DateTimeFormatOptions): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: fuso, ...opcoes })
      .formatToParts(instante)
      .filter((parte) => parte.type !== 'literal')
      .map((parte) => [parte.type, parte.value]),
  );
}

export function dataCivil(instante: Date): string {
  const data = partes(instante, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${data['year']}-${data['month']}-${data['day']}`;
}

export function horaCivil(instante: Date): string {
  const hora = partes(instante, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return `${hora['hour']}:${hora['minute']}`;
}

export function somarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  const resultado = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return resultado.toISOString().slice(0, 10);
}

export function diasEntre(de: string, ate: string): number {
  const inicio = Date.parse(`${de}T00:00:00Z`);
  const fim = Date.parse(`${ate}T00:00:00Z`);
  return Math.round((fim - inicio) / 86_400_000);
}

export function atrasada(
  atividade: Pick<Atividade, 'coluna' | 'prazo' | 'prazoHora'>,
  agora: Date,
): boolean {
  if (atividade.coluna === 'FEITO' || !atividade.prazo) return false;
  const hoje = dataCivil(agora);
  if (atividade.prazo < hoje) return true;
  return (
    atividade.prazo === hoje && !!atividade.prazoHora && atividade.prazoHora < horaCivil(agora)
  );
}

export function diasDeAtraso(atividade: Pick<Atividade, 'prazo'>, agora: Date): number {
  return atividade.prazo ? Math.max(0, diasEntre(atividade.prazo, dataCivil(agora))) : 0;
}

export function textoDoAtraso(atividade: Pick<Atividade, 'prazo'>, agora: Date): string {
  const dias = diasDeAtraso(atividade, agora);
  if (!dias) return 'Atrasada';
  return `Atrasada ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

export function textoDoPrazo(
  atividade: Pick<Atividade, 'prazo' | 'prazoHora' | 'coluna'>,
  agora: Date,
): string | null {
  if (!atividade.prazo) return null;
  if (atrasada(atividade, agora)) return 'Atrasada';
  const hoje = dataCivil(agora);
  const texto =
    atividade.prazo === hoje
      ? 'Hoje'
      : atividade.prazo === somarDias(hoje, 1)
        ? 'Amanhã'
        : new Intl.DateTimeFormat('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            timeZone: 'UTC',
          }).format(new Date(`${atividade.prazo}T00:00:00Z`));
  return atividade.prazoHora ? `${texto} às ${atividade.prazoHora}` : texto;
}

export function textoDaConclusao(concluidaEm: string | null, agora: Date): string {
  if (!concluidaEm) return '';
  const dias = diasEntre(dataCivil(new Date(concluidaEm)), dataCivil(agora));
  if (dias === 0) return 'Concluída hoje';
  if (dias === 1) return 'Concluída ontem';
  return `Concluída há ${dias} dias`;
}

export function noFeitoRecente(concluidaEm: string | null, agora: Date): boolean {
  return !!concluidaEm && diasEntre(dataCivil(new Date(concluidaEm)), dataCivil(agora)) <= 30;
}

export function concluidaHoje(
  atividade: Pick<Atividade, 'coluna' | 'concluidaEm'>,
  agora: Date,
): boolean {
  return (
    atividade.coluna === 'FEITO' &&
    !!atividade.concluidaEm &&
    dataCivil(new Date(atividade.concluidaEm)) === dataCivil(agora)
  );
}

export function paraHoje(lista: readonly Atividade[], agora: Date): Atividade[] {
  const hoje = dataCivil(agora);
  return lista
    .filter(
      (atividade) =>
        (!!atividade.prazo && atividade.coluna !== 'FEITO' && atividade.prazo <= hoje) ||
        (!!atividade.prazo && concluidaHoje(atividade, agora)),
    )
    .sort(
      (a, b) =>
        a.prazo!.localeCompare(b.prazo!) ||
        (a.prazoHora ?? '99:99').localeCompare(b.prazoHora ?? '99:99') ||
        a.id - b.id,
    );
}

export function prazoPorExtenso(prazo: string, hora: string | null): string {
  const texto = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${prazo}T00:00:00Z`));
  const data = texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1);
  return hora ? `${data} às ${hora}` : data;
}
