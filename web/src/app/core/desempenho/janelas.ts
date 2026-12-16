import { somarDias } from '../atividades/prazo';
import { dataCurta } from '../metas/quantias';
import type { Janela } from './desempenho';

export const DIAS_DO_HISTORICO = 84;

export function inicioDoHistorico(hoje: string): string {
  return somarDias(hoje, -(DIAS_DO_HISTORICO - 1));
}

export function janela(hoje: string, indice: number): Janela {
  const inicio = somarDias(hoje, -7 * (11 - indice) - 6);
  const fim = somarDias(hoje, -7 * (11 - indice));
  const atual = indice === 11;
  return {
    indice,
    inicio,
    fim,
    atual,
    curto: atual ? 'Esta' : dataCurta(inicio),
    longo: atual ? `Últimos 7 dias (${dataCurta(inicio)} a hoje)` : `${dataCurta(inicio)} a ${dataCurta(fim)}`,
  };
}

export function janelas(hoje: string, quantidade: 4 | 12): readonly Janela[] {
  return Array.from({ length: quantidade }, (_, indice) => janela(hoje, 12 - quantidade + indice));
}

export function rotuloDaJanela(hoje: string, indice: number): string {
  const item = janela(hoje, indice);
  return item.atual ? 'últimos 7 dias' : `${dataCurta(item.inicio)} a ${dataCurta(item.fim)}`;
}

export function semanasDoHoje(hoje: string): readonly Janela[] {
  return Array.from({ length: 6 }, (_, indice) => janela(hoje, indice + 6));
}
