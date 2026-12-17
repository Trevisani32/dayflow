export type OrigemDoRegistro = 'MANUAL' | 'CRONOMETRO';

export interface RegistroDeTempo {
  readonly id: number;
  readonly espacoId: number;
  readonly atividadeId: number | null;
  readonly atividadeTitulo: string | null;
  readonly origem: OrigemDoRegistro;
  readonly dia: string;
  readonly minutos: number;
  readonly inicio: string | null;
  readonly fim: string | null;
  readonly criadoEm: string;
}

export interface DadosDoRegistro {
  readonly minutos: number | null;
  readonly dia: string | null;
  readonly espacoId: number | null;
  readonly atividadeId: number | null;
}

export interface Cronometro {
  readonly espacoId: number;
  readonly atividadeId: number | null;
  readonly atividadeTitulo: string | null;
  readonly iniciadoEm: string;
}

export interface EstadoDoCronometro {
  readonly cronometro: Cronometro | null;
  readonly agora: string;
}

export interface NovoCronometro {
  readonly espacoId: number | null;
  readonly atividadeId: number | null;
}

export interface Parada {
  readonly iniciadoEm: string;
  readonly minutos?: number | null;
  readonly espacoId?: number | null;
  readonly atividadeId?: number | null;
}

export interface TempoDaAtividade {
  readonly minutos: number;
  readonly registros: readonly RegistroDeTempo[];
}

export interface CronometroLongo {
  readonly iniciadoEm: string;
  readonly minutos: number;
  readonly espacoId: number | null;
  readonly atividadeId: number | null;
  readonly atividadeTitulo: string | null;
}
