import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { SessaoResponse, UsuarioResponse } from './sessao';

describe('AuthService', () => {
  const usuario: UsuarioResponse = {
    id: 1,
    nome: 'Dono',
    email: 'dono@dayflow.local',
  };
  const sessao: SessaoResponse = { tokenAcesso: 'token-de-acesso', usuario };
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    Reflect.deleteProperty(navigator, 'locks');
    localStorage.clear();
    sessionStorage.clear();
  });

  it('guarda o usuário e o token em memória ao entrar', () => {
    auth.entrar(usuario.email, 'troque-esta-senha').subscribe();

    const pedido = http.expectOne('/api/auth/entrar');
    expect(pedido.request.body).toEqual({ email: usuario.email, senha: 'troque-esta-senha' });
    pedido.flush(sessao);

    expect(auth.usuario()).toEqual(usuario);
    expect(auth.tokenAcesso()).toBe(sessao.tokenAcesso);
    expect(auth.autenticado()).toBe(true);
  });

  it('restaura a sessão sem propagar 401', async () => {
    const restauracao = auth.restaurarSessao();
    http.expectOne('/api/auth/renovar').flush(null, { status: 401, statusText: 'Não autorizado' });

    await expect(restauracao).resolves.toBeUndefined();
    expect(auth.usuario()).toBeNull();
    expect(auth.autenticado()).toBe(false);
  });

  it('limpa a sessão ao sair mesmo quando o servidor falha', () => {
    auth.aplicarSessao(sessao);
    auth.sair().subscribe();
    http.expectOne('/api/auth/sair').flush(null, { status: 500, statusText: 'Erro interno' });

    expect(auth.usuario()).toBeNull();
    expect(auth.tokenAcesso()).toBeNull();
  });

  it('compartilha uma renovação entre chamadas simultâneas', () => {
    const primeira = vi.fn();
    const segunda = vi.fn();
    auth.renovar().subscribe(primeira);
    auth.renovar().subscribe(segunda);

    const pedidos = http.match('/api/auth/renovar');
    expect(pedidos).toHaveLength(1);
    pedidos[0].flush(sessao);
    expect(primeira).toHaveBeenCalledOnce();
    expect(segunda).toHaveBeenCalledOnce();
  });

  it('usa a trava entre abas quando Web Locks existe', () => {
    const locks = {
      request: vi.fn((_nome: string, executar: () => Promise<unknown>) => executar()),
    };
    Object.defineProperty(navigator, 'locks', { configurable: true, value: locks });

    auth.renovar().subscribe();
    expect(locks.request).toHaveBeenCalledWith('dayflow-renovacao', expect.any(Function));
    http.expectOne('/api/auth/renovar').flush(sessao);
  });

  it('não grava a sessão em nenhum armazenamento do navegador', () => {
    auth.entrar(usuario.email, 'troque-esta-senha').subscribe();
    http.expectOne('/api/auth/entrar').flush(sessao);

    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('atualiza somente o usuário de uma sessão aberta', () => {
    auth.aplicarSessao(sessao);
    const atualizado = { ...usuario, nome: 'Novo nome' };
    auth.atualizarUsuario(atualizado);
    expect(auth.usuario()).toEqual(atualizado);

    auth.limparSessao();
    auth.atualizarUsuario({ ...usuario, nome: 'Ignorado' });
    expect(auth.usuario()).toBeNull();
  });

  it('falha e limpa a sessão quando a renovação devolve outra pessoa', () => {
    auth.aplicarSessao(sessao);
    const erro = vi.fn();
    auth.renovar().subscribe({ error: erro });
    http
      .expectOne('/api/auth/renovar')
      .flush({ ...sessao, usuario: { ...usuario, id: 2, nome: 'Ana' } });

    expect(erro).toHaveBeenCalledOnce();
    expect(auth.usuario()).toBeNull();
  });
});
