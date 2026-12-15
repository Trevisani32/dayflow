import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { dataCompleta, dataPorExtenso, quantiaCurta, textoDaQuantia } from '../../../../../core/metas/quantias';
import type { RegistroDaMeta } from '../../../../../core/metas/meta';
import { geometriaDaEvolucao } from './geometria-da-evolucao';

@Component({
  selector: 'app-grafico-de-evolucao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './evolucao.html',
  styleUrl: './evolucao.scss',
})
export class GraficoDeEvolucao {
  readonly registros = input.required<readonly RegistroDaMeta[]>();
  readonly alvo = input.required<number>();
  readonly unidade = input<string | null>(null);
  readonly hoje = input.required<string>();
  private readonly figura = viewChild<ElementRef<HTMLElement>>('fig');
  private readonly destruir = inject(DestroyRef);
  readonly largura = signal(0);
  readonly altura = 240;
  readonly ativo = signal(0);
  readonly dica = signal<number | null>(null);
  readonly geometria = computed(() => geometriaDaEvolucao(this.registros(), this.alvo(), this.hoje(), this.largura(), this.altura));

  constructor() {
    effect(() => this.ativo.set(Math.max(0, this.registros().length - 1)));
    afterNextRender(() => {
      const elemento = this.figura()?.nativeElement;
      if (!elemento || typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(([entrada]) => this.largura.set(Math.round(entrada.contentRect.width)));
      queueMicrotask(() => observador.observe(elemento));
      this.destruir.onDestroy(() => observador.disconnect());
    });
  }

  mostrar(indice: number): void { this.ativo.set(indice); this.dica.set(indice); }
  esconder(): void { this.dica.set(null); }
  teclas(evento: KeyboardEvent, indice: number): void {
    const total = this.registros().length;
    const destino = evento.key === 'ArrowLeft' ? Math.max(0, indice - 1) : evento.key === 'ArrowRight' ? Math.min(total - 1, indice + 1) : evento.key === 'Home' ? 0 : evento.key === 'End' ? total - 1 : null;
    if (destino === null) return;
    evento.preventDefault(); this.ativo.set(destino); this.mostrar(destino);
    (evento.currentTarget as HTMLElement).closest('svg')?.querySelector<HTMLElement>(`[data-indice="${destino}"]`)?.focus();
  }
  rotulo(registro: Pick<RegistroDaMeta, 'data' | 'valor'>): string { return `${dataCompleta(registro.data)}: ${textoDaQuantia(this.unidade(), registro.valor)}`; }
  quantiaCurta = quantiaCurta;
  textoDaQuantia = textoDaQuantia;
  dataPorExtenso = dataPorExtenso;
  esquerdaDica(indice: number): boolean { const ponto = this.geometria()?.pontos[indice]; return !!ponto && ponto.x > this.largura() / 2; }
}
