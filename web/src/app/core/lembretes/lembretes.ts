export type Quando = 'NO_DIA' | 'NA_VESPERA';

export interface PreferenciasDeLembrete {
  readonly eventos: boolean;
  readonly eventosMinutos: 5 | 15 | 30 | 60;
  readonly atividades: boolean;
  readonly atividadesQuando: Quando;
  readonly contas: boolean;
  readonly contasQuando: Quando;
  readonly metas: boolean;
  readonly metasQuando: Quando;
  readonly horaDosLembretes: number;
  readonly resumo: boolean;
  readonly horaDoResumo: number;
}

export interface ConfiguracaoDosLembretes {
  readonly chavePublica: string | null;
  readonly preferencias: PreferenciasDeLembrete;
  readonly aparelhos: number;
}

export interface InscricaoDoAparelho {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export interface NovaInscricao extends InscricaoDoAparelho {
  readonly substitui?: string | null;
}

export type EstadoDoAparelho =
  | 'carregando'
  | 'instalar-no-iphone'
  | 'sem-suporte'
  | 'servidor-sem-chave'
  | 'negado'
  | 'instalando'
  | 'ativado'
  | 'desativado';

export const PREFERENCIAS_PADRAO: PreferenciasDeLembrete = {
  eventos: true,
  eventosMinutos: 15,
  atividades: true,
  atividadesQuando: 'NO_DIA',
  contas: true,
  contasQuando: 'NA_VESPERA',
  metas: true,
  metasQuando: 'NA_VESPERA',
  horaDosLembretes: 8,
  resumo: true,
  horaDoResumo: 7,
};
