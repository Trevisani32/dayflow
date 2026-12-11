import { Injectable, inject } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';

@Injectable({ providedIn: 'root' })
export class AtualizacaoDoApp {
  private readonly atualizacoes = inject(SwUpdate);
  private readonly aviso = inject(AvisoRapido);

  iniciar(): void {
    if (!this.atualizacoes.isEnabled) return;
    this.atualizacoes.versionUpdates
      .pipe(filter((evento): evento is VersionReadyEvent => evento.type === 'VERSION_READY'))
      .subscribe(() => {
        this.aviso.mostrar('Há uma versão nova do DayFlow.', 'Atualizar', () => location.reload());
      });
  }
}
