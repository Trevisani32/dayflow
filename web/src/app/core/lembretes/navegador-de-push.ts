import { Injectable } from '@angular/core';
import type { InscricaoDoAparelho } from './lembretes';

type NavegadorComStandalone = Navigator & { readonly standalone?: boolean };

@Injectable({ providedIn: 'root' })
export class NavegadorDePush {
  suporte(): 'iphone-fora-do-app' | 'sem-suporte' | 'ok' {
    const navegador = navigator as NavegadorComStandalone;
    const iphone = /iPad|iPhone|iPod/.test(navegador.userAgent) ||
      (navegador.platform === 'MacIntel' && navegador.maxTouchPoints > 1);
    const instalado = window.matchMedia?.('(display-mode: standalone)').matches || navegador.standalone === true;
    if (iphone && !instalado) return 'iphone-fora-do-app';
    if (!('serviceWorker' in navegador) || !('PushManager' in window) || !('Notification' in window)) {
      return 'sem-suporte';
    }
    return 'ok';
  }

  permissao(): NotificationPermission {
    return Notification.permission;
  }

  pedirPermissao(): Promise<NotificationPermission> {
    return Notification.requestPermission();
  }

  async pronto(): Promise<ServiceWorkerRegistration | null> {
    const registro = await navigator.serviceWorker.getRegistration();
    if (registro?.active) return registro;
    const preparado = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((fim) => setTimeout(() => fim(null), 5000)),
    ]);
    return preparado?.active ? preparado : null;
  }

  registroAtual(): Promise<ServiceWorkerRegistration | undefined> {
    return navigator.serviceWorker.getRegistration();
  }

  inscricao(registro: ServiceWorkerRegistration): Promise<PushSubscription | null> {
    return registro.pushManager.getSubscription();
  }

  inscrever(
    registro: ServiceWorkerRegistration,
    chave: Uint8Array<ArrayBuffer>,
  ): Promise<PushSubscription> {
    return registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  }

  dados(inscricao: PushSubscription): InscricaoDoAparelho {
    const json = inscricao.toJSON();
    return {
      endpoint: inscricao.endpoint,
      p256dh: json.keys?.['p256dh'] ?? '',
      auth: json.keys?.['auth'] ?? '',
    };
  }

  marca(): string | null {
    try {
      return localStorage.getItem('dayflow:push');
    } catch {
      return null;
    }
  }

  marcar(usuarioId: number): void {
    try {
      localStorage.setItem('dayflow:push', String(usuarioId));
    } catch {
      return;
    }
  }

  desmarcar(): void {
    try {
      localStorage.removeItem('dayflow:push');
    } catch {
      return;
    }
  }
}
