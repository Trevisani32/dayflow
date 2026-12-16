import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { EventosService, chaveDaJanela } from '../../core/calendario/eventos.service';
import { diaDaSemanaCurto, diaPorExtenso, mesDe, rotuloDoDia } from '../../core/calendario/datas-do-calendario';
import { GrupoDaAgenda, ItemDoCalendario, itensDoPeriodo } from '../../core/calendario/itens-do-calendario';
import { AuthService } from '../../core/auth/auth.service';
import { sobreCor } from '../../core/aparencia/contraste';
import { AtividadesService } from '../../core/atividades/atividades.service';
import { MetasService } from '../../core/metas/metas.service';
import { metasDoHoje as filtrarMetasDoHoje, percentual as percentualDaMeta, progressoDaMeta } from '../../core/metas/progresso';
import type { Meta } from '../../core/metas/meta';
import { AvisosService } from '../../core/avisos/avisos.service';
import { ordenarAvisos, vigente } from '../../core/avisos/datas-do-aviso';
import { chaveDosIds } from '../../core/calendario/eventos.service';
import { Atividade } from '../../core/atividades/atividade';
import {
  atrasada,
  dataCivil,
  horaCivil,
  paraHoje as filtrarParaHoje,
  somarDias,
  textoDoAtraso,
} from '../../core/atividades/prazo';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { Relogio } from '../../core/tempo/relogio';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Confete } from '../../shared/confete/confete';
import { dataPorExtenso } from '../../shared/datas/data-por-extenso';
import { saudacao } from '../../shared/datas/saudacao';
import { Icone } from '../../shared/icone/icone';
import { Alerta } from '../../shared/alerta/alerta';
import { Agenda } from '../../shared/agenda/agenda';
import { PaineisDeAtividade } from '../atividades/paineis-de-atividade';
import { PaineisDeEvento } from '../calendario/paineis-de-evento';
import { PaineisDeAviso } from '../avisos/paineis-de-aviso';
import { PaineisDeMeta } from '../metas/paineis-de-meta';
import { Nota } from '../../shared/nota/nota';
import { FinancasService } from '../../core/financas/financas.service';
import { contasAVencer as calcularContasAVencer } from '../../core/financas/contas';
import { mesCurto } from '../../core/financas/meses';
import { textoDoResultado } from '../../core/financas/totais';
import { textoDaQuantia } from '../../core/metas/quantias';
import { ContaLinha } from '../financas/conta-linha/conta-linha';
import { PaineisDeFinancas } from '../financas/paineis-de-financas';
import { ConcluidasService } from '../../core/desempenho/concluidas.service';
import { semanasDoHoje } from '../../core/desempenho/janelas';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Agenda, Alerta, Icone, Nota, RouterLink, ContaLinha],
  templateUrl: './hoje.html',
  styleUrl: './hoje.scss',
})
export class Hoje {
  private readonly auth = inject(AuthService);
  private readonly relogio = inject(Relogio);
  readonly atividades = inject(AtividadesService);
  readonly eventos = inject(EventosService);
  readonly avisos = inject(AvisosService);
  readonly metas = inject(MetasService);
  readonly financas = inject(FinancasService);
  readonly paineis = inject(PaineisDeAtividade);
  readonly paineisDeEvento = inject(PaineisDeEvento);
  readonly paineisDeAviso = inject(PaineisDeAviso);
  readonly paineisDeMeta = inject(PaineisDeMeta);
  readonly paineisDeFinancas = inject(PaineisDeFinancas);
  private readonly concluidas = inject(ConcluidasService);
  private readonly confete = inject(Confete);
  private readonly aviso = inject(AvisoRapido);
  readonly selecao = inject(SelecaoDeEspaco);
  private readonly router = inject(Router);
  private readonly espacosService = inject(EspacosService);
  readonly agora = this.relogio.agora;
  readonly hoje = computed(() => dataCivil(this.agora()));
  readonly data = computed(() => dataPorExtenso(this.agora()));
  readonly cumprimento = computed(() => saudacao(this.agora()));
  readonly visiveis = computed(() => {
    const ids = this.selecao.idsSelecionados();
    return ids?.length
      ? this.atividades.atividades().filter((atividade) => ids.includes(atividade.espacoId))
      : [];
  });
  readonly paraHoje = computed(() => filtrarParaHoje(this.visiveis(), this.agora()));
  readonly feitas = computed(
    () => this.paraHoje().filter((atividade) => atividade.coluna === 'FEITO').length,
  );
  readonly total = computed(() => this.paraHoje().length);
  readonly pendentes = computed(() => this.total() - this.feitas());
  readonly percentual = computed(() =>
    this.total() ? Math.round((this.feitas() / this.total()) * 100) : 0,
  );
  readonly itens = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    const hoje = this.hoje();
    return itensDoPeriodo(
      this.eventos.ocorrencias(),
      this.atividades.atividades(),
      ids,
      hoje,
      somarDias(hoje, 6),
      this.metas.metas(),
    );
  });
  readonly eventosDeHoje = computed(() =>
    (this.itens().get(this.hoje()) ?? []).filter((item) => item.tipo === 'evento'),
  );
  readonly prontoParaVazio = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    return (
      this.eventos.estado() === 'pronto' &&
      this.eventos.janelaCarregada() === chaveDaJanela(ids, this.hoje(), somarDias(this.hoje(), 6))
    );
  });
  readonly fixados = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    return ordenarAvisos(
      this.avisos
        .avisos()
        .filter((aviso) => aviso.fixado && ids.includes(aviso.espacoId) && vigente(aviso, this.hoje())),
    );
  });
  readonly avisosProntos = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    return this.avisos.estado() === 'pronto' && this.avisos.idsCarregados() === chaveDosIds(ids);
  });
  readonly metasDoHoje = computed(() =>
    filtrarMetasDoHoje(this.metas.metas(), this.selecao.idsSelecionados() ?? []),
  );
  readonly metasProntas = computed(() => {
    const ids = this.selecao.idsSelecionados() ?? [];
    return this.metas.estado() === 'pronto' && this.metas.idsCarregados() === chaveDosIds(ids);
  });
  readonly resumo = computed(() => {
    const pendentes = this.pendentes();
    const atividades = pendentes
      ? `${pendentes} ${pendentes === 1 ? 'atividade pede' : 'atividades pedem'} atenção hoje`
      : 'Nenhuma atividade pendente para hoje';
    const eventos = this.eventosDeHoje().length;
    return eventos
      ? `${atividades} e ${eventos} ${eventos === 1 ? 'evento' : 'eventos'} na agenda.`
      : `${atividades}.`;
  });
  readonly proximo = computed(() => {
    const hora = horaCivil(this.agora());
    const hoje = this.eventosDeHoje().find((item) => item.hora && item.hora >= hora);
    if (hoje) return `${hoje.titulo} às ${hoje.hora}`;
    const amanha = (this.itens().get(somarDias(this.hoje(), 1)) ?? []).find(
      (item) => item.tipo === 'evento',
    );
    return amanha ? `amanhã, ${amanha.titulo}${amanha.hora ? ` às ${amanha.hora}` : ''}` : null;
  });
  readonly semana = computed(() =>
    Array.from({ length: 7 }, (_, indice) => {
      const data = somarDias(this.hoje(), indice);
      const itens = this.itens().get(data) ?? [];
      return {
        data,
        curto: indice === 0 ? 'Hoje' : diaDaSemanaCurto(data),
        numero: String(Number(data.slice(8))),
        rotulo: `${diaPorExtenso(data)}: ${itens.length} ${itens.length === 1 ? 'item' : 'itens'}`,
        itens,
      };
    }),
  );
  readonly proximosDias = computed<readonly GrupoDaAgenda[]>(() => {
    let restantes = 5;
    return Array.from({ length: 7 }, (_, indice) => somarDias(this.hoje(), indice)).flatMap((data) => {
      if (!restantes) return [];
      const itens = (this.itens().get(data) ?? []).filter((item) => item.tipo === 'evento').slice(0, restantes);
      restantes -= itens.length;
      return itens.length
        ? [{ chave: data, titulo: rotuloDoDia(data, this.hoje()), itens }]
        : [];
    });
  });
  readonly contasAVencer = computed(() =>
    calcularContasAVencer(this.financas.contasDaJanela(), this.hoje()),
  );
  private readonly concluidasInternas = signal<readonly import('../../core/desempenho/desempenho').AtividadeConcluida[]>([]);
  private pedidoDasConcluidas = 0;
  readonly concluidasPorSemana = computed(() => {
    const semanas = semanasDoHoje(this.hoje());
    const totais = semanas.map((semana) => this.concluidasInternas().filter((atividade) => {
      const data = dataCivil(new Date(atividade.concluidaEm));
      return data >= semana.inicio && data <= semana.fim;
    }).length);
    const maximo = Math.max(...totais, 1);
    return semanas.map((semana, indice) => ({ ...semana, total: totais[indice]!, altura: Math.max(4, totais[indice]! / maximo * 100) }));
  });

  constructor() {
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      if (ids?.length) untracked(() => void this.atividades.carregar(ids));
    });
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      const hoje = this.hoje();
      this.atividades.atividades().filter((atividade) => atividade.coluna === 'FEITO').map((atividade) => atividade.id).join(',');
      if (ids?.length) untracked(() => void this.carregarConcluidas(ids, hoje));
    });
    effect(() => {
      const hoje = this.hoje();
      if (this.financas.pessoalNaSelecao())
        untracked(() => {
          void this.financas.carregarCategorias();
          void this.financas.carregarContas(mesDe(somarDias(hoje, -3)), mesDe(somarDias(hoje, 7)));
          void this.financas.carregarResumo(mesDe(hoje));
        });
    });
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      if (ids?.length) untracked(() => void this.avisos.carregar(ids));
    });
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      if (ids?.length) untracked(() => void this.metas.carregar(ids));
    });
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      const dia = this.hoje();
      if (ids?.length) untracked(() => void this.eventos.carregar(ids, dia, somarDias(dia, 6)));
    });
  }

  primeiroNome(): string {
    return this.auth.usuario()?.nome.split(/\s+/)[0] ?? '';
  }

  nomeDoEspaco(id: number): string {
    return this.espacosService.espacos().find((espaco) => espaco.id === id)?.nome ?? '';
  }

  cor(atividade: Pick<Atividade | Meta, 'espacoId'>): string {
    return (
      this.espacosService.espacos().find((espaco) => espaco.id === atividade.espacoId)?.cor ??
      'var(--acc)'
    );
  }

  sobreCor(atividade: Atividade): string {
    return sobreCor(this.cor(atividade));
  }

  textoAtraso(atividade: Atividade): string {
    return textoDoAtraso(atividade, this.agora());
  }
  atrasada(atividade: Atividade): boolean {
    return atrasada(atividade, this.agora());
  }
  itensFeitos(atividade: Atividade): number {
    return atividade.itens.filter((item) => item.feito).length;
  }
  percentualDaMeta = percentualDaMeta;
  progressoDaMeta = progressoDaMeta;
  mesCurto = mesCurto;
  mesDe = mesDe;
  textoDoResultado = textoDoResultado;
  textoDaQuantia = textoDaQuantia;

  abrirItem(item: ItemDoCalendario): void {
    if (item.tipo === 'evento') this.paineisDeEvento.abrir(item.id);
    else this.paineis.abrir(item.id);
  }

  irParaDia(data: string): void {
    void this.router.navigate(['/calendario'], { queryParams: { dia: data } });
  }

  async alternar(atividade: Atividade, evento: Event): Promise<void> {
    const destino = atividade.coluna === 'FEITO' ? 'A_FAZER' : 'FEITO';
    if (destino === 'FEITO') this.confete.soltar(evento.currentTarget as Element);
    const resposta = await this.atividades.mover(atividade.id, destino, null);
    if (resposta && destino === 'FEITO') this.aviso.mostrar('Atividade concluída.');
  }

  private async carregarConcluidas(ids: readonly number[], hoje: string): Promise<void> {
    const pedido = ++this.pedidoDasConcluidas;
    try {
      const dados = await this.concluidas.doPeriodo(ids, somarDias(hoje, -41), hoje);
      if (pedido === this.pedidoDasConcluidas) this.concluidasInternas.set(dados);
    } catch { if (pedido === this.pedidoDasConcluidas) this.concluidasInternas.set([]); }
  }
}
