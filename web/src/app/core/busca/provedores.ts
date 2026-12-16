import type { Type } from '@angular/core';
import type { ProvedorDaBusca } from './busca';
import { ProvedorDeAcoes } from './provedor-de-acoes';
import { ProvedorDeAtividades } from './provedor-de-atividades';
import { ProvedorDeAvisos } from './provedor-de-avisos';
import { ProvedorDeEspacos } from './provedor-de-espacos';
import { ProvedorDeEventos } from './provedor-de-eventos';
import { ProvedorDeListas } from './provedor-de-listas';
import { ProvedorDeMetas } from './provedor-de-metas';
import { ProvedorDeFinancas } from './provedor-de-financas';
import { ProvedorDeTelas } from './provedor-de-telas';

export const PROVEDORES: readonly Type<ProvedorDaBusca>[] = [
  ProvedorDeAtividades,
  ProvedorDeMetas,
  ProvedorDeFinancas,
  ProvedorDeEventos,
  ProvedorDeAvisos,
  ProvedorDeListas,
  ProvedorDeEspacos,
  ProvedorDeAcoes,
  ProvedorDeTelas,
];
