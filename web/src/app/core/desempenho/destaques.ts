import type { Destaque, ResumoDoItem } from './desempenho';

const frase = (icone: string, texto: string, forte = ''): Destaque => ({ icone, partes: forte ? [{ texto: `${texto} `, forte: false }, { texto: forte, forte: true }] : [{ texto, forte: false }] });

export function destaques(pessoal: boolean, resumo: ResumoDoItem, _hoje: string, _tempo: number, abaixoDoRitmo: number): readonly Destaque[] {
  const itens: Destaque[] = [];
  if (resumo.periodo.concluidas) itens.push(frase('check', pessoal ? 'Você concluiu' : 'Este trabalho entregou', `${resumo.periodo.concluidas} ${resumo.periodo.concluidas === 1 ? 'atividade' : 'atividades'}.`));
  if (resumo.sequencia) itens.push(frase('raio', 'Sequência atual de', `${resumo.sequencia} ${resumo.sequencia === 1 ? 'dia' : 'dias'}.`));
  if (resumo.fimDeSemana) itens.push(frase('relogio', 'No fim de semana:', `${resumo.fimDeSemana.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h.`));
  if (abaixoDoRitmo) itens.push(frase('alerta', 'Há metas abaixo do ritmo:', `${abaixoDoRitmo}.`));
  return itens;
}

export function comparacao(resumos: readonly { readonly id: number; readonly horas: number }[], atualId: number): { readonly fatia: number; readonly segmentos: readonly { readonly id: number; readonly fatia: number; readonly outro: boolean }[]; readonly linhas: readonly { readonly id: number; readonly horas: number; readonly atual: boolean }[] } {
  const total = resumos.reduce((soma, item) => soma + item.horas, 0) || 1;
  return { fatia: (resumos.find((item) => item.id === atualId)?.horas ?? 0) / total, segmentos: resumos.map((item) => ({ id: item.id, fatia: item.horas / total, outro: item.id !== atualId })), linhas: resumos.map((item) => ({ ...item, atual: item.id === atualId })) };
}
