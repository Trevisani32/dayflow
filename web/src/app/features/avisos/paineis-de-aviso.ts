import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { AberturaDePainel } from '../../shared/painel/abertura-de-painel';

@Injectable({ providedIn: 'root' })
export class PaineisDeAviso {
  private readonly abertura = inject(AberturaDePainel);

  abrirNovo(): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/aviso/aviso').then(
          (modulo) => modulo.AvisoPainel as unknown as ComponentType<unknown>,
        ),
      {},
    );
  }

  abrir(id: number): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/aviso/aviso').then(
          (modulo) => modulo.AvisoPainel as unknown as ComponentType<unknown>,
        ),
      { id },
    );
  }
}
