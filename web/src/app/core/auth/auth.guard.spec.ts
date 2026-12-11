import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { authGuard, visitanteGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { SessaoResponse } from './sessao';

describe('guards de autenticação', () => {
  const sessao: SessaoResponse = {
    tokenAcesso: 'token',
    usuario: { id: 1, nome: 'Dono', email: 'dono@dayflow.local' },
  };
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  function executar(guard: typeof authGuard, url = '/configuracao') {
    return TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );
  }

  it('redireciona visitante deslogado com a URL de retorno', () => {
    const resultado = executar(authGuard);
    expect(resultado).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(resultado as UrlTree)).toBe('/entrar?retorno=%2Fconfiguracao');
  });

  it('permite authGuard para uma sessão comum', () => {
    auth.aplicarSessao(sessao);
    expect(executar(authGuard)).toBe(true);
  });

  it('redireciona pessoa logada que visita entrar', () => {
    auth.aplicarSessao(sessao);
    const resultado = executar(visitanteGuard);
    expect(router.serializeUrl(resultado as UrlTree)).toBe('/');
  });

  it('permite visitante deslogado na tela de entrar', () => {
    expect(executar(visitanteGuard)).toBe(true);
  });
});
