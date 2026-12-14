import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { PaineisDeEvento } from '../../features/calendario/paineis-de-evento';
import { PaineisDeAtividade } from '../../features/atividades/paineis-de-atividade';
import { PaineisDeAviso } from '../../features/avisos/paineis-de-aviso';
import { PaineisDeLista } from '../../features/checklists/paineis-de-lista';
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
  private readonly paineisDeAviso = inject(PaineisDeAviso);
  private readonly paineisDeLista = inject(PaineisDeLista);

  fechar(): void {
    this.referencia.close();
  }

  escolher(tipo: 'atividade' | 'evento' | 'aviso' | 'lista'): void {
    this.referencia.close();
    if (tipo === 'atividade') this.paineisDeAtividade.abrirNova();
    else if (tipo === 'evento') this.paineisDeEvento.abrirNovo();
    else if (tipo === 'aviso') this.paineisDeAviso.abrirNovo();
    else this.paineisDeLista.abrirNova();
  }
}
