import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { PaineisDeEvento } from '../../features/calendario/paineis-de-evento';
import { PaineisDeAtividade } from '../../features/atividades/paineis-de-atividade';
import { Icone } from '../../shared/icone/icone';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  templateUrl: './criar.html',
  styleUrl: './criar.scss',
})
export class CriarPainel {
  private readonly referencia = inject(MatDialogRef<CriarPainel>);
  private readonly paineisDeAtividade = inject(PaineisDeAtividade);
  private readonly paineisDeEvento = inject(PaineisDeEvento);

  fechar(): void {
    this.referencia.close();
  }

  escolher(tipo: 'atividade' | 'evento'): void {
    this.referencia.close();
    if (tipo === 'atividade') this.paineisDeAtividade.abrirNova();
    else this.paineisDeEvento.abrirNovo();
  }
}
