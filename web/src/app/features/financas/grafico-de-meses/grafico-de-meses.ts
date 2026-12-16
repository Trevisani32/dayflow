import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { MovimentoDoMes } from '../../../core/financas/financas';
import { mesCurtoMinusculo, nomeDoMes } from '../../../core/financas/meses';
import { textoDaQuantia } from '../../../core/metas/quantias';
import { geometriaDeMeses } from './geometria-de-meses';

@Component({
  selector: 'app-grafico-de-meses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './grafico-de-meses.html',
  styleUrl: './grafico-de-meses.scss',
})
export class GraficoDeMeses implements OnDestroy {
  private readonly injector = inject(Injector);
  readonly movimento = input.required<readonly MovimentoDoMes[]>();
  readonly mesAtual = input.required<string>();
  private readonly figura = viewChild<ElementRef<HTMLElement>>('fig');
  private observador?: ResizeObserver;
  readonly largura = signal(0);
  readonly tabela = signal(false);
  readonly ativo = signal(11);
  readonly dica = signal<number | null>(null);
  readonly geometria = computed(() => geometriaDeMeses(this.movimento(), this.largura()));
  readonly posicaoDaDica = computed(() => {
    const indice = this.dica();
    const geometria = this.geometria();
    if (indice === null || !geometria) return { top: 0, left: 0 };
    const barra = geometria.barras[indice];
    if (!barra) return { top: 0, left: 0 };
    const larguraDaDica = 260;
    const esquerdaDesejada = Math.max(0, barra.cx + barra.largura + 8);
    return {
      top: Math.max(8, Math.min(barra.rec.y, barra.des.y) - 64),
      left: Math.min(esquerdaDesejada, Math.max(0, this.largura() - larguraDaDica)),
    };
  });
  constructor() {
    afterNextRender(() => this.observarFigura());
  }
  alternarTabela(): void {
    this.tabela.update((tabela) => !tabela);
    if (!this.tabela()) afterNextRender(() => this.observarFigura(), { injector: this.injector });
  }
  ngOnDestroy(): void {
    this.observador?.disconnect();
  }
  rotulo(item: MovimentoDoMes): string {
    return `${nomeDoMes(item.mes).toLocaleLowerCase('pt-BR')}: receitas ${textoDaQuantia('R$', item.receitas)}, despesas ${textoDaQuantia('R$', item.despesas)}`;
  }
  selecionar(indice: number, foco = false): void {
    this.ativo.set(indice);
    this.dica.set(indice);
    if (foco) document.querySelector<HTMLElement>(`#mes-hit-${indice}`)?.focus();
  }
  esconder(): void {
    this.dica.set(null);
  }
  teclas(evento: KeyboardEvent, indice: number): void {
    const ultimo = this.movimento().length - 1;
    let destino: number;
    if (evento.key === 'ArrowLeft') destino = Math.max(0, indice - 1);
    else if (evento.key === 'ArrowRight') destino = Math.min(ultimo, indice + 1);
    else if (evento.key === 'Home') destino = 0;
    else if (evento.key === 'End') destino = ultimo;
    else return;
    evento.preventDefault();
    this.selecionar(destino, true);
  }
  nomeDoMes = nomeDoMes;
  mesCurtoMinusculo = mesCurtoMinusculo;
  textoDaQuantia = textoDaQuantia;
  private observarFigura(): void {
    this.observador?.disconnect();
    const elemento = this.figura()?.nativeElement;
    if (!elemento || typeof ResizeObserver === 'undefined') return;
    this.observador = new ResizeObserver((entradas) =>
      this.largura.set(entradas[0]?.contentRect.width ?? elemento.clientWidth),
    );
    this.observador.observe(elemento);
    if (elemento.clientWidth) this.largura.set(elemento.clientWidth);
  }
}
