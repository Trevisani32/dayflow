import { dataCivil, diasEntre, somarDias } from '../atividades/prazo';
import type { RegistroDeTempo } from '../tempo/tempo';
import type { Agregado, AtividadeConcluida, Delta, DiaDoItem, Entrega, LinhaDeTempo, ResumoDoItem } from './desempenho';
import { textoDasHoras } from '../tempo/formatos';

export function entregaDe(atividade: AtividadeConcluida): Entrega {
  const conclusao = dataCivil(new Date(atividade.concluidaEm));
  const inicio = dataCivil(new Date(atividade.iniciadaEm ?? atividade.criadoEm));
  const etiqueta = atividade.etiquetas[0];
  const area = etiqueta ? `${etiqueta.charAt(0).toLocaleUpperCase('pt-BR')}${etiqueta.slice(1)}` : 'Sem etiqueta';
  return { atividade, noPrazo: atividade.prazo === null || conclusao <= atividade.prazo, dias: diasEntre(inicio, conclusao), area };
}

export function diasDoItem(
  hoje: string,
  espacoId: number,
  concluidas: readonly AtividadeConcluida[],
  registros: readonly RegistroDeTempo[],
  reunioes: ReadonlyMap<number, ReadonlyMap<string, number>>,
): readonly DiaDoItem[] {
  return Array.from({ length: 84 }, (_, indice) => {
    const data = somarDias(hoje, indice - 83);
    const entregas = concluidas.filter((atividade) => atividade.espacoId === espacoId && dataCivil(new Date(atividade.concluidaEm)) === data).map(entregaDe);
    const minutosRegistrados = registros.filter((registro) => registro.espacoId === espacoId && registro.dia === data).reduce((soma, registro) => soma + registro.minutos, 0);
    return { data, semana: new Date(`${data}T00:00:00Z`).getUTCDay(), minutosRegistrados, minutosDeReuniao: reunioes.get(espacoId)?.get(data) ?? 0, entregas };
  });
}

export function agregar(dias: readonly DiaDoItem[]): Agregado {
  const entregas = dias.flatMap((dia) => dia.entregas);
  const minutos = dias.reduce((soma, dia) => soma + dia.minutosRegistrados + dia.minutosDeReuniao, 0);
  return { horas: minutos / 60, concluidas: entregas.length, noPrazo: entregas.filter((entrega) => entrega.noPrazo).length, diasParaConcluir: entregas.length ? entregas.reduce((soma, entrega) => soma + entrega.dias, 0) / entregas.length : null, diasComHoras: dias.filter((dia) => dia.minutosRegistrados + dia.minutosDeReuniao > 0).length, entregas };
}

export function resumir(dias: readonly DiaDoItem[], semanas: 4 | 12): ResumoDoItem {
  const periodo = dias.slice(84 - semanas * 7);
  const anterior = semanas === 4 ? agregar(dias.slice(28, 56)) : null;
  const inicio = 12 - semanas;
  const porDia = [1, 2, 3, 4, 5, 6, 0].map((dia) => {
    const valores = periodo.map((item) => item.minutosRegistrados + item.minutosDeReuniao).filter((_, indice) => periodo[indice]!.semana === dia);
    const ocorrencias = valores.filter((valor) => valor > 0);
    return { dia, minutos: ocorrencias.length ? ocorrencias.reduce((soma, valor) => soma + valor, 0) / ocorrencias.length : 0, ocorrencias: ocorrencias.length };
  });
  let sequencia = 0;
  let achouTempo = false;
  for (const dia of [...periodo].reverse()) {
    const temTempo = dia.minutosRegistrados + dia.minutosDeReuniao > 0;
    if (temTempo) { sequencia++; achouTempo = true; }
    else if (achouTempo) break;
  }
  return { periodo: agregar(periodo), anterior, semanas: Array.from({ length: semanas }, (_, indice) => ({ ...agregar(dias.slice((inicio + indice) * 7, (inicio + indice + 1) * 7)), indice: inicio + indice })), porDia, sequencia, fimDeSemana: periodo.filter((dia) => dia.semana === 0 || dia.semana === 6).reduce((soma, dia) => soma + dia.minutosRegistrados + dia.minutosDeReuniao, 0) / 60 };
}

export function tempoPorAtividade(registros: readonly RegistroDeTempo[], minutosDeReuniao: number): readonly LinhaDeTempo[] {
  const linhas = new Map<string, LinhaDeTempo>();
  for (const registro of registros) {
    const chave = registro.atividadeId === null ? 'sem' : `a:${registro.atividadeId}`;
    const nome = registro.atividadeTitulo ?? 'Sem atividade';
    const atual = linhas.get(chave);
    linhas.set(chave, { chave, nome, horas: (atual?.horas ?? 0) + registro.minutos / 60 });
  }
  if (minutosDeReuniao) linhas.set('reunioes', { chave: 'reunioes', nome: 'Reuniões', horas: minutosDeReuniao / 60 });
  const validas = [...linhas.values()].filter((linha) => linha.horas >= .05);
  const especiais = validas.filter((linha) => linha.chave === 'sem' || linha.chave === 'reunioes');
  const atividades = validas.filter((linha) => linha.chave !== 'sem' && linha.chave !== 'reunioes').sort((a, b) => b.horas - a.horas || a.nome.localeCompare(b.nome, 'pt-BR'));
  const visiveis = atividades.slice(0, 7);
  const outras = atividades.slice(7).reduce((soma, linha) => soma + linha.horas, 0);
  const ordenadas = [...visiveis, ...especiais].sort((a, b) => b.horas - a.horas || a.nome.localeCompare(b.nome, 'pt-BR'));
  return outras > 0 ? [...ordenadas, { chave: 'outras', nome: 'Outras atividades', horas: outras }] : ordenadas;
}

export function porArea(entregas: readonly Entrega[]): readonly { readonly nome: string; readonly total: number }[] {
  const contagens = new Map<string, number>();
  for (const entrega of entregas) contagens.set(entrega.area, (contagens.get(entrega.area) ?? 0) + 1);
  return [...contagens].map(([nome, total]) => ({ nome, total })).sort((a, b) => (a.nome === 'Sem etiqueta' ? 1 : b.nome === 'Sem etiqueta' ? -1 : b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR')));
}

export function delta(a: number, b: number | null, tipo: 'n' | 'h' | 'dias' | 'pp'): Delta | null {
  if (b === null) return null;
  const diferenca = a - b;
  const valor = tipo === 'h' || tipo === 'dias' ? Math.round(Math.abs(diferenca) * 10) / 10 : Math.round(Math.abs(diferenca));
  if (!valor) return { texto: 'igual às 4 semanas antes', classe: 'neutro' };
  const sobe = diferenca > 0;
  const bom = tipo === 'dias' ? !sobe : sobe;
  const unidade = tipo === 'pp' ? `${valor} ${valor === 1 ? 'ponto' : 'pontos'}` : tipo === 'h' ? textoDasHoras(valor) : tipo === 'dias' ? `${valor} ${valor === 1 ? 'dia' : 'dias'}` : String(valor);
  return { texto: `${sobe ? '↑ +' : '↓ −'}${unidade} vs 4 semanas antes`, classe: tipo === 'h' ? 'neutro' : bom ? 'bom' : 'ruim' };
}
