import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { AberturaDePainel } from '../../shared/painel/abertura-de-painel';

@Injectable({ providedIn: 'root' })
export class PaineisDeMeta {
  private readonly abertura = inject(AberturaDePainel);

  abrirNova(): void {
    void this.abertura.abrir(
      () => import('./paineis/meta/meta').then((modulo) => modulo.MetaPainel as unknown as ComponentType<unknown>),
      {},
    );
  }

  abrir(id: number): void {
    void this.abertura.abrir(
      () => import('./paineis/meta/meta').then((modulo) => modulo.MetaPainel as unknown as ComponentType<unknown>),
      { id },
    );
  }
}
