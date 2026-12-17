import { diasEntre } from '../atividades/prazo';
import type { Meta } from '../metas/meta';
import { ativa, progressoDaMeta } from '../metas/progresso';
import type { MetaNoRitmo } from './desempenho';

export function metasNoRitmo(metas: readonly Meta[], primeirosRegistros: ReadonlyMap<number, string>, hoje: string, pessoalId: number): readonly MetaNoRitmo[] {
  return metas.filter((meta) => meta.espacoId === pessoalId && ativa(meta)).map((meta) => {
    const progresso = progressoDaMeta(meta);
    const primeiro = primeirosRegistros.get(meta.id);
    if (meta.medida !== 'NUMERO' || !meta.prazo || !primeiro) return { meta, progresso, esperado: null, ok: true };
    let esperado: number;
    if (meta.prazo <= primeiro) esperado = 1;
    else if (hoje < primeiro) esperado = 0;
    else esperado = Math.min(1, Math.max(0, diasEntre(primeiro, hoje) / diasEntre(primeiro, meta.prazo)));
    return { meta, progresso, esperado, ok: progresso >= esperado - .05 };
  });
}
