import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { AparelhoDePush } from '../../core/lembretes/aparelho-de-push';
import { ComplementoDoShell } from './complemento-do-shell';

describe('ComplementoDoShell', () => {
  const router = { navigateByUrl: vi.fn().mockResolvedValue(true) };
  const aparelho = { sincronizar: vi.fn().mockResolvedValue(undefined), trocada: vi.fn().mockResolvedValue(undefined), antesDeSair: vi.fn().mockResolvedValue(undefined) };
  const ouvintes = new Set<(evento: MessageEvent) => void>();
  const serviceWorker = {
    addEventListener: vi.fn((_tipo: string, ouvir: (evento: MessageEvent) => void) => ouvintes.add(ouvir)),
    removeEventListener: vi.fn((_tipo: string, ouvir: (evento: MessageEvent) => void) => ouvintes.delete(ouvir)),
  };
  let fixture: ComponentFixture<ComplementoDoShell>;
  let auth: AuthService;
  let http: HttpTestingController;
  let descritorDoServiceWorker: PropertyDescriptor | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    ouvintes.clear();
    descritorDoServiceWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
        { provide: AparelhoDePush, useValue: aparelho },
      ],
    });
    TestBed.overrideComponent(ComplementoDoShell, {
      set: {
        imports: [],
        schemas: [CUSTOM_ELEMENTS_SCHEMA],
        template: '<app-pilula-do-cronometro />',
      },
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ComplementoDoShell);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture?.destroy();
    http?.match(() => true).forEach((pedido) => pedido.flush(null));
    http?.verify();
    TestBed.resetTestingModule();
    vi.useRealTimers();
    if (descritorDoServiceWorker) Object.defineProperty(navigator, 'serviceWorker', descritorDoServiceWorker);
    else Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  function emitir(data: unknown): void {
    for (const ouvir of ouvintes) ouvir(new MessageEvent('message', { data }));
  }

  it('cria a pílula e sincroniza uma vez', () => {
    expect(fixture.nativeElement.querySelector('app-pilula-do-cronometro')).not.toBeNull();
    expect(aparelho.sincronizar).toHaveBeenCalledOnce();
  });

  it('navega com o caminho interno vindo do clique', async () => {
    emitir({ type: 'NOTIFICATION_CLICK', data: { notification: { data: { url: '/metas?meta=3' } } } });
    await Promise.resolve();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/metas?meta=3');
  });

  it('recusa caminho de protocolo, URL externa e mensagem sem URL', () => {
    emitir({ type: 'NOTIFICATION_CLICK', data: { notification: { data: { url: '//x' } } } });
    emitir({ type: 'NOTIFICATION_CLICK', data: { notification: { data: { url: 'https://x' } } } });
    emitir({ type: 'NOTIFICATION_CLICK', data: { notification: { data: {} } } });
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('não navega com clique emitido depois de destruído', () => {
    fixture.destroy();
    emitir({ type: 'NOTIFICATION_CLICK', data: { notification: { data: { url: '/hoje' } } } });
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('passa apenas a string do endpoint antigo ao evento de troca comum', async () => {
    emitir({
      type: 'PUSH_SUBSCRIPTION_CHANGE',
      data: { oldSubscription: { endpoint: 'http://a/1' }, newSubscription: { endpoint: 'http://a/2' } },
    });
    await Promise.resolve();
    expect(aparelho.trocada).toHaveBeenCalledWith('http://a/1');
  });

  it('aceita troca sem assinaturas ou sem dados', async () => {
    emitir({ type: 'PUSH_SUBSCRIPTION_CHANGE', data: { oldSubscription: null, newSubscription: null } });
    emitir({ type: 'PUSH_SUBSCRIPTION_CHANGE', data: {} });
    await Promise.resolve();
    expect(aparelho.trocada).toHaveBeenNthCalledWith(1, null);
    expect(aparelho.trocada).toHaveBeenNthCalledWith(2, null);
  });

  it('espera antesDeSair antes do POST de sair', async () => {
    let concluir!: () => void;
    aparelho.antesDeSair.mockReturnValueOnce(new Promise<void>((fim) => (concluir = fim)));
    auth.sair().subscribe();
    expect(aparelho.antesDeSair).toHaveBeenCalledOnce();
    http.expectNone('/api/auth/sair');
    concluir();
    await Promise.resolve();
    http.expectOne('/api/auth/sair').flush(null);
  });

  it('avisa assinantes por função e objeto uma vez depois do POST de sair', async () => {
    const porFuncao = vi.fn();
    const porObjeto = { next: vi.fn(), complete: vi.fn() };

    auth.sair().subscribe(porFuncao);
    auth.sair().subscribe(porObjeto);
    expect(porFuncao).not.toHaveBeenCalled();
    await Promise.resolve();
    http.expectOne('/api/auth/sair').flush(null);

    expect(porFuncao).toHaveBeenCalledOnce();
    expect(porObjeto.next).toHaveBeenCalledOnce();
    expect(porObjeto.complete).toHaveBeenCalledOnce();
  });

  it('prossegue com o POST depois de três segundos se a remoção não termina', () => {
    vi.useFakeTimers();
    aparelho.antesDeSair.mockReturnValueOnce(new Promise<void>(() => undefined));
    auth.sair().subscribe();
    vi.advanceTimersByTime(2999);
    http.expectNone('/api/auth/sair');
    vi.advanceTimersByTime(1);
    http.expectOne('/api/auth/sair').flush(null);
  });

  it('faz um único POST quando antesDeSair resolve no instante do teto', async () => {
    vi.useFakeTimers();
    let concluir!: () => void;
    aparelho.antesDeSair.mockReturnValueOnce(new Promise<void>((fim) => (concluir = fim)));
    auth.sair().subscribe();

    vi.advanceTimersByTime(3000);
    concluir();
    await Promise.resolve();

    const pedidos = http.match('/api/auth/sair');
    expect(pedidos).toHaveLength(1);
    pedidos[0]!.flush(null);
  });

  it('não avisa assinante que cancelou a saída antes do POST', async () => {
    const assinante = vi.fn();
    const inscricao = auth.sair().subscribe(assinante);
    inscricao.unsubscribe();

    await Promise.resolve();
    http.expectOne('/api/auth/sair').flush(null);

    expect(assinante).not.toHaveBeenCalled();
  });

  it('não cancela push no caminho de limparSessao do interceptor', () => {
    auth.limparSessao();
    expect(aparelho.antesDeSair).not.toHaveBeenCalled();
  });

  it('compartilha o fluxo de saída para dois cliques', async () => {
    let concluir!: () => void;
    aparelho.antesDeSair.mockReturnValueOnce(new Promise<void>((fim) => (concluir = fim)));
    auth.sair().subscribe();
    auth.sair().subscribe();
    expect(aparelho.antesDeSair).toHaveBeenCalledOnce();
    concluir();
    await Promise.resolve();
    const pedidos = http.match('/api/auth/sair');
    expect(pedidos).toHaveLength(1);
    pedidos[0]!.flush(null);
  });

  it('desfaz a decoração ao destruir e a saída normal não cancela push', () => {
    fixture.destroy();
    expect(Object.hasOwn(auth, 'sair')).toBe(false);
    auth.sair().subscribe();
    http.expectOne('/api/auth/sair').flush(null);
    expect(aparelho.antesDeSair).not.toHaveBeenCalled();
  });

  it('não cancela push ao destruir o complemento', () => {
    fixture.destroy();
    expect(aparelho.antesDeSair).not.toHaveBeenCalled();
    expect(serviceWorker.removeEventListener).toHaveBeenCalledWith('message', expect.any(Function));
  });
});
