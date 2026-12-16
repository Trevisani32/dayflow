import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, input, output, inject, signal } from '@angular/core';
import type { ColunaDoGrafico, SerieDeColunas } from './geometria-de-colunas';
import { geometria } from './geometria-de-colunas';

@Component({
  // eslint-disable-next-line @angular-eslint/component-selector -- o host semântico é definido pelo contrato da tela.
  selector: 'section[appGraficoDeColunas]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './grafico-de-colunas.html',
  styleUrl: './grafico-de-colunas.scss',
})
export class GraficoDeColunas {
  readonly id = input.required<string>();
  readonly titulo = input.required<string>();
  readonly rotuloDaTabela = input.required<'Semana' | 'Dia'>();
  readonly colunas = input.required<readonly ColunaDoGrafico[]>();
  readonly series = input.required<readonly SerieDeColunas[]>();
  readonly inteiro = input(false);
  readonly selecionavel = input(false);
  readonly indices = input<readonly number[]>([]);
  readonly selecionada = input<number | null>(null);
  readonly formatar = input<(valor: number) => string>((valor) => String(valor));
  readonly formatarColuna = input<(indice: number) => string>((indice) => this.colunas()[indice]?.longo ?? '');
  readonly rotular = input<((indice: number) => boolean) | undefined>(undefined);
  readonly emTabela = input(false);
  readonly escolher = output<number | null>();
  readonly alternarTabela = output<void>();
  private readonly hospedeiro = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly largura = signal(360);
  private observador: ResizeObserver | null = null;
  readonly foco = signal<number | null>(null);
  readonly dica = signal<number | null>(null);
  readonly dicaAtual = computed(() => this.dica() === null ? null : { indice: this.dica()! });
  readonly desenho = computed(() => geometria(this.colunas(), this.series(), this.largura(), 220, { inteiro: this.inteiro(), selecionada: this.selecionada(), rotular: this.rotular() }));

  constructor() {
    afterNextRender(() => this.observar());
    effect(() => { this.emTabela(); queueMicrotask(() => this.observar()); });
  }

  alternar(): void { this.alternarTabela.emit(); }
  total(indice: number): number { return this.series().reduce((soma, serie) => soma + (serie.valores[indice] ?? 0), 0); }
  indiceReal(indice: number): number { return this.indices()[indice] ?? indice; }
  rotulo(indice: number): string { return this.series().map((serie) => `${serie.nome} ${this.formatar()(serie.valores[indice] ?? 0)}`).join(', '); }
  rotuloDaColuna(indice: number): string { return `${this.formatarColuna()(indice)}: ${this.rotulo(indice)}`; }
  yDaGrade(valor: number): number { return 20 + (1 - valor / this.desenho().maximo) * 174; }
  textoDoEixo(valor: number): string { return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(valor); }
  mostrarDica(indice: number): void { this.dica.set(indice); }
  esconderDica(): void { this.dica.set(null); }
  tabIndex(indice: number): number { return this.indiceReal(indice) === (this.selecionada() ?? this.indiceReal(this.colunas().length - 1)) ? 0 : -1; }
  escolherIndice(indice: number, elemento?: HTMLElement): void {
    if (!this.selecionavel()) return;
    this.escolher.emit(this.selecionada() === this.indiceReal(indice) ? null : this.indiceReal(indice));
    queueMicrotask(() => elemento?.focus());
  }
  navegar(evento: KeyboardEvent, indice: number, elemento: HTMLElement): void {
    const ultimo = this.colunas().length - 1;
    let proximo: number | null = null;
    if (evento.key === 'ArrowLeft' || evento.key === 'ArrowUp') proximo = Math.max(0, indice - 1);
    if (evento.key === 'ArrowRight' || evento.key === 'ArrowDown') proximo = Math.min(ultimo, indice + 1);
    if (evento.key === 'Home') proximo = 0;
    if (evento.key === 'End') proximo = ultimo;
    if (evento.key === 'Enter' || evento.key === ' ') { evento.preventDefault(); this.escolherIndice(indice, elemento); return; }
    if (proximo === null) return;
    evento.preventDefault();
    const alvo = elemento.closest('svg')?.querySelector<HTMLElement>(`[data-indice="${proximo}"]`);
    alvo?.focus();
  }
  private observar(): void {
    this.observador?.disconnect();
    const figura = this.hospedeiro.nativeElement.querySelector<HTMLElement>('.graf');
    if (!figura) return;
    this.observador = new ResizeObserver((entradas) => this.largura.set(Math.max(120, Math.round(entradas[0]?.contentRect.width ?? figura.clientWidth))));
    this.observador.observe(figura);
  }
}
