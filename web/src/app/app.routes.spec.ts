import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { routes } from './app.routes';

describe('rotas da aplicação', () => {
  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('redireciona a raiz sem sessão para entrar e mostra o acesso', async () => {
    await harness.navigateByUrl('/');

    expect(router.url).toBe('/entrar?retorno=%2F');
    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-acesso');
  });

  it('preserva a URL protegida como retorno para configuração', async () => {
    await harness.navigateByUrl('/configuracao');

    expect(router.url).toBe('/entrar?retorno=%2Fconfiguracao');
    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-acesso');
  });

  it('preserva Calendário como retorno sem sessão', async () => {
    await harness.navigateByUrl('/calendario');

    expect(router.url).toBe('/entrar?retorno=%2Fcalendario');
  });

  it('abre criar conta no componente de acesso', async () => {
    await harness.navigateByUrl('/criar-conta');

    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-acesso');
    expect(harness.routeNativeElement?.textContent).toContain('Crie sua conta');
  });
});
