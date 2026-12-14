import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { AberturaDePainel } from '../../shared/painel/abertura-de-painel';

@Injectable({ providedIn: 'root' })
export class PaineisDeAtividade {
  private readonly abertura = inject(AberturaDePainel);

  abrirNova(): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/nova-atividade/nova-atividade').then(
          (modulo) => modulo.NovaAtividadePainel as unknown as ComponentType<unknown>,
        ),
      {},
    );
  }

  abrir(id: number): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/atividade/atividade').then(
          (modulo) => modulo.AtividadePainel as unknown as ComponentType<unknown>,
        ),
      { id },
    );
  }

}
