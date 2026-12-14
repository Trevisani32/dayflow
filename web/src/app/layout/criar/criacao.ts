import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { AberturaDePainel } from '../../shared/painel/abertura-de-painel';

@Injectable({ providedIn: 'root' })
export class Criacao {
  private readonly abertura = inject(AberturaDePainel);

  abrir(): void {
    void this.abertura.abrir(
      () =>
        import('./criar').then(
          (modulo) => modulo.CriarPainel as unknown as ComponentType<unknown>,
        ),
      {},
    );
  }
}
