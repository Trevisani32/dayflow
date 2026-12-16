import { describe, expect, it } from 'vitest';
import type { Atividade } from '../atividades/atividade';
import type { Meta } from '../metas/meta';
import type { Ocorrencia } from './evento';
import {
  compararItens,
  ItemDoCalendario,
  itensDoPeriodo,
  rotuloDoItem,
  textoDaRepeticao,
} from './itens-do-calendario';

function atividade(parcial: Partial<Atividade> = {}): Atividade {
  return { id: 8, espacoId: 1, titulo: 'Prazo', descricao: null, prazo: '2030-05-10', prazoHora: null, prioridade: 'MEDIA', coluna: 'A_FAZER', etiquetas: [], itens: [], iniciadaEm: null, concluidaEm: null, criadoEm: '', atualizadoEm: '', ...parcial };
}
function ocorrencia(parcial: Partial<Ocorrencia> = {}): Ocorrencia {
  return { eventoId: 1, espacoId: 1, titulo: 'Evento', data: '2030-05-10', inicio: null, fim: null, local: null, repeticao: null, ...parcial };
}
function meta(parcial: Partial<Meta> = {}): Meta { return { id: 1, espacoId: 1, sonhoId: null, titulo: 'Ler 12 livros', prazo: '2030-05-10', medida: 'ETAPAS', situacao: 'ATIVA', unidade: null, alvo: null, valorAtual: null, etapas: [], criadoEm: '', atualizadoEm: '', ...parcial }; }
function itens(ocorrencias: readonly Ocorrencia[] = [], atividades: readonly Atividade[] = []) {
  return itensDoPeriodo(ocorrencias, atividades, [1], '2030-05-01', '2030-05-31');
}

describe('itens do calendário', () => {
  it('junta ocorrência e prazo no mesmo dia', () => expect(itens([ocorrencia()], [atividade()]).get('2030-05-10')?.map((item) => item.tipo)).toEqual(['evento', 'prazo']));
  it('exclui atividade feita', () => expect(itens([], [atividade({ coluna: 'FEITO' })]).size).toBe(0));
  it('exclui atividade sem prazo', () => expect(itens([], [atividade({ prazo: null })]).size).toBe(0));
  it('exclui espaço fora da seleção', () => expect(itensDoPeriodo([ocorrencia({ espacoId: 2 })], [], [1], '2030-05-01', '2030-05-31').size).toBe(0));
  it('exclui datas fora do período', () => expect(itensDoPeriodo([ocorrencia({ data: '2030-06-01' })], [], [1], '2030-05-01', '2030-05-31').size).toBe(0));
  it('ordena dia inteiro, prazo, oito e nove horas', () => {
    const entrada: ItemDoCalendario[] = [
      { chave: 'prazo:8', tipo: 'prazo', id: 8, espacoId: 1, titulo: 'A prazo com hora', data: '2030-05-10', hora: '10:00', fim: '10:00', local: null, repeticao: null },
      { chave: 'evento:3:2030-05-10', tipo: 'evento', id: 3, espacoId: 1, titulo: 'Evento oito', data: '2030-05-10', hora: '08:00', fim: null, local: null, repeticao: null },
      { chave: 'evento:2:2030-05-10', tipo: 'evento', id: 2, espacoId: 1, titulo: 'Evento nove', data: '2030-05-10', hora: '09:00', fim: null, local: null, repeticao: null },
      { chave: 'evento:4:2030-05-10', tipo: 'evento', id: 4, espacoId: 1, titulo: 'Z evento dia todo', data: '2030-05-10', hora: null, fim: null, local: null, repeticao: null },
    ];
    expect([...entrada].sort(compararItens).map((item) => item.titulo)).toEqual([
      'Z evento dia todo',
      'A prazo com hora',
      'Evento oito',
      'Evento nove',
    ]);
  });
  it('desempata eventos na mesma hora pelo título', () =>
    expect(itens([ocorrencia({ titulo: 'Zeta', inicio: '09:00' }), ocorrencia({ eventoId: 2, titulo: 'Alfa', inicio: '09:00' })]).get('2030-05-10')?.map((item) => item.titulo)).toEqual(['Alfa', 'Zeta']));
  it('mantém hora do prazo para exibição', () => {
    const prazo = itens([], [atividade({ prazoHora: '10:00' })]).get('2030-05-10')![0]!;
    expect([prazo.hora, prazo.fim]).toEqual(['10:00', '10:00']);
  });
  it('dá chaves diferentes às ocorrências da mesma série', () =>
    expect([...itens([ocorrencia({ data: '2030-05-10' }), ocorrencia({ data: '2030-05-11' })]).values()].flat().map((item) => item.chave)).toEqual(['evento:1:2030-05-10', 'evento:1:2030-05-11']));
  it('dá rótulos de prazo e eventos', () =>
    expect([
      rotuloDoItem({ chave: 'p', tipo: 'prazo', id: 1, espacoId: 1, titulo: 'Pagar', data: '2030-05-10', hora: null, fim: null, local: null, repeticao: null }),
      rotuloDoItem({ chave: 'e', tipo: 'evento', id: 2, espacoId: 1, titulo: 'Reunião', data: '2030-05-10', hora: '09:00', fim: null, local: null, repeticao: null }),
      rotuloDoItem({ chave: 'e:2', tipo: 'evento', id: 3, espacoId: 1, titulo: 'Evento', data: '2030-05-10', hora: null, fim: null, local: null, repeticao: null }),
    ]).toEqual(['Prazo: Pagar', '09:00 Reunião', 'Evento']));
  it('traduz todas as repetições', () => expect(['DIARIA', 'SEMANAL', 'MENSAL', 'ANUAL'].map((repeticao) => textoDaRepeticao(repeticao as 'DIARIA'))).toEqual(['todo dia', 'toda semana', 'todo mês', 'todo ano']));
  it('não cria chaves para dias vazios', () => expect(itens([ocorrencia({ data: '2030-05-10' })]).has('2030-05-11')).toBe(false));
  it('inclui meta ativa com chave própria e hora nula', () => { const item = itensDoPeriodo([], [], [1], '2030-05-01', '2030-05-31', [meta()]).get('2030-05-10')?.[0]; expect(item).toMatchObject({ tipo: 'meta', chave: 'meta:1', hora: null }); });
  it('inclui pausada e exclui concluída e abandonada', () => expect(itensDoPeriodo([], [], [1], '2030-05-01', '2030-05-31', [meta({ situacao: 'PAUSADA' }), meta({ id: 2, situacao: 'CONCLUIDA' }), meta({ id: 3, situacao: 'ABANDONADA' })]).get('2030-05-10')?.map((item) => item.id)).toEqual([1]));
  it('não inclui meta de espaço fora da seleção', () => expect(itensDoPeriodo([], [], [1], '2030-05-01', '2030-05-31', [meta({ espacoId: 2 })]).size).toBe(0));
  it('ordena evento de dia todo, prazo e meta pelo tipo', () => expect(itensDoPeriodo([ocorrencia({ titulo: 'Z evento' })], [atividade({ titulo: 'Z prazo' })], [1], '2030-05-01', '2030-05-31', [meta({ titulo: 'A meta' })]).get('2030-05-10')?.map((item) => item.titulo)).toEqual(['Z evento', 'Z prazo', 'A meta']));
  it('rotula meta para leitor de tela', () => expect(rotuloDoItem({ chave: 'meta:1', tipo: 'meta', id: 1, espacoId: 1, titulo: 'Ler 12 livros', data: '2030-05-10', hora: null, fim: null, local: null, repeticao: null })).toBe('Meta: Ler 12 livros'));
  it('mantém resultado anterior sem o sexto argumento', () => expect(itens([ocorrencia()], [atividade()]).get('2030-05-10')?.map((item) => item.tipo)).toEqual(['evento', 'prazo']));
  it('inclui uma conta no vencimento com chave, valor e pagamento', () => {
    const item = itensDoPeriodo([], [], [1], '2030-05-01', '2030-05-31', [], [{ contaId: 7, mes: '2030-05', espacoId: 1, titulo: 'Aluguel', data: '2030-05-10', valor: 2100, paga: true }]).get('2030-05-10')![0]!;
    expect(item).toMatchObject({ chave: 'conta:7:2030-05', tipo: 'conta', valor: 2100, paga: true });
  });
  it('ordena evento, prazo, conta e meta no mesmo dia', () => {
    const tipos = itensDoPeriodo([ocorrencia()], [atividade()], [1], '2030-05-01', '2030-05-31', [meta()], [{ contaId: 7, mes: '2030-05', espacoId: 1, titulo: 'Aluguel', data: '2030-05-10', valor: 2100, paga: false }]).get('2030-05-10')!.map((item) => item.tipo);
    expect(tipos).toEqual(['evento', 'prazo', 'conta', 'meta']);
  });
  it('rotula a conta com a quantia e não inclui espaço fora da seleção', () => {
    const conta = { chave: 'conta:7:2030-05', tipo: 'conta' as const, id: 7, espacoId: 1, titulo: 'Aluguel', data: '2030-05-10', hora: null, fim: null, local: null, repeticao: null, valor: 2100, paga: false };
    expect(rotuloDoItem(conta)).toBe('Aluguel R$ 2.100,00');
    expect(itensDoPeriodo([], [], [1], '2030-05-01', '2030-05-31', [], [{ contaId: 8, mes: '2030-05', espacoId: 2, titulo: 'Fora', data: '2030-05-10', valor: 1, paga: false }]).size).toBe(0);
  });
});
