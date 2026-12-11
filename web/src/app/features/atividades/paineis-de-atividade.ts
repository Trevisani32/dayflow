import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom, take } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { PainelLateral } from '../../shared/painel/painel';

@Injectable({ providedIn: 'root' })
export class PaineisDeAtividade {
  private readonly dialogo = inject(MatDialog);
  private readonly painel = inject(PainelLateral);
  private readonly aviso = inject(AvisoRapido);
  private abrindo = false;

  abrirNova(): void {
    void this.abrirPainel(
      () =>
        import('./paineis/nova-atividade/nova-atividade').then(
          (modulo) => modulo.NovaAtividadePainel as unknown as ComponentType<unknown>,
        ),
      {},
    );
  }

  abrir(id: number): void {
    void this.abrirPainel(
      () =>
        import('./paineis/atividade/atividade').then(
          (modulo) => modulo.AtividadePainel as unknown as ComponentType<unknown>,
        ),
      { id },
    );
  }

  private async abrirPainel(
    carregar: () => Promise<ComponentType<unknown>>,
    dados: Record<string, unknown>,
  ): Promise<void> {
    if (this.abrindo) return;
    this.abrindo = true;
    try {
      await firstValueFrom(this.dialogo.afterAllClosed.pipe(take(1)));
      this.painel.abrir(await carregar(), dados);
    } catch {
      this.aviso.mostrar('Não foi possível abrir. Recarregue a página e tente de novo.');
    } finally {
      this.abrindo = false;
    }
  }
}
