import { dataCivil, somarDias } from '../atividades/prazo';
import type { Ocorrencia } from '../calendario/evento';
import type { RegistroDeTempo } from '../tempo/tempo';

interface Intervalo { readonly inicio: number; readonly fim: number }

function partesDoFuso(instante: number): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(new Date(instante)).filter((parte) => parte.type !== 'literal').map((parte) => [parte.type, parte.value]),
  );
}

export function instanteDeSaoPaulo(data: string, hora: string): number {
  const [ano, mes, dia] = data.split('-').map(Number);
  const [horas, minutos] = hora.split(':').map(Number);
  const palpite = Date.UTC(ano!, mes! - 1, dia!, horas!, minutos!);
  const partes = partesDoFuso(palpite);
  const devolvido = Date.UTC(Number(partes['year']), Number(partes['month']) - 1, Number(partes['day']), Number(partes['hour']), Number(partes['minute']));
  return palpite - (devolvido - palpite);
}

function unir(intervalos: readonly Intervalo[]): readonly Intervalo[] {
  const ordenados = [...intervalos].filter((item) => item.fim > item.inicio).sort((a, b) => a.inicio - b.inicio || a.fim - b.fim);
  const unidos: Intervalo[] = [];
  for (const atual of ordenados) {
    const anterior = unidos.at(-1);
    if (anterior && atual.inicio <= anterior.fim) {
      unidos[unidos.length - 1] = { inicio: anterior.inicio, fim: Math.max(anterior.fim, atual.fim) };
    } else unidos.push(atual);
  }
  return unidos;
}

function intersecao(a: Intervalo, b: Intervalo): number {
  return Math.max(0, Math.min(a.fim, b.fim) - Math.max(a.inicio, b.inicio));
}

function porDia(intervalos: readonly Intervalo[]): ReadonlyMap<string, readonly Intervalo[]> {
  const mapa = new Map<string, Intervalo[]>();
  for (const intervalo of intervalos) {
    let cursor = intervalo.inicio;
    while (cursor < intervalo.fim) {
      const data = dataCivil(new Date(cursor));
      const proximo = instanteDeSaoPaulo(somarDias(data, 1), '00:00');
      const fim = Math.min(intervalo.fim, proximo);
      const existentes = mapa.get(data) ?? [];
      existentes.push({ inicio: cursor, fim });
      mapa.set(data, existentes);
      cursor = fim;
    }
  }
  return mapa;
}

export function minutosDeReuniao(
  ocorrencias: readonly Ocorrencia[],
  registros: readonly RegistroDeTempo[],
  trabalhos: ReadonlySet<number>,
  agora: number,
): ReadonlyMap<number, ReadonlyMap<string, number>> {
  const porEspaco = new Map<number, Intervalo[]>();
  for (const ocorrencia of ocorrencias) {
    if (!ocorrencia.inicio || !ocorrencia.fim || !trabalhos.has(ocorrencia.espacoId)) continue;
    const inicio = instanteDeSaoPaulo(ocorrencia.data, ocorrencia.inicio);
    const fimCivil = instanteDeSaoPaulo(ocorrencia.data, ocorrencia.fim);
    const fim = Math.min(fimCivil <= inicio ? instanteDeSaoPaulo(somarDias(ocorrencia.data, 1), ocorrencia.fim) : fimCivil, agora);
    if (fim <= inicio) continue;
    const existentes = porEspaco.get(ocorrencia.espacoId) ?? [];
    existentes.push({ inicio, fim });
    porEspaco.set(ocorrencia.espacoId, existentes);
  }
  const resposta = new Map<number, ReadonlyMap<string, number>>();
  for (const [espacoId, reunioes] of porEspaco) {
    const cronometros = unir(registros.filter((registro) => registro.espacoId === espacoId && registro.origem === 'CRONOMETRO' && registro.inicio && registro.fim).map((registro) => ({ inicio: Date.parse(registro.inicio!), fim: Date.parse(registro.fim!) })));
    const minutos = new Map<string, number>();
    for (const [data, intervalos] of porDia(unir(reunioes))) {
      const milissegundos = intervalos.reduce((soma, intervalo) => soma + intervalo.fim - intervalo.inicio - cronometros.reduce((desconto, cronometro) => desconto + intersecao(intervalo, cronometro), 0), 0);
      minutos.set(data, Math.max(0, milissegundos / 60_000));
    }
    resposta.set(espacoId, minutos);
  }
  return resposta;
}
