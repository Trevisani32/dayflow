import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { AGORA } from './agora';

@Injectable({ providedIn: 'root' })
export class Relogio {
  private readonly documento = inject(DOCUMENT);
  private readonly agoraInterno = signal<Date>(inject(AGORA));
  readonly agora: Signal<Date> = this.agoraInterno.asReadonly();

  constructor() {
    const intervalo = setInterval(() => this.atualizar(), 60_000);
    const aoVoltar = () => {
      if (this.documento.visibilityState === 'visible') this.atualizar();
    };
    this.documento.addEventListener('visibilitychange', aoVoltar);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(intervalo);
      this.documento.removeEventListener('visibilitychange', aoVoltar);
    });
  }

  private atualizar(): void {
    this.agoraInterno.set(new Date());
  }
}
