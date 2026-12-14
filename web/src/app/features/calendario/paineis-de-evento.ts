import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { AberturaDePainel } from '../../shared/painel/abertura-de-painel';

@Injectable({ providedIn: 'root' })
export class PaineisDeEvento {
  private readonly abertura = inject(AberturaDePainel);

  abrirNovo(data?: string): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/evento/evento').then(
          (modulo) => modulo.EventoPainel as unknown as ComponentType<unknown>,
        ),
      data ? { data } : {},
    );
  }

  abrir(id: number): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/evento/evento').then(
          (modulo) => modulo.EventoPainel as unknown as ComponentType<unknown>,
        ),
      { id },
    );
  }
}
