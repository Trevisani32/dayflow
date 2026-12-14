import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AvisosService } from '../../core/avisos/avisos.service';
import { ordenarAvisos, vigente } from '../../core/avisos/datas-do-aviso';
import { dataCivil } from '../../core/atividades/prazo';
import { chaveDosIds } from '../../core/calendario/eventos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { Relogio } from '../../core/tempo/relogio';
import { Alerta } from '../../shared/alerta/alerta';
import { Icone } from '../../shared/icone/icone';
import { Nota } from '../../shared/nota/nota';
import { PaineisDeAviso } from './paineis-de-aviso';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Icone, Nota],
  templateUrl: './avisos.html',
  styleUrl: './avisos.scss',
})
export class AvisosTela {
  readonly avisos = inject(AvisosService);
  readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  readonly paineis = inject(PaineisDeAviso);
  private readonly relogio = inject(Relogio);
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly visiveis = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    const hoje = dataCivil(this.relogio.agora());
    return ordenarAvisos(
      this.avisos.avisos().filter((aviso) => ids.includes(aviso.espacoId) && vigente(aviso, hoje)),
    );
  });
  readonly prontoParaVazio = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    return this.avisos.estado() === 'pronto' && this.avisos.idsCarregados() === chaveDosIds(ids);
  });

  constructor() {
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      if (ids?.length) untracked(() => void this.avisos.carregar(ids));
    });
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      if (!parametros.has('aviso')) return;
      const id = Number(parametros.get('aviso'));
      if (Number.isInteger(id) && id > 0) this.paineis.abrir(id);
      void this.router.navigate([], {
        relativeTo: this.rota,
        queryParams: { aviso: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    });
  }

  nomeDoEspaco(id: number): string {
    return this.espacos.espacos().find((espaco) => espaco.id === id)?.nome ?? '';
  }

  corDoEspaco(id: number): string {
    return this.espacos.espacos().find((espaco) => espaco.id === id)?.cor ?? 'var(--acc)';
  }
}
