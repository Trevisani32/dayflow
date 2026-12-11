import { inject, isDevMode, LOCALE_ID, provideAppInitializer } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';
import { provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import localePt from '@angular/common/locales/pt';
import { registerLocaleData } from '@angular/common';
import { AuthService } from './core/auth/auth.service';
import { authInterceptor } from './core/auth/auth.interceptor';
import { PROVEDORES_DA_BUSCA } from './core/busca/busca';
import { ProvedorDeAcoes } from './core/busca/provedor-de-acoes';
import { ProvedorDeAtividades } from './core/busca/provedor-de-atividades';
import { ProvedorDeEspacos } from './core/busca/provedor-de-espacos';
import { ProvedorDeTelas } from './core/busca/provedor-de-telas';
import { routes } from './app.routes';

registerLocaleData(localePt);

export const appConfig = {
  providers: [
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition, from, to }) => {
          if (from.firstChild?.data['acesso'] && to.firstChild?.data['acesso']) {
            transition.skipTransition();
          }
        },
      }),
    ),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    provideAppInitializer(() => inject(AuthService).restaurarSessao()),
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeAtividades, multi: true },
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeEspacos, multi: true },
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeAcoes, multi: true },
    { provide: PROVEDORES_DA_BUSCA, useExisting: ProvedorDeTelas, multi: true },
  ],
};
