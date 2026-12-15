import type { Meta } from './meta';
import { ativa, encerrada, metasDoHoje, metasDoSonho, metasEncerradas, metasSoltas, percentual, progressoDaMeta, progressoDoSonho } from './progresso';

function meta(parcial: Partial<Meta> = {}): Meta {
  return { id: 1, espacoId: 1, sonhoId: null, titulo: 'Meta', prazo: null, medida: 'ETAPAS', situacao: 'ATIVA', unidade: null, alvo: null, valorAtual: null, etapas: [], criadoEm: '', atualizadoEm: '', ...parcial };
}

describe('progresso das metas', () => {
  it('calcula 3 de 12 como um quarto', () => expect(progressoDaMeta(meta({ medida: 'NUMERO', alvo: 12, valorAtual: 3 }))).toBe(.25));
  it('limita o progresso numérico a um', () => expect(progressoDaMeta(meta({ medida: 'NUMERO', alvo: 12, valorAtual: 15 }))).toBe(1));
  it('calcula uma etapa feita entre quatro', () => expect(progressoDaMeta(meta({ etapas: [{ id: 1, texto: 'A', feito: true }, { id: 2, texto: 'B', feito: false }, { id: 3, texto: 'C', feito: false }, { id: 4, texto: 'D', feito: false }] }))).toBe(.25));
  it('considera zero quando não há etapas', () => expect(progressoDaMeta(meta())).toBe(0));
  it('não conta abandonada no progresso do sonho', () => expect(progressoDoSonho(1, [meta({ sonhoId: 1, medida: 'NUMERO', alvo: 1, valorAtual: 1 }), meta({ id: 2, sonhoId: 1, medida: 'NUMERO', alvo: 1, valorAtual: 0, situacao: 'ABANDONADA' })])).toBe(1));
  it('conta concluída no progresso do sonho', () => expect(progressoDoSonho(1, [meta({ sonhoId: 1, medida: 'NUMERO', alvo: 1, valorAtual: 1, situacao: 'CONCLUIDA' }), meta({ id: 2, sonhoId: 1, medida: 'NUMERO', alvo: 1, valorAtual: 0 })])).toBe(.5));
  it('devolve zero para sonho sem metas', () => expect(progressoDoSonho(1, [])).toBe(0));
  it('arredonda o percentual para o inteiro mais próximo', () => { expect(percentual(.335)).toBe(34); expect(percentual(.334)).toBe(33); });
  it('reconhece ativa e encerrada nas quatro situações', () => { expect(ativa(meta())).toBe(true); expect(ativa(meta({ situacao: 'PAUSADA' }))).toBe(false); expect(encerrada(meta({ situacao: 'CONCLUIDA' }))).toBe(true); expect(encerrada(meta({ situacao: 'ABANDONADA' }))).toBe(true); });
  it('tira pausada e encerradas das metas do Hoje', () => expect(metasDoHoje([meta(), meta({ id: 2, situacao: 'PAUSADA' }), meta({ id: 3, situacao: 'CONCLUIDA' }), meta({ id: 4, situacao: 'ABANDONADA' })], [1]).map((item) => item.id)).toEqual([1]));
  it('tira das metas do Hoje o espaço fora da seleção', () => expect(metasDoHoje([meta(), meta({ id: 2, espacoId: 2 })], [1]).map((item) => item.id)).toEqual([1]));
  it('limita as metas do Hoje às quatro primeiras na ordem recebida', () => expect(metasDoHoje(Array.from({ length: 6 }, (_, indice) => meta({ id: indice + 1 })), [1]).map((item) => item.id)).toEqual([1, 2, 3, 4]));
  it('lista no sonho apenas ativa e pausada ligadas a ele', () => expect(metasDoSonho(1, [meta({ sonhoId: 1 }), meta({ id: 2, sonhoId: 1, situacao: 'PAUSADA' }), meta({ id: 3, sonhoId: 1, situacao: 'CONCLUIDA' }), meta({ id: 4, sonhoId: 2 })]).map((item) => item.id)).toEqual([1, 2]));
  it('lista metas soltas não encerradas', () => expect(metasSoltas([meta(), meta({ id: 2, situacao: 'PAUSADA' }), meta({ id: 3, situacao: 'CONCLUIDA' }), meta({ id: 4, sonhoId: 1 })]).map((item) => item.id)).toEqual([1, 2]));
  it('lista todas as metas encerradas', () => expect(metasEncerradas([meta({ situacao: 'CONCLUIDA' }), meta({ id: 2, situacao: 'ABANDONADA', sonhoId: 1 }), meta({ id: 3 })]).map((item) => item.id)).toEqual([1, 2]));
});
