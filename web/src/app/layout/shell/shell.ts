import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, ViewContainerRef, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { MatDialog, MatDialogState } from '@angular/material/dialog';
import { filter, skip, take } from 'rxjs';
import { BuscaRapidaService } from '../../core/busca/busca-rapida.service';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Lateral } from '../lateral/lateral';
import { NavegacaoInferior } from '../navegacao-inferior/navegacao-inferior';
import { Topo } from '../topo/topo';
import { Icone } from '../../shared/icone/icone';
import { Criacao } from '../criar/criacao';

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, Lateral, NavegacaoInferior, RouterOutlet, Topo],
  templateUrl: './shell.html',
})
export class Shell {
  private readonly dialogo = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly busca = inject(BuscaRapidaService);
  private readonly aviso = inject(AvisoRapido);
  readonly criacao = inject(Criacao);
  private readonly contenedor = inject(ViewContainerRef);
  private readonly destruir = inject(DestroyRef);
  private abrindoBusca = false;

  constructor() {
    void this.criarPilula();
    this.router.events
      .pipe(
        filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
        skip(1),
      )
      .subscribe(() => {
        queueMicrotask(() => document.querySelector<HTMLElement>('.topo h1')?.focus());
      });
  }

  private criarPilula(): Promise<void> {
    return import('../complemento/complemento-do-shell').then((m) => {
      if (!this.destruir.destroyed) this.contenedor.createComponent(m.ComplementoDoShell);
    });
  }

  protected carregarPaleta() {
    return import('../paleta/paleta').then((m) => m.Paleta);
  }

  async abrirBusca(): Promise<void> {
    if (this.abrindoBusca) return;
    if (this.dialogo.openDialogs.some((dialogo) => dialogo.getState() === MatDialogState.CLOSING)) {
      this.abrindoBusca = true;
      this.dialogo.afterAllClosed.pipe(take(1)).subscribe(() => {
        this.abrindoBusca = false;
        void this.abrirBusca();
      });
      return;
    }
    if (this.dialogo.openDialogs.length) return;
    this.abrindoBusca = true;
    this.busca.abrir();
    try {
      const Paleta = await this.carregarPaleta();
      if (this.dialogo.openDialogs.length) {
        this.busca.fechar();
        return;
      }
      const referencia = this.dialogo.open(Paleta, {
        panelClass: 'paleta-dialogo',
        width: 'min(620px, calc(100vw - 2rem))',
        maxWidth: 'calc(100vw - 2rem)',
        autoFocus: true,
        restoreFocus: true,
      });
      referencia.afterClosed().subscribe(() => this.busca.fechar());
    } catch {
      this.busca.fechar();
      this.aviso.mostrar('Não foi possível abrir a busca. Recarregue a página e tente de novo.');
    } finally {
      this.abrindoBusca = false;
    }
  }

  @HostListener('document:click', ['$event'])
  clique(evento: MouseEvent): void {
    if ((evento.target as HTMLElement | null)?.closest('[data-busca]')) void this.abrirBusca();
  }

  @HostListener('document:keydown', ['$event'])
  atalho(evento: KeyboardEvent): void {
    const alvo = evento.target as HTMLElement | null;
    const emCampo =
      alvo instanceof HTMLInputElement ||
      alvo instanceof HTMLTextAreaElement ||
      alvo instanceof HTMLSelectElement ||
      alvo?.isContentEditable;
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLocaleLowerCase() === 'k') {
      evento.preventDefault();
      void this.abrirBusca();
    }
    if (
      evento.key === '/' &&
      !evento.ctrlKey &&
      !evento.altKey &&
      !evento.metaKey &&
      !emCampo &&
      !this.dialogo.openDialogs.length
    ) {
      evento.preventDefault();
      void this.abrirBusca();
    }
  }
}
