import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { Icone } from '../../shared/icone/icone';
import { MAIS, NAVEGACAO } from '../navegacao';

@Component({
  selector: 'app-navegacao-inferior',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, RouterLink, RouterLinkActive],
  templateUrl: './navegacao-inferior.html',
})
export class NavegacaoInferior {
  private readonly router = inject(Router);
  readonly barra = NAVEGACAO.filter((item) => item.naBarraDeBaixo);
  readonly mais = MAIS;
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  readonly caminho = computed(() => this.url().split(/[?#]/)[0]);
  readonly maisAtivo = computed(
    () =>
      this.caminho() === '/mais' ||
      NAVEGACAO.some(
        (item) => !item.naBarraDeBaixo && this.caminho().startsWith(item.rota),
      ),
  );
}
