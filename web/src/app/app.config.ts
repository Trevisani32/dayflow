import { inject, isDevMode, LOCALE_ID, provideAppInitializer } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRouteSnapshot, provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import localePt from '@angular/common/locales/pt';
import { registerLocaleData } from '@angular/common';
import { AuthService } from './core/auth/auth.service';
import { authInterceptor } from './core/auth/auth.interceptor';
import { bordaInterceptor } from './core/http/borda.interceptor';
import { PROVEDORES_DA_BUSCA } from './core/busca/busca';
import { ProvedorDeAcoes } from './core/busca/provedor-de-acoes';
import { ProvedorDeAtividades } from './core/busca/provedor-de-atividades';
import { ProvedorDeEventos } from './core/busca/provedor-de-eventos';
import { ProvedorDeAvisos } from './core/busca/provedor-de-avisos';
import { ProvedorDeListas } from './core/busca/provedor-de-listas';
import { ProvedorDeEspacos } from './core/busca/provedor-de-espacos';
import { ProvedorDeTelas } from './core/busca/provedor-de-telas';
import { routes } from './app.routes';

registerLocaleData(localePt);

type RotaDaTransicao = Pick<ActivatedRouteSnapshot, 'data' | 'firstChild' | 'routeConfig'>;

function ultimaRota(rota: RotaDaTransicao): RotaDaTransicao {
  let atual = rota;
  while (atual.firstChild) atual = atual.firstChild;
  return atual;
}

export function pularTransicaoDaRota(
  transicao: Pick<ViewTransition, 'skipTransition'>,
  de: RotaDaTransicao,
  para: RotaDaTransicao,
  haDialogoAberto = false,
): void {
  const rotaDe = ultimaRota(de);
  const rotaPara = ultimaRota(para);
  const mesmaTela = rotaDe.routeConfig !== null && rotaDe.routeConfig === rotaPara.routeConfig;
  const entreTelasDeAcesso = de.firstChild?.data['acesso'] && para.firstChild?.data['acesso'];
  if (mesmaTela || entreTelasDeAcesso || haDialogoAberto) transicao.skipTransition();
}

export const appConfig = {
  providers: [
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition, from, to }) => {
          pularTransicaoDaRota(transition, from, to, inject(MatDialog).openDialogs.length > 0);
        },
      }),
    ),
    provideHttpClient(withInterceptors([bordaInterceptor, authInterceptor])),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    provideAppInitializer(() => inject(AuthService).restaurarSessao()),
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeAtividades, multi: true },
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeEventos, multi: true },
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeAvisos, multi: true },
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeListas, multi: true },
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeEspacos, multi: true },
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeAcoes, multi: true },
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeTelas, multi: true },
  ],
};
