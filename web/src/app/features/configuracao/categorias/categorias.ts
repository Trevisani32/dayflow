import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { arvore } from '../../../core/financas/categorias';
import type { Categoria, TipoFinanceiro } from '../../../core/financas/financas';
import { FinancasService } from '../../../core/financas/financas.service';
import { textoDaQuantia } from '../../../core/metas/quantias';
import { Icone } from '../../../shared/icone/icone';
import { PaineisDeFinancas } from '../../financas/paineis-de-financas';

@Component({
  selector: 'app-bloco-de-categorias',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  templateUrl: './categorias.html',
  styleUrl: './categorias.scss',
})
export class BlocoDeCategorias {
  readonly financas = inject(FinancasService);
  readonly paineis = inject(PaineisDeFinancas);
  readonly tipo = signal<TipoFinanceiro>('DESPESA');
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  readonly ativas = computed(() => arvore(this.financas.categorias(), this.tipo(), false));
  readonly arquivadas = computed(() => arvore(this.financas.categorias(), this.tipo(), true));
  readonly arvoreDasDespesas = computed(() => arvore(this.financas.categorias(), 'DESPESA', false));
  readonly arvoreDasReceitas = computed(() => arvore(this.financas.categorias(), 'RECEITA', false));

  constructor() {
    void this.financas.carregarCategorias();
  }

  mudarTipo(tipo: TipoFinanceiro): void {
    this.tipo.set(tipo);
  }

  focarTitulo(): void {
    const titulo = this.titulo()?.nativeElement;
    titulo?.scrollIntoView?.({ block: 'start' });
    titulo?.focus();
  }

  textoDoUso(categoria: Categoria): string {
    const uso = categoria.uso;
    if (!uso.emUso) return 'Sem uso ainda';
    const partes: string[] = [];
    if (uso.lancamentosNoMes)
      partes.push(
        `${uso.lancamentosNoMes} ${uso.lancamentosNoMes === 1 ? 'lançamento' : 'lançamentos'} no mês`,
      );
    if (uso.contasFixas)
      partes.push(`${uso.contasFixas} ${uso.contasFixas === 1 ? 'conta fixa' : 'contas fixas'}`);
    if (uso.limite !== null) partes.push(`orçamento de ${textoDaQuantia('R$', uso.limite)}`);
    return partes.join(' · ') || 'Sem uso ainda';
  }
}
