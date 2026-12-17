import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AparelhoDePush } from '../../core/lembretes/aparelho-de-push';
import { AuthService } from '../../core/auth/auth.service';
import { PilulaDoCronometro } from '../cronometro/pilula-do-cronometro';

type Saida = ReturnType<AuthService['sair']>;
type Assinante = ((valor: void) => void) | { next?(valor: void): void; complete?(): void } | undefined;

@Component({
  selector: 'app-complemento-do-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PilulaDoCronometro],
  template: '<app-pilula-do-cronometro />',
  host: { style: 'display: contents' },
})
export class ComplementoDoShell {
  private readonly aparelho = inject(AparelhoDePush);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly destruir = inject(DestroyRef);
  private saindo: Saida | null = null;

  constructor() {
    void this.aparelho.sincronizar();
    this.ouvirServiceWorker();
    const original = this.auth.sair.bind(this.auth);
    this.auth.sair = () => this.saindo ?? this.prepararSaida(original);
    this.destruir.onDestroy(() => {
      Reflect.deleteProperty(this.auth, 'sair');
    });
  }

  // Lê as mensagens que o service worker do Angular manda às janelas sem puxar
  // o módulo de service worker para o pacote inicial.
  private ouvirServiceWorker(): void {
    const sw = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker;
    if (!sw) return;
    const ouvir = (evento: MessageEvent) => {
      const msg = evento.data as { type?: unknown; data?: unknown } | null;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'NOTIFICATION_CLICK') {
        const url = (msg.data as { notification?: { data?: { url?: unknown } } } | undefined)?.notification?.data?.url;
        if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
          void this.router.navigateByUrl(url);
        }
      } else if (msg.type === 'PUSH_SUBSCRIPTION_CHANGE') {
        const antigo = (msg.data as { oldSubscription?: { endpoint?: unknown } } | undefined)?.oldSubscription?.endpoint;
        void this.aparelho.trocada(typeof antigo === 'string' ? antigo : null);
      }
    };
    sw.addEventListener('message', ouvir);
    this.destruir.onDestroy(() => sw.removeEventListener('message', ouvir));
  }

  private prepararSaida(original: () => Saida): Saida {
    const observadores = new Set<Assinante>();
    let iniciada = false;
    let terminou = false;
    const concluir = () => {
      if (terminou) return;
      terminou = true;
      for (const observador of observadores) {
        if (typeof observador === 'function') observador(undefined);
        else {
          observador?.next?.(undefined);
          observador?.complete?.();
        }
      }
      observadores.clear();
      this.saindo = null;
    };
    const saida = {
      subscribe: (observador?: Assinante) => {
        observadores.add(observador);
        if (!iniciada) {
          iniciada = true;
          let continuou = false;
          const continuar = () => {
            if (continuou) return;
            continuou = true;
            original().subscribe({ complete: concluir, error: concluir });
          };
          const teto = setTimeout(continuar, 3000);
          void this.aparelho.antesDeSair().then(
            () => {
              clearTimeout(teto);
              continuar();
            },
            () => {
              clearTimeout(teto);
              continuar();
            },
          );
        }
        return { unsubscribe: () => observadores.delete(observador) };
      },
    } as unknown as Saida;
    this.saindo = saida;
    return saida;
  }
}
