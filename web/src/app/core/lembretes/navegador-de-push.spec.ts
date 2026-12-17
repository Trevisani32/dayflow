import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavegadorDePush } from './navegador-de-push';

function instalarGlobais(opcoes: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  standalone?: boolean;
  instalado?: boolean;
  comPush?: boolean;
  serviceWorker?: Partial<ServiceWorkerContainer>;
}) {
  const notificacao = { permission: 'granted', requestPermission: vi.fn().mockResolvedValue('granted') };
  vi.stubGlobal('navigator', {
    userAgent: opcoes.userAgent ?? 'Chrome',
    platform: opcoes.platform ?? 'Linux',
    maxTouchPoints: opcoes.maxTouchPoints ?? 0,
    standalone: opcoes.standalone,
    ...(opcoes.serviceWorker ? { serviceWorker: opcoes.serviceWorker } : {}),
  });
  vi.stubGlobal('window', {
    matchMedia: vi.fn(() => ({ matches: opcoes.instalado ?? false })),
    ...(opcoes.comPush === false ? {} : { PushManager: class PushManager {} }),
    Notification: notificacao,
  });
  vi.stubGlobal('Notification', notificacao);
  return notificacao;
}

describe('NavegadorDePush', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('reconhece iPhone fora do aplicativo instalado', () => {
    instalarGlobais({ userAgent: 'iPhone', comPush: true });

    expect(new NavegadorDePush().suporte()).toBe('iphone-fora-do-app');
  });

  it('reconhece iPhone com navigator.standalone falso fora do aplicativo', () => {
    instalarGlobais({ userAgent: 'iPhone', standalone: false, comPush: true, serviceWorker: {} });

    expect(new NavegadorDePush().suporte()).toBe('iphone-fora-do-app');
  });

  it('reconhece iPad pelo user agent', () => {
    instalarGlobais({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0)', comPush: true, serviceWorker: {} });

    expect(new NavegadorDePush().suporte()).toBe('iphone-fora-do-app');
  });

  it('reconhece iPad que se apresenta como Mac com toque', () => {
    instalarGlobais({ platform: 'MacIntel', maxTouchPoints: 2, comPush: true });

    expect(new NavegadorDePush().suporte()).toBe('iphone-fora-do-app');
  });

  it('não confunde Mac com um único toque com iPad', () => {
    instalarGlobais({ platform: 'MacIntel', maxTouchPoints: 1, comPush: true, serviceWorker: {} });

    expect(new NavegadorDePush().suporte()).toBe('ok');
  });

  it('aceita iPhone em display-mode standalone', () => {
    instalarGlobais({ userAgent: 'iPhone', instalado: true, comPush: true, serviceWorker: {} });

    expect(new NavegadorDePush().suporte()).toBe('ok');
  });

  it('aceita navigator.standalone', () => {
    instalarGlobais({ userAgent: 'iPhone', standalone: true, comPush: true, serviceWorker: {} });

    expect(new NavegadorDePush().suporte()).toBe('ok');
  });

  it('exige PushManager, service worker e Notification', () => {
    instalarGlobais({ comPush: false, serviceWorker: {} });
    expect(new NavegadorDePush().suporte()).toBe('sem-suporte');

    instalarGlobais({ comPush: true });
    expect(new NavegadorDePush().suporte()).toBe('sem-suporte');

    vi.stubGlobal('navigator', { userAgent: 'Chrome', platform: 'Linux', maxTouchPoints: 0, serviceWorker: {} });
    vi.stubGlobal('window', { PushManager: class PushManager {}, matchMedia: vi.fn(() => ({ matches: false })) });
    expect(new NavegadorDePush().suporte()).toBe('sem-suporte');
  });

  it('reconhece um navegador com todas as APIs', () => {
    instalarGlobais({ comPush: true, serviceWorker: {} });

    expect(new NavegadorDePush().suporte()).toBe('ok');
  });

  it('lê endpoint e chaves de toJSON', () => {
    const navegador = new NavegadorDePush();
    const inscricao = {
      endpoint: 'https://push/atual',
      toJSON: () => ({ keys: { p256dh: 'publica', auth: 'segredo' } }),
    } as unknown as PushSubscription;

    expect(navegador.dados(inscricao)).toEqual({
      endpoint: 'https://push/atual',
      p256dh: 'publica',
      auth: 'segredo',
    });
  });

  it('inscreve com userVisibleOnly e a chave pública', async () => {
    const inscrever = vi.fn().mockResolvedValue({});
    const registro = { pushManager: { subscribe: inscrever } } as unknown as ServiceWorkerRegistration;
    const chave = new Uint8Array(new ArrayBuffer(2));

    await new NavegadorDePush().inscrever(registro, chave);

    expect(inscrever).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: chave });
  });

  it('usa logo o registro ativo', async () => {
    const ativo = {} as ServiceWorker;
    const registro = { active: ativo } as ServiceWorkerRegistration;
    instalarGlobais({ serviceWorker: { getRegistration: vi.fn().mockResolvedValue(registro) } });

    await expect(new NavegadorDePush().pronto()).resolves.toBe(registro);
  });

  it('espera um registro ativo no ready quando o atual ainda não está ativo', async () => {
    const registro = { active: {} } as ServiceWorkerRegistration;
    instalarGlobais({
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue({ active: null }),
        ready: new Promise((fim) => setTimeout(() => fim(registro), 1000)),
      },
    });
    vi.useFakeTimers();
    const pronto = new NavegadorDePush().pronto();
    await vi.advanceTimersByTimeAsync(1000);

    await expect(pronto).resolves.toBe(registro);
  });

  it('para depois de cinco segundos e recusa registro sem active', async () => {
    instalarGlobais({
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue({ active: null }),
        ready: new Promise(() => undefined),
      },
    });
    vi.useFakeTimers();
    const pronto = new NavegadorDePush().pronto();
    let terminou = false;
    void pronto.then(() => (terminou = true));
    await vi.advanceTimersByTimeAsync(4999);
    expect(terminou).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    await expect(pronto).resolves.toBeNull();
  });

  it('recusa o ready resolvido sem worker ativo', async () => {
    instalarGlobais({
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue({ active: null }),
        ready: Promise.resolve({ active: null } as unknown as ServiceWorkerRegistration),
      },
    });

    await expect(new NavegadorDePush().pronto()).resolves.toBeNull();
  });

  it('devolve nulo quando não há registro e conserva a marca local', async () => {
    instalarGlobais({ serviceWorker: { getRegistration: vi.fn().mockResolvedValue(undefined) } });
    const navegador = new NavegadorDePush();

    await expect(navegador.registroAtual()).resolves.toBeUndefined();
    navegador.marcar(12);
    expect(navegador.marca()).toBe('12');
    navegador.desmarcar();
    expect(navegador.marca()).toBeNull();
  });

  it('tolera falha no localStorage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
      removeItem: () => {
        throw new Error('bloqueado');
      },
    });
    const navegador = new NavegadorDePush();

    expect(navegador.marca()).toBeNull();
    expect(() => navegador.marcar(1)).not.toThrow();
    expect(() => navegador.desmarcar()).not.toThrow();
  });
});
