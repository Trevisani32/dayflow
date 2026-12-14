import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom, take } from 'rxjs';
import { AvisoRapido } from '../aviso-rapido/aviso-rapido';
import { PainelLateral } from './painel';

@Injectable({ providedIn: 'root' })
export class AberturaDePainel {
  private readonly dialogo = inject(MatDialog);
  private readonly painel = inject(PainelLateral);
  private readonly aviso = inject(AvisoRapido);
  private abrindo = false;

  async abrir(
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
