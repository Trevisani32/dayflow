import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { AparenciaService } from '../../core/aparencia/aparencia.service';
import { Criacao } from '../criar/criacao';
import { Icone } from '../../shared/icone/icone';
import { Marca } from '../../shared/marca/marca';
import { MAIS, NAVEGACAO } from '../navegacao';
import { SeletorDeEspaco } from '../seletor-de-espaco/seletor-de-espaco';

@Component({
  selector: 'app-topo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, Marca, SeletorDeEspaco],
  templateUrl: './topo.html',
})
export class Topo {
  private readonly router = inject(Router);
  private readonly documento = inject(DOCUMENT);
  private readonly destruir = inject(DestroyRef);
  readonly aparencia = inject(AparenciaService);
  readonly criacao = inject(Criacao);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  readonly caminho = computed(() => this.url().split(/[?#]/)[0]);
  readonly titulo = computed(
    () =>
      [...NAVEGACAO, MAIS].find((item) => item.rota !== '/' && this.caminho().startsWith(item.rota))?.rotulo ??
      'Hoje',
  );
  readonly mostraSeletor = computed(
    () => ['/', '/atividades', '/calendario', '/metas', '/avisos', '/checklists', '/financas', '/mais'].includes(this.caminho()),
  );
  private readonly escuroInterno = signal(this.documento.documentElement.dataset['esc'] === 'dark');
  readonly escuro = this.escuroInterno.asReadonly();

  constructor() {
    const observador = new MutationObserver(() =>
      this.escuroInterno.set(this.documento.documentElement.dataset['esc'] === 'dark'),
    );
    observador.observe(this.documento.documentElement, {
      attributes: true,
      attributeFilter: ['data-esc'],
    });
    this.destruir.onDestroy(() => observador.disconnect());
  }

  alternarTema(botao: HTMLElement): void {
    this.aparencia.alternarTema(botao);
  }
}
