import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MatDialogState } from '@angular/material/dialog';
import { ItemDaBusca } from '../../core/busca/busca';
import { BuscaRapidaService } from '../../core/busca/busca-rapida.service';
import { Icone } from '../../shared/icone/icone';

@Component({
  selector: 'app-paleta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icone],
  templateUrl: './paleta.html',
})
export class Paleta {
  readonly busca = inject(BuscaRapidaService);
  readonly referencia = inject(MatDialogRef<Paleta>);
  readonly ativoId = signal<string | null>(null);
  private readonly enterPendente = signal(false);
  readonly itens = computed(() => this.busca.itens());
  readonly ativo = computed(() =>
    Math.max(
      0,
      this.itens().findIndex((item) => item.id === this.ativoId()),
    ),
  );
  readonly grupos = computed(() =>
    ['encontrados', 'acoes', 'telas']
      .map((grupo) => ({ grupo, itens: this.itens().filter((item) => item.grupo === grupo) }))
      .filter((grupo) => grupo.itens.length),
  );

  constructor() {
    effect(() => {
      const itens = this.itens();
      const id = untracked(this.ativoId);
      if (itens.length && !itens.some((item) => item.id === id)) this.ativoId.set(itens[0].id);
    });
    effect(() => {
      if (!this.enterPendente() || !this.busca.pronto()) return;
      this.enterPendente.set(false);
      if (this.referencia.getState() !== MatDialogState.OPEN) return;
      const itens = untracked(this.itens);
      if (itens.length) this.executar(itens[untracked(this.ativo)]);
    });
  }

  @HostListener('keydown', ['$event'])
  tecla(evento: KeyboardEvent): void {
    const itens = this.itens();
    if (evento.key === 'Escape') this.enterPendente.set(false);
    if (evento.key === 'Enter' && !this.busca.pronto()) {
      evento.preventDefault();
      this.enterPendente.set(true);
      return;
    }
    if (!itens.length) return;
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault();
      const passo = evento.key === 'ArrowDown' ? 1 : -1;
      this.ativoId.set(itens[(this.ativo() + passo + itens.length) % itens.length].id);
    }
    if (evento.key === 'Enter') {
      evento.preventDefault();
      this.executar(itens[this.ativo()]);
    }
  }

  buscar(termo: string): void {
    this.ativoId.set(null);
    this.enterPendente.set(false);
    this.busca.definirTermo(termo);
  }
  executar(item: ItemDaBusca): void {
    this.busca.executar(item);
    this.referencia.close();
  }
}
