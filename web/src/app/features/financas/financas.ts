import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { dataCivil } from '../../core/atividades/prazo';
import { EspacosService } from '../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { contasDoMes, comecamDepois } from '../../core/financas/contas';
import { nomeCompleto } from '../../core/financas/categorias';
import { FinancasService } from '../../core/financas/financas.service';
import { mesValido, nomeDoMes, somarMes, vencimentoNoMes } from '../../core/financas/meses';
import {
  contasAPagar,
  despesasPorPrincipal,
  orcamentoDoMes,
  textoDoResultado,
  totaisDoMes,
} from '../../core/financas/totais';
import { dataCurta, textoDaQuantia } from '../../core/metas/quantias';
import { Relogio } from '../../core/tempo/relogio';
import { Alerta } from '../../shared/alerta/alerta';
import { Icone } from '../../shared/icone/icone';
import { BarrasComTabela, LinhaDeBarra } from './barras-com-tabela/barras-com-tabela';
import { ContaLinha } from './conta-linha/conta-linha';
import { GraficoDeMeses } from './grafico-de-meses/grafico-de-meses';
import { PaineisDeFinancas } from './paineis-de-financas';

interface Pedido {
  readonly tipo: 'lancamento' | 'conta';
  readonly id: number;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Icone, GraficoDeMeses, BarrasComTabela, ContaLinha],
  templateUrl: './financas.html',
  styleUrl: './financas.scss',
})
export class FinancasTela {
  readonly financas = inject(FinancasService);
  readonly espacos = inject(EspacosService);
  readonly selecao = inject(SelecaoDeEspaco);
  readonly paineis = inject(PaineisDeFinancas);
  private readonly relogio = inject(Relogio);
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly parametroMes = signal<string | null>(null);
  readonly pedido = signal<Pedido | null>(null);
  readonly selecaoEsperada = signal<string | null>(null);
  readonly hoje = computed(() => dataCivil(this.relogio.agora()));
  readonly mesDeHoje = computed(() => this.hoje().slice(0, 7));
  readonly mes = computed(() => {
    const mes = this.parametroMes();
    return mesValido(mes) && mes >= '2000-01' && mes <= somarMes(this.mesDeHoje(), 12)
      ? mes
      : this.mesDeHoje();
  });
  readonly pronto = computed(
    () => this.financas.estadoDoMes() === 'pronto' && this.financas.mes() === this.mes(),
  );
  readonly totais = computed(() => totaisDoMes(this.financas.lancamentos()));
  readonly contas = computed(() => contasDoMes(this.financas.contas(), this.mes()));
  readonly contasDepois = computed(() => comecamDepois(this.financas.contas(), this.mes()));
  readonly despesas = computed<readonly LinhaDeBarra[]>(() => {
    const linhas = despesasPorPrincipal(this.financas.lancamentos(), this.financas.categorias());
    const maior = linhas[0]?.total ?? 1;
    return linhas.map((linha) => ({
      id: linha.categoriaId,
      nome: linha.nome,
      valor: linha.total,
      largura: (linha.total / maior) * 100,
    }));
  });
  readonly orcamento = computed<readonly LinhaDeBarra[]>(() =>
    orcamentoDoMes(
      this.financas.limites(),
      this.financas.categorias(),
      this.financas.lancamentos(),
    ).map(({ categoriaId, nome, gasto, limite, largura, estouro: acima }) => ({
      id: categoriaId,
      nome,
      valor: gasto,
      limite,
      largura,
      acima,
    })),
  );

  constructor() {
    this.rota.queryParamMap.subscribe((params) => {
      this.parametroMes.set(params.get('mes'));
      const lancamento = params.get('lancamento');
      const conta = params.get('conta');
      this.pedido.set(
        lancamento && /^[1-9]\d*$/u.test(lancamento)
          ? { tipo: 'lancamento', id: Number(lancamento) }
          : conta && /^[1-9]\d*$/u.test(conta)
            ? { tipo: 'conta', id: Number(conta) }
            : null,
      );
      this.selecaoEsperada.set(null);
    });
    effect(() => {
      const mes = this.mes();
      if (this.financas.pessoalNaSelecao())
        untracked(() => {
          void this.financas.carregarMes(mes);
          void this.financas.carregarCategorias();
        });
    });
    effect(() => {
      if (
        !this.pedido() ||
        this.selecaoEsperada() !== null ||
        !this.espacos.pessoal() ||
        !this.selecao.idsSelecionados()
      )
        return;
      if (untracked(() => this.financas.garantirPessoal()))
        this.selecaoEsperada.set(untracked(() => JSON.stringify(this.selecao.selecao())));
    });
    effect(() => {
      const pedido = this.pedido();
      const esperada = this.selecaoEsperada();
      if (pedido && esperada !== null && JSON.stringify(this.selecao.selecao()) !== esperada)
        this.limparPedido();
    });
    effect(() => {
      const pedido = this.pedido();
      if (
        !pedido ||
        this.selecaoEsperada() === null ||
        JSON.stringify(this.selecao.selecao()) !== this.selecaoEsperada() ||
        !this.financas.pessoalNaSelecao() ||
        !this.pronto()
      )
        return;
      if (pedido.tipo === 'lancamento') this.paineis.abrirLancamento(pedido.id);
      else this.paineis.abrirConta(pedido.id);
      this.limparPedido();
    });
  }

  mudarMes(quantidade: number): void {
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: { mes: somarMes(this.mes(), quantidade) },
      queryParamsHandling: 'merge',
    });
  }
  mostrarPessoal(): void {
    this.selecao.selecionar({ tipo: 'pessoal' });
  }
  irParaCategorias(): void {
    void this.router.navigate(['/configuracao'], { queryParams: { secao: 'categorias' } });
  }
  abrirLancamento(id: number): void {
    this.paineis.abrirLancamento(id);
  }
  vencimentoNoMes = vencimentoNoMes;
  nomeDoMes = nomeDoMes;
  somarMes = somarMes;
  textoDaQuantia = textoDaQuantia;
  textoDoResultado = textoDoResultado;
  dataCurta = dataCurta;
  contasAPagar = contasAPagar;
  nomeCompleto = nomeCompleto;

  private limparPedido(): void {
    this.pedido.set(null);
    this.selecaoEsperada.set(null);
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: { lancamento: null, conta: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
