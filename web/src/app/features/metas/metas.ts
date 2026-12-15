import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EspacosService } from '../../core/espacos/espacos.service';
import { chaveDosIds } from '../../core/calendario/eventos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import type { Meta, SituacaoDaMeta } from '../../core/metas/meta';
import { SITUACOES } from '../../core/metas/meta';
import { MetasService } from '../../core/metas/metas.service';
import { ativa, etapasFeitas, metasDoSonho, metasEncerradas, metasSoltas, percentual, progressoDaMeta, progressoDoSonho } from '../../core/metas/progresso';
import { dataCurta, textoDaQuantia } from '../../core/metas/quantias';
import { Alerta } from '../../shared/alerta/alerta';
import { Icone } from '../../shared/icone/icone';
import { PaineisDeMeta } from './paineis-de-meta';
import { PaineisDeSonho } from './paineis-de-sonho';

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, imports: [Alerta, Icone], templateUrl: './metas.html', styleUrl: './metas.scss' })
export class MetasTela {
  readonly metas = inject(MetasService);
  readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  readonly paineisDeMeta = inject(PaineisDeMeta);
  readonly paineisDeSonho = inject(PaineisDeSonho);
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly ids = computed(() => this.selecao.idsSelecionados() ?? []);
  readonly sonhos = computed(() => this.metas.sonhos().filter((sonho) => this.ids().includes(sonho.espacoId)));
  readonly visiveis = computed(() => this.metas.metas().filter((meta) => this.ids().includes(meta.espacoId)));
  readonly soltas = computed(() => metasSoltas(this.visiveis()));
  readonly encerradas = computed(() => metasEncerradas(this.visiveis()));
  readonly pronto = computed(() => this.metas.estado() === 'pronto' && this.metas.idsCarregados() === chaveDosIds(this.ids()));
  readonly mostraChip = computed(() => ['tudo', 'trabalhos'].includes(this.selecao.selecao().tipo));

  constructor() {
    effect(() => { const ids = this.selecao.idsSelecionados(); if (ids?.length) untracked(() => void this.metas.carregar(ids)); });
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const meta = params.get('meta'); const sonho = params.get('sonho');
      if (meta && /^[1-9]\d*$/u.test(meta)) this.paineisDeMeta.abrir(Number(meta));
      if (sonho && /^[1-9]\d*$/u.test(sonho)) this.paineisDeSonho.abrir(Number(sonho));
      if (meta || sonho) void this.router.navigate([], { relativeTo: this.rota, queryParams: { meta: null, sonho: null }, queryParamsHandling: 'merge', replaceUrl: true });
    });
  }
  cor(id: number): string { return this.espacos.espacos().find((espaco) => espaco.id === id)?.cor ?? 'var(--acc)'; }
  nomeDoEspaco(id: number): string { return this.espacos.espacos().find((espaco) => espaco.id === id)?.nome ?? ''; }
  metasDoSonho(id: number): readonly Meta[] { return metasDoSonho(id, this.visiveis()); }
  progressoDoSonho(id: number): number { return progressoDoSonho(id, this.visiveis()); }
  textoSemMetas(id: number): string { const ligadas = this.visiveis().filter((meta) => meta.sonhoId === id && meta.situacao !== 'ABANDONADA'); return ligadas.length ? 'As metas deste sonho estão em Encerradas.' : 'Nenhuma meta ligada a este sonho ainda.'; }
  nomeDaSituacao(situacao: SituacaoDaMeta): string { return SITUACOES.find((item) => item.chave === situacao)?.nome ?? ''; }
  valorDaLinha(meta: Meta): string { return meta.medida === 'NUMERO' ? textoDaQuantia(meta.unidade, meta.valorAtual ?? 0) : `${etapasFeitas(meta)} de ${meta.etapas.length}`; }
  legendaDaLinha(meta: Meta): string { return meta.medida === 'NUMERO' ? `de ${textoDaQuantia(meta.unidade, meta.alvo ?? 0)}` : 'etapas'; }
  ativa = ativa; percentual = percentual; progressoDaMeta = progressoDaMeta; dataCurta = dataCurta;
}
