import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AtividadesService } from '../../core/atividades/atividades.service';
import { prazoPorExtenso, dataCivil, somarDias } from '../../core/atividades/prazo';
import {
  LIMITE_FINAL,
  LIMITE_INICIAL,
  dataValida,
  diaPorExtenso,
  gradeDoMes,
  limitarDia,
  limitarPeriodo,
  mesDe,
  rotuloDoDia,
  semanaDe,
  somarMesesAoDia,
  tituloDaSemana,
  tituloDoMes,
} from '../../core/calendario/datas-do-calendario';
import { EventosService, chaveDaJanela, chaveDosIds } from '../../core/calendario/eventos.service';
import { MetasService } from '../../core/metas/metas.service';
import { ocorrenciasDoPeriodo } from '../../core/financas/contas';
import { FinancasService } from '../../core/financas/financas.service';
import { GrupoDaAgenda, ItemDoCalendario, itensDoPeriodo, rotuloDoItem } from '../../core/calendario/itens-do-calendario';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { Relogio } from '../../core/tempo/relogio';
import { Agenda } from '../../shared/agenda/agenda';
import { Alerta } from '../../shared/alerta/alerta';
import { Icone } from '../../shared/icone/icone';
import { PaineisDeAtividade } from '../atividades/paineis-de-atividade';
import { PaineisDeEvento } from './paineis-de-evento';
import { PaineisDeMeta } from '../metas/paineis-de-meta';
import { PaineisDeFinancas } from '../financas/paineis-de-financas';

type Vista = 'mes' | 'semana' | 'agenda';

interface Celula {
  readonly data: string;
  readonly numero: string;
  readonly fora: boolean;
  readonly foraDosLimites: boolean;
  readonly rotulo: string;
  readonly itens: readonly ItemDoCalendario[];
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Agenda, Alerta, Icone],
  templateUrl: './calendario.html',
  styleUrl: './calendario.scss',
})
export class CalendarioTela {
  readonly eventos = inject(EventosService);
  readonly atividades = inject(AtividadesService);
  readonly metas = inject(MetasService);
  readonly financas = inject(FinancasService);
  readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  private readonly relogio = inject(Relogio);
  readonly paineisDeEvento = inject(PaineisDeEvento);
  readonly paineisDeAtividade = inject(PaineisDeAtividade);
  readonly paineisDeMeta = inject(PaineisDeMeta);
  readonly paineisDeFinancas = inject(PaineisDeFinancas);
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly vista = signal<Vista>('mes');
  readonly diaSelecionado = signal(dataCivil(this.relogio.agora()));
  readonly hoje = computed(() => dataCivil(this.relogio.agora()));
  readonly mes = computed(() => mesDe(this.diaSelecionado()));
  readonly atividadesDosIds = signal<string | null>(null);
  readonly vistas: readonly { readonly chave: Vista; readonly nome: string }[] = [
    { chave: 'mes', nome: 'Mês' },
    { chave: 'semana', nome: 'Semana' },
    { chave: 'agenda', nome: 'Agenda' },
  ];
  readonly DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  readonly periodo = computed(
    () => {
      if (this.vista() === 'agenda') {
        const hoje = this.hoje();
        return limitarPeriodo(hoje, somarDias(hoje, 13));
      }
      const dias =
        this.vista() === 'mes' ? gradeDoMes(this.mes()) : semanaDe(this.diaSelecionado());
      return limitarPeriodo(dias[0]!, dias[dias.length - 1]!);
    },
    { equal: (a, b) => a.de === b.de && a.ate === b.ate },
  );
  readonly itens = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    const periodo = this.periodo();
    return itensDoPeriodo(
      this.eventos.ocorrencias(),
      this.atividades.atividades(),
      ids,
      periodo.de,
      periodo.ate,
      this.metas.metas(),
      ocorrenciasDoPeriodo(this.financas.contasDaJanela(), periodo.de, periodo.ate).map((ocorrencia) => ({
        contaId: ocorrencia.conta.id,
        mes: ocorrencia.mes,
        espacoId: ocorrencia.conta.espacoId,
        titulo: ocorrencia.conta.descricao,
        data: ocorrencia.vencimento,
        valor: ocorrencia.pagamento?.valor ?? ocorrencia.conta.valor,
        paga: ocorrencia.pagamento !== null,
      })),
    );
  });
  readonly pronto = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    const periodo = this.periodo();
    return (
      this.eventos.estado() === 'pronto' &&
      this.eventos.janelaCarregada() === chaveDaJanela(ids, periodo.de, periodo.ate) &&
      this.atividades.estado() === 'pronto' &&
      this.atividadesDosIds() === chaveDosIds(ids) &&
      this.metas.estado() === 'pronto' &&
      this.metas.idsCarregados() === chaveDosIds(ids) &&
      (!this.financas.pessoalNaSelecao() ||
        (this.financas.estadoDaJanela() === 'pronto' &&
          this.financas.janelaDasContas() === `${mesDe(periodo.de)}|${mesDe(periodo.ate)}`))
    );
  });
  readonly noInicio = computed(() =>
    this.vista() === 'mes'
      ? this.mes() === '2000-01'
      : this.vista() === 'semana' && semanaDe(this.diaSelecionado())[0]! <= LIMITE_INICIAL,
  );
  readonly noFim = computed(() =>
    this.vista() === 'mes'
      ? this.mes() === '2100-12'
      : this.vista() === 'semana' && semanaDe(this.diaSelecionado())[6]! >= LIMITE_FINAL,
  );
  readonly celulas = computed<readonly Celula[]>(() => {
    const dias =
      this.vista() === 'mes' ? gradeDoMes(this.mes()) : semanaDe(this.diaSelecionado());
    return dias.map((data) => {
      const foraDosLimites = data < LIMITE_INICIAL || data > LIMITE_FINAL;
      const fora = this.vista() === 'mes' && mesDe(data) !== this.mes();
      const itens = foraDosLimites ? [] : (this.itens().get(data) ?? []);
      return {
        data,
        numero: String(Number(data.slice(8))),
        fora: fora || foraDosLimites,
        foraDosLimites,
        rotulo: `${diaPorExtenso(data)}, ${itens.length} ${itens.length === 1 ? 'item' : 'itens'}`,
        itens,
      };
    });
  });
  readonly itensDoSelecionado = computed(() => this.itens().get(this.diaSelecionado()) ?? []);
  readonly gruposDaAgenda = computed(() =>
    this.gruposDosDias(
      Array.from({ length: 14 }, (_, indice) => somarDias(this.hoje(), indice)),
      this.hoje(),
    ),
  );

  constructor() {
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      if (!ids?.length) return;
      const chave = chaveDosIds(ids);
      untracked(() =>
        void this.atividades.carregar(ids).then(() => {
          if (chaveDosIds(this.selecao.idsSelecionados() ?? []) === chave) {
            this.atividadesDosIds.set(chave);
          }
        }),
      );
    });
    effect(() => {
      const periodo = this.periodo();
      if (this.financas.pessoalNaSelecao())
        untracked(() =>
          Promise.all([
            this.financas.carregarCategorias(),
            this.financas.carregarContas(mesDe(periodo.de), mesDe(periodo.ate)),
          ]),
        );
    });
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      if (ids?.length) untracked(() => void this.metas.carregar(ids));
    });
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      const periodo = this.periodo();
      if (ids?.length) untracked(() => void this.eventos.carregar(ids, periodo.de, periodo.ate));
    });
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      const dia = parametros.get('dia');
      const evento = Number(parametros.get('evento'));
      if (dataValida(dia)) {
        this.diaSelecionado.set(dia);
        if (this.vista() === 'agenda') this.vista.set('mes');
      }
      if (Number.isInteger(evento) && evento > 0) this.paineisDeEvento.abrir(evento);
      if (dia || parametros.get('evento')) {
        void this.router.navigate([], {
          relativeTo: this.rota,
          queryParams: { dia: null, evento: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }
    });
  }

  titulo(): string {
    if (this.vista() === 'mes') return tituloDoMes(this.mes());
    if (this.vista() === 'semana') return tituloDaSemana(semanaDe(this.diaSelecionado()));
    return 'Próximos 14 dias';
  }

  tituloDoDia(): string {
    return prazoPorExtenso(this.diaSelecionado(), null);
  }

  trocarVista(vista: Vista): void {
    this.vista.set(vista);
  }

  selecionar(data: string): void {
    if (data < LIMITE_INICIAL || data > LIMITE_FINAL) return;
    this.diaSelecionado.set(data);
  }

  andar(quantidade: number): void {
    if (this.vista() === 'mes') {
      this.diaSelecionado.set(limitarDia(somarMesesAoDia(this.diaSelecionado(), quantidade)));
    } else if (this.vista() === 'semana') {
      this.diaSelecionado.set(limitarDia(somarDias(this.diaSelecionado(), quantidade * 7)));
    }
  }

  irParaHoje(): void {
    this.diaSelecionado.set(this.hoje());
  }

  cor(espacoId: number): string {
    return this.espacos.espacos().find((espaco) => espaco.id === espacoId)?.cor ?? 'var(--acc)';
  }

  rotuloDoItem = rotuloDoItem;

  grupoDoSelecionado(): readonly GrupoDaAgenda[] {
    return this.itensDoSelecionado().length
      ? [{ chave: this.diaSelecionado(), titulo: null, itens: this.itensDoSelecionado() }]
      : [];
  }

  abrirItem(item: ItemDoCalendario): void {
    if (item.tipo === 'evento') this.paineisDeEvento.abrir(item.id);
    else if (item.tipo === 'meta') this.paineisDeMeta.abrir(item.id);
    else if (item.tipo === 'conta') this.paineisDeFinancas.abrirConta(item.id);
    else this.paineisDeAtividade.abrir(item.id);
  }

  private gruposDosDias(dias: readonly string[], hoje: string): readonly GrupoDaAgenda[] {
    return dias.flatMap((data) => {
      const itens = this.itens().get(data) ?? [];
      return itens.length ? [{ chave: data, titulo: rotuloDoDia(data, hoje), itens }] : [];
    });
  }
}
