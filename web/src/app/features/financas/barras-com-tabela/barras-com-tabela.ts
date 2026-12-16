import {
  ChangeDetectionStrategy,
  Component,
  contentChild,
  ElementRef,
  effect,
  computed,
  afterNextRender,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { textoDaQuantia } from '../../../core/metas/quantias';

export interface LinhaDeBarra {
  readonly id: number;
  readonly nome: string;
  readonly valor: number;
  readonly largura: number;
  readonly limite?: number;
  readonly acima?: boolean;
}

@Component({
  selector: 'app-barras-com-tabela',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barras-com-tabela.html',
  styleUrl: './barras-com-tabela.scss',
})
export class BarrasComTabela {
  readonly titulo = input.required<string>();
  readonly tipo = input.required<'despesas' | 'orcamento'>();
  readonly linhas = input.required<readonly LinhaDeBarra[]>();
  readonly vazio = input.required<string>();
  readonly pronto = input(true);
  private readonly injetor = inject(Injector);
  private readonly acao = contentChild<ElementRef<HTMLElement>>('acao');
  private readonly corpo = viewChild<ElementRef<HTMLElement>>('corpo');
  private readonly dicaElemento = viewChild<ElementRef<HTMLElement>>('dicaElemento');
  readonly tabela = signal(false);
  readonly ativa = signal(0);
  readonly dica = signal<number | null>(null);
  readonly posicaoDaDica = signal({ top: 0, left: 0 });
  readonly temAcao = computed(() => this.acao() !== undefined);
  readonly soma = computed(() => this.linhas().reduce((soma, linha) => soma + linha.valor, 0));
  percentual(linha: LinhaDeBarra): number {
    return this.tipo() === 'despesas'
      ? Math.round((linha.valor / (this.soma() || 1)) * 100)
      : Math.round((linha.valor / (linha.limite || 1)) * 100);
  }
  constructor() {
    effect(() => {
      const linhas = this.linhas();
      if (!linhas.length) {
        this.ativa.set(0);
        this.dica.set(null);
      } else if (this.ativa() >= linhas.length) {
        this.ativa.set(0);
        if (this.dica() !== null) this.dica.set(0);
      }
    });
  }
  detalhe(linha: LinhaDeBarra): string {
    const { acima } = linha;
    return this.tipo() === 'despesas'
      ? `${this.percentual(linha)}% das despesas do mês`
      : acima
        ? `${textoDaQuantia('R$', linha.valor - (linha.limite || 0))} acima do limite`
        : `${this.percentual(linha)}% do limite`;
  }
  acima(linha: LinhaDeBarra): boolean {
    return linha.acima === true;
  }
  mostrar(indice: number): void {
    this.ativa.set(indice);
    this.dica.set(indice);
    afterNextRender(() => this.posicionar(indice), { injector: this.injetor });
  }
  esconder(): void {
    this.dica.set(null);
  }
  teclas(evento: KeyboardEvent, indice: number): void {
    const ultimo = this.linhas().length - 1;
    let destino: number;
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowRight')
      destino = Math.min(ultimo, indice + 1);
    else if (evento.key === 'ArrowUp' || evento.key === 'ArrowLeft')
      destino = Math.max(0, indice - 1);
    else if (evento.key === 'Home') destino = 0;
    else if (evento.key === 'End') destino = ultimo;
    else return;
    evento.preventDefault();
    this.ativa.set(destino);
    document
      .querySelector<HTMLElement>(`#barra-${this.titulo().replace(/\s/gu, '-')}-${destino}`)
      ?.focus();
    this.mostrar(destino);
  }
  alternar(): void {
    this.tabela.set(!this.tabela());
    this.dica.set(null);
  }
  textoDaQuantia = textoDaQuantia;
  private posicionar(indice: number): void {
    const corpo = this.corpo()?.nativeElement;
    const dica = this.dicaElemento()?.nativeElement;
    const linha = corpo?.querySelector<HTMLElement>(`[data-indice="${indice}"]`);
    const barra = linha?.querySelector<HTMLElement>('.t');
    if (!corpo || !dica || !linha || !barra) return;
    const c = corpo.getBoundingClientRect();
    const l = linha.getBoundingClientRect();
    const t = barra.getBoundingClientRect();
    const d = dica.getBoundingClientRect();
    const topo = l.top - c.top - d.height - 6;
    const esquerda = Math.max(
      0,
      Math.min(
        c.width - d.width,
        t.left - c.left + t.width * (this.linhas()[indice]!.largura / 100) - d.width / 2,
      ),
    );
    this.posicaoDaDica.set({ top: topo < 0 ? l.bottom - c.top + 6 : topo, left: esquerda });
  }
}
