import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Injectable({ providedIn: 'root' })
export class AvisoRapido {
  private readonly snackbar = inject(MatSnackBar);

  mostrar(texto: string, acao?: string, aoAgir?: () => void): void {
    const referencia = this.snackbar.open(texto, acao, {
      duration: 4000,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
      panelClass: 'aviso-rapido',
    });
    if (aoAgir) referencia.onAction().subscribe(aoAgir);
  }
}
