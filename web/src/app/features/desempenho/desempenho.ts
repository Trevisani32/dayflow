import { ChangeDetectionStrategy, Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { Icone } from '../../shared/icone/icone';
import { Alerta } from '../../shared/alerta/alerta';
import { EspacosService } from '../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { DesempenhoService } from '../../core/desempenho/desempenho.service';
import type { Periodo } from '../../core/desempenho/desempenho';
import { PaineisDeTempo } from '../tempo/paineis-de-tempo';
import { PainelDoItem } from './painel-do-item/painel-do-item';

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, imports: [Alerta, Icone, PainelDoItem], templateUrl: './desempenho.html', styleUrl: './desempenho.scss' })
export class DesempenhoTela implements OnDestroy {
  readonly desempenho = inject(DesempenhoService);
  readonly espacos = inject(EspacosService);
  private readonly selecao = inject(SelecaoDeEspaco);
  private readonly paineis = inject(PaineisDeTempo);
  readonly periodo = signal<Periodo>(4);
  readonly aberto = signal<number | null>(null);
  readonly semana = signal<number | null>(null);
  readonly animar = signal(false);
  readonly itens = computed(() => {
    const pessoal = this.espacos.pessoal();
    return [...(pessoal ? [pessoal] : []), ...this.espacos.trabalhosAtivos()];
  });
  readonly itemAberto = computed(() => this.itens().find((item) => item.id === this.aberto()) ?? null);

  constructor() {
    this.desempenho.acompanhar();
    effect(() => {
      const itens = this.itens(); const selecao = this.selecao.selecao(); const atual = this.aberto();
      if (atual !== null && itens.some((item) => item.id === atual)) return;
      const escolhido = selecao.tipo === 'trabalho' ? selecao.id : selecao.tipo === 'trabalhos' ? itens.find((item) => item.tipo === 'TRABALHO')?.id : this.espacos.pessoal()?.id;
      this.aberto.set(escolhido ?? itens[0]?.id ?? null);
    });
  }
  ngOnDestroy(): void { this.desempenho.soltar(); }
  abrir(id: number): void { if (id === this.aberto()) return; this.aberto.set(id); this.semana.set(null); this.animar.set(true); setTimeout(() => this.animar.set(false), 450); }
  mudarPeriodo(periodo: Periodo): void { this.periodo.set(periodo); this.semana.set(null); }
  registrarTempo(): void { this.paineis.abrirRegistro({ espacoId: this.aberto() ?? undefined }); }
  horas(id: number): number { return this.desempenho.resumo(id, this.periodo()).periodo.horas; }
  concluidas(id: number): number { return this.desempenho.resumo(id, this.periodo()).periodo.concluidas; }
  textoDoSubtitulo(id: number, pessoal: boolean): string {
    const resumo = this.desempenho.resumo(id, this.periodo()).periodo;
    const noPrazo = resumo.concluidas ? `${Math.round(resumo.noPrazo / resumo.concluidas * 100)}%` : '—';
    if (pessoal) return `${noPrazo} no prazo · ${this.horas(id).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h de tempo`;
    return `${resumo.concluidas} ${resumo.concluidas === 1 ? 'entrega' : 'entregas'} · ${noPrazo} no prazo`;
  }
  valoresDaSpark(id: number, pessoal: boolean): readonly number[] {
    return this.desempenho.resumo(id, this.periodo()).semanas?.map((semana) => pessoal ? semana.concluidas : semana.horas) ?? [];
  }
  alturaDaSpark(valor: number, valores: readonly number[]): number { return Math.max(1.5, valor / Math.max(...valores, 1) * 28); }
  xDaSpark(indice: number, quantidade: number): number { const largura = 100 / quantidade; return indice * largura + largura * .18; }
  larguraDaSpark(quantidade: number): number { return 100 / quantidade * .64; }
}
