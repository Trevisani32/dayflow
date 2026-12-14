import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { AberturaDePainel } from '../../shared/painel/abertura-de-painel';

@Injectable({ providedIn: 'root' })
export class PaineisDeLista {
  private readonly abertura = inject(AberturaDePainel);

  abrirNova(): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/lista/lista').then(
          (modulo) => modulo.ListaPainel as unknown as ComponentType<unknown>,
        ),
      {},
    );
  }

  abrir(id: number): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/lista/lista').then(
          (modulo) => modulo.ListaPainel as unknown as ComponentType<unknown>,
        ),
      { id },
    );
  }
}
