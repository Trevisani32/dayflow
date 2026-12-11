import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JA_REPETIDA, authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { SessaoResponse } from './sessao';

describe('authInterceptor', () => {
  const sessao: SessaoResponse = {
    tokenAcesso: 'token-inicial',
    usuario: { id: 1, nome: 'Dono', email: 'dono@dayflow.local' },
  };
  let auth: AuthService;
  let cliente: HttpClient;
  let http: HttpTestingController;
  let router: Router;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    auth = TestBed.inject(AuthService);
    cliente = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  function abrirSessao(): void {
    auth.aplicarSessao(sessao);
  }

  it('põe Bearer nas rotas protegidas e não nas de autenticação', () => {
    abrirSessao();
    cliente.get('/api/espacos').subscribe();
    const protegida = http.expectOne('/api/espacos');
    expect(protegida.request.headers.get('Authorization')).toBe(`Bearer ${sessao.tokenAcesso}`);
    protegida.flush([]);

    cliente.post('/api/auth/entrar', {}).subscribe();
    const autenticacao = http.expectOne('/api/auth/entrar');
    expect(autenticacao.request.headers.has('Authorization')).toBe(false);
    autenticacao.flush(sessao);
  });

  it('não intercepta pedidos fora da API', () => {
    abrirSessao();
    cliente.get('/assets/marca.svg').subscribe();
    const pedido = http.expectOne('/assets/marca.svg');
    expect(pedido.request.headers.has('Authorization')).toBe(false);
    pedido.flush('<svg></svg>');
  });

  it('renova e repete o pedido com token novo após 401', () => {
    abrirSessao();
    cliente.get('/api/espacos').subscribe();
    http.expectOne('/api/espacos').flush(null, { status: 401, statusText: 'Não autorizado' });
    const renovacao = { ...sessao, tokenAcesso: 'token-renovado' };
    http.expectOne('/api/auth/renovar').flush(renovacao);

    const repetida = http.expectOne('/api/espacos');
    expect(repetida.request.headers.get('Authorization')).toBe(`Bearer ${renovacao.tokenAcesso}`);
    repetida.flush([]);
  });

  it('compartilha a renovação de duas requisições que recebem 401', () => {
    abrirSessao();
    cliente.get('/api/espacos').subscribe();
    cliente.get('/api/espacos/2').subscribe();
    http.expectOne('/api/espacos').flush(null, { status: 401, statusText: 'Não autorizado' });
    http.expectOne('/api/espacos/2').flush(null, { status: 401, statusText: 'Não autorizado' });

    const renovacoes = http.match('/api/auth/renovar');
    expect(renovacoes).toHaveLength(1);
    renovacoes[0].flush({ ...sessao, tokenAcesso: 'novo' });
    http.expectOne('/api/espacos').flush([]);
    http.expectOne('/api/espacos/2').flush([]);
  });

  it('limpa a sessão e vai para entrar quando a renovação falha', () => {
    abrirSessao();
    cliente.get('/api/espacos').subscribe({ error: () => undefined });
    http.expectOne('/api/espacos').flush(null, { status: 401, statusText: 'Não autorizado' });
    http.expectOne('/api/auth/renovar').flush(null, { status: 401, statusText: 'Não autorizado' });

    expect(auth.autenticado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/entrar'], { queryParams: { retorno: router.url } });
  });

  it('mantém o retorno quando duas requisições falham na mesma renovação', () => {
    abrirSessao();
    cliente.get('/api/espacos').subscribe({ error: () => undefined });
    cliente.get('/api/espacos/2').subscribe({ error: () => undefined });
    http.expectOne('/api/espacos').flush(null, { status: 401, statusText: 'Não autorizado' });
    http.expectOne('/api/espacos/2').flush(null, { status: 401, statusText: 'Não autorizado' });
    http.expectOne('/api/auth/renovar').flush(null, { status: 401, statusText: 'Não autorizado' });

    expect(navegar).toHaveBeenCalledTimes(2);
    expect(navegar.mock.calls).toEqual([
      [['/entrar'], { queryParams: { retorno: router.url } }],
      [['/entrar'], { queryParams: { retorno: router.url } }],
    ]);
  });

  it('não renova uma requisição já repetida que recebe 401', () => {
    abrirSessao();
    cliente
      .get('/api/espacos', { context: new HttpContext().set(JA_REPETIDA, true) })
      .subscribe({ error: () => undefined });
    http.expectOne('/api/espacos').flush(null, { status: 401, statusText: 'Não autorizado' });

    http.expectNone('/api/auth/renovar');
  });

  it('não repete o pedido quando a renovação devolve outra pessoa', () => {
    abrirSessao();
    cliente.get('/api/espacos').subscribe({ error: () => undefined });
    http.expectOne('/api/espacos').flush(null, { status: 401, statusText: 'Não autorizado' });
    http
      .expectOne('/api/auth/renovar')
      .flush({ ...sessao, usuario: { ...sessao.usuario, id: 2, nome: 'Ana' } });

    http.expectNone('/api/espacos');
    expect(auth.usuario()).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/entrar'], { queryParams: { retorno: router.url } });
  });
});
