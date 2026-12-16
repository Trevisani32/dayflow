import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { PaineisDeEvento } from '../../features/calendario/paineis-de-evento';
import { PaineisDeAtividade } from '../../features/atividades/paineis-de-atividade';
import { PaineisDeAviso } from '../../features/avisos/paineis-de-aviso';
import { PaineisDeLista } from '../../features/checklists/paineis-de-lista';
import { PaineisDeMeta } from '../../features/metas/paineis-de-meta';
import { PaineisDeFinancas } from '../../features/financas/paineis-de-financas';
import { PaineisDeTempo } from '../../features/tempo/paineis-de-tempo';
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
  private readonly paineisDeMeta = inject(PaineisDeMeta);
  private readonly paineisDeFinancas = inject(PaineisDeFinancas);
  private readonly paineisDeTempo = inject(PaineisDeTempo);

  fechar(): void {
    this.referencia.close();
  }

  escolher(tipo: 'atividade' | 'evento' | 'aviso' | 'lancamento' | 'conta' | 'meta' | 'lista' | 'tempo'): void {
    this.referencia.close();
    if (tipo === 'atividade') this.paineisDeAtividade.abrirNova();
    else if (tipo === 'evento') this.paineisDeEvento.abrirNovo();
    else if (tipo === 'aviso') this.paineisDeAviso.abrirNovo();
    else if (tipo === 'lancamento') this.paineisDeFinancas.abrirNovoLancamento();
    else if (tipo === 'conta') this.paineisDeFinancas.abrirNovaConta();
    else if (tipo === 'meta') this.paineisDeMeta.abrirNova();
    else if (tipo === 'tempo') this.paineisDeTempo.abrirRegistro();
    else this.paineisDeLista.abrirNova();
  }
}
