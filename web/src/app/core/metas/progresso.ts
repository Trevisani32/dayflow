import type { Meta } from './meta';

export function etapasFeitas(meta: Pick<Meta, 'etapas'>): number {
  return meta.etapas.filter((etapa) => etapa.feito).length;
}

export function progressoDaMeta(meta: Pick<Meta, 'medida' | 'alvo' | 'valorAtual' | 'etapas'>): number {
  if (meta.medida === 'NUMERO') return Math.min(1, Math.max(0, (meta.valorAtual ?? 0) / (meta.alvo || 1)));
  return etapasFeitas(meta) / (meta.etapas.length || 1);
}

export function progressoDoSonho(sonhoId: number, metas: readonly Meta[]): number {
const ligadas = metas.filter((meta) => meta.sonhoId === sonhoId && meta.situacao !== 'ABANDONADA');
return ligadas.length ? ligadas.reduce((soma, meta) => soma + progressoDaMeta(meta), 0) / ligadas.length : 0;
}

export function percentual(progresso: number): number { return Math.round(progresso * 100); }
export function ativa(meta: Pick<Meta, 'situacao'>): boolean { return meta.situacao === 'ATIVA'; }
export function encerrada(meta: Pick<Meta, 'situacao'>): boolean {
  return meta.situacao === 'CONCLUIDA' || meta.situacao === 'ABANDONADA';
}

export function metasDoHoje(metas: readonly Meta[], ids: readonly number[]): readonly Meta[] {
return metas.filter((meta) => ativa(meta) && ids.includes(meta.espacoId)).slice(0, 4);
}

export function metasDoSonho(sonhoId: number, metas: readonly Meta[]): readonly Meta[] {
return metas.filter((meta) => meta.sonhoId === sonhoId && !encerrada(meta));
}

export function metasSoltas(metas: readonly Meta[]): readonly Meta[] {
return metas.filter((meta) => meta.sonhoId === null && !encerrada(meta));
}

export function metasEncerradas(metas: readonly Meta[]): readonly Meta[] {
return metas.filter(encerrada);
}
