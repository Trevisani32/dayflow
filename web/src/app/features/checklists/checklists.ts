import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { chaveDosIds } from '../../core/calendario/eventos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { mensagemDoErro } from '../../core/http/erros-http';
import { ListasService } from '../../core/listas/listas.service';
import { Lista } from '../../core/listas/lista';
import { ordenarListas } from '../../core/listas/ordem-dos-itens';
import { Alerta } from '../../shared/alerta/alerta';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Checklist } from '../../shared/checklist/checklist';
import { PaineisDeLista } from './paineis-de-lista';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Checklist],
  templateUrl: './checklists.html',
  styleUrl: './checklists.scss',
})
export class ChecklistsTela {
  readonly listas = inject(ListasService);
  readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  readonly paineis = inject(PaineisDeLista);
  private readonly avisoRapido = inject(AvisoRapido);
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly criando = signal(false);
  readonly visiveis = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    return ordenarListas(this.listas.listas().filter((lista) => ids.includes(lista.espacoId)));
  });
  readonly prontoParaVazio = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    return this.listas.estado() === 'pronto' && this.listas.idsCarregados() === chaveDosIds(ids);
  });
  readonly espacoPadrao = computed(
    () =>
      this.espacos
        .espacos()
        .find((espaco) => espaco.id === this.selecao.espacoPadraoParaNovo()) ?? null,
  );

  constructor() {
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      if (ids?.length) untracked(() => void this.listas.carregar(ids));
    });
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      if (!parametros.has('lista')) return;
      const id = Number(parametros.get('lista'));
      if (Number.isInteger(id) && id > 0) this.paineis.abrir(id);
      void this.router.navigate([], {
        relativeTo: this.rota,
        queryParams: { lista: null },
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

  feitos(lista: Lista): number {
    return lista.itens.filter((item) => item.feito).length;
  }

  percentual(lista: Lista): number {
    return Math.round((this.feitos(lista) / (lista.itens.length || 1)) * 100);
  }

  async criarRapida(campo: HTMLInputElement): Promise<void> {
    const nome = campo.value.trim();
    const espacoId = this.selecao.espacoPadraoParaNovo();
    if (!nome || !espacoId || this.criando()) return;
    this.criando.set(true);
    try {
      await this.listas.criar({ espacoId, nome, itens: [] });
      campo.value = '';
      this.avisoRapido.mostrar('Lista criada.');
    } catch (erro) {
      this.avisoRapido.mostrar(mensagemDoErro(erro, 'Não foi possível criar a lista. Tente novamente.'));
    } finally {
      this.criando.set(false);
    }
  }

  desmarcarTudo(lista: Lista): void {
    if (lista.itens.some((item) => item.feito)) void this.listas.desmarcarTudo(lista.id);
  }
}
