import { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';

export const DADOS_DO_PAINEL = MAT_DIALOG_DATA;

@Injectable({ providedIn: 'root' })
export class PainelLateral {
  private readonly dialogo = inject(MatDialog);

  abrir<T, D>(componente: ComponentType<T>, dados: D, tituloId = 'titulo-painel'): MatDialogRef<T> {
    return this.dialogo.open(componente, {
      data: dados,
      autoFocus: 'first-heading',
      restoreFocus: true,
      ariaLabelledBy: tituloId,
      panelClass: innerWidth < 960 ? 'painel-baixo' : 'painel-lateral',
    });
  }
}
