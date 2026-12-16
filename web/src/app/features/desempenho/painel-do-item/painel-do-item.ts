import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Espaco } from '../../../core/espacos/espaco';
import type { Atividade } from '../../../core/atividades/atividade';
import { EspacosService } from '../../../core/espacos/espacos.service';
import type { Periodo } from '../../../core/desempenho/desempenho';
import { DesempenhoService } from '../../../core/desempenho/desempenho.service';
import { janelas, rotuloDaJanela } from '../../../core/desempenho/janelas';
import { dataCompleta, dataCurta } from '../../../core/metas/quantias';
import { textoDasHoras, textoDosMinutos, umaCasa } from '../../../core/tempo/formatos';
import { PaineisDeTempo } from '../../tempo/paineis-de-tempo';
import { PaineisDeAtividade } from '../../atividades/paineis-de-atividade';
import { PaineisDeMeta } from '../../metas/paineis-de-meta';
import { Icone } from '../../../shared/icone/icone';
import { GraficoDeColunas } from '../grafico-de-colunas/grafico-de-colunas';
import { MapaDeAtividade } from '../mapa-de-atividade/mapa-de-atividade';
import { janela } from '../../../core/desempenho/janelas';
import { delta, porArea } from '../../../core/desempenho/resumo';
import { comparacao, destaques } from '../../../core/desempenho/destaques';
import { atrasada, textoDoAtraso } from '../../../core/atividades/prazo';
import { Relogio } from '../../../core/tempo/relogio';

@Component({ selector: 'app-painel-do-item', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone, RouterLink, GraficoDeColunas, MapaDeAtividade], templateUrl: './painel-do-item.html', styleUrl: './painel-do-item.scss' })
export class PainelDoItem {
  readonly espaco = input.required<Espaco>();
  readonly pessoal = input.required<boolean>();
  readonly periodo = input.required<Periodo>();
  readonly semana = input.required<number | null>();
  readonly escolherSemana = output<number | null>();
  readonly abrirItem = output<number>();
  readonly graficosEmTabela = signal<ReadonlySet<string>>(new Set());
  readonly desempenho = inject(DesempenhoService);
  private readonly espacos = inject(EspacosService);
  private readonly paineisDeTempo = inject(PaineisDeTempo);
  private readonly paineisDeAtividade = inject(PaineisDeAtividade);
  private readonly paineisDeMeta = inject(PaineisDeMeta);
  private readonly relogio = inject(Relogio);
  readonly resumo = computed(() => this.desempenho.resumo(this.espaco().id, this.periodo()));
  readonly dias = computed(() => this.desempenho.dias(this.espaco().id));
  readonly diasDoPeriodo = computed(() => this.dias().slice(-this.periodo() * 7));
  readonly linhas = computed(() => this.desempenho.tempoPorAtividade(this.espaco().id, this.periodo()));
  readonly registros = computed(() => this.desempenho.registrosRecentes(this.espaco().id, this.periodo()).slice(0, 10));
  readonly janelas = computed(() => janelas(this.desempenho.hoje(), this.periodo()));
  readonly maximoSemanal = computed(() => Math.max(...this.resumo().semanas.map((semana) => semana.horas), 1));
  readonly maximoTempo = computed(() => Math.max(...this.linhas().map((linha) => linha.horas), 1));
  readonly areas = computed(() => porArea(this.resumo().periodo.entregas));
  readonly trabalhos = computed(() => this.espacos.trabalhosAtivos());
  readonly comparacao = computed(() => comparacao(this.trabalhos().map((espaco) => ({ id: espaco.id, horas: this.desempenho.resumo(espaco.id, this.periodo()).periodo.horas })), this.espaco().id));
  readonly maximoArea = computed(() => Math.max(...this.areas().map((area) => area.total), 1));
  readonly colunasSemanais = computed(() => this.resumo().semanas.map((item) => {
    const janelaDaSemana = janela(this.desempenho.hoje(), item.indice);
    return { curto: janelaDaSemana.curto, longo: janelaDaSemana.longo, atual: janelaDaSemana.atual };
  }));
  readonly indicesSemanais = computed(() => this.resumo().semanas.map((item) => item.indice));
  readonly horasSemanais = computed(() => this.resumo().semanas.map((item) => item.horas));
  readonly concluidasSemanais = computed(() => this.resumo().semanas.map((item) => item.concluidas));
  readonly noPrazoSemanais = computed(() => this.resumo().semanas.map((item) => item.noPrazo));
  readonly seriesSemanais = computed(() => this.pessoal()
    ? [{ nome: 'No prazo', cor: 'var(--c)', valores: this.noPrazoSemanais() }, { nome: 'Depois do prazo', cor: 'var(--cinza-g)', valores: this.concluidasSemanais().map((total, indice) => total - (this.noPrazoSemanais()[indice] ?? 0)) }]
    : [{ nome: 'Horas', cor: 'var(--c)', valores: this.horasSemanais() }]);
  readonly seriesDeEntregas = computed(() => [{ nome: 'No prazo', cor: 'var(--c)', valores: this.noPrazoSemanais() }, { nome: 'Depois do prazo', cor: 'var(--cinza-g)', valores: this.concluidasSemanais().map((total, indice) => total - (this.noPrazoSemanais()[indice] ?? 0)) }]);
  readonly colunasDosDias = computed(() => {
    const selecionada = this.semana();
    if (selecionada === null) return this.resumo().porDia.map((item) => ({ curto: ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'][[1, 2, 3, 4, 5, 6, 0].indexOf(item.dia)]!, longo: ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'][[1, 2, 3, 4, 5, 6, 0].indexOf(item.dia)]! }));
    return this.dias().filter((dia) => dia.data >= janela(this.desempenho.hoje(), selecionada).inicio && dia.data <= janela(this.desempenho.hoje(), selecionada).fim).map((dia) => ({ curto: dataCurta(dia.data), longo: dataCurta(dia.data) }));
  });
  readonly valoresDosDias = computed(() => {
    const selecionada = this.semana();
    if (selecionada === null) return this.resumo().porDia.map((item) => this.pessoal() ? item.ocorrencias : item.minutos / 60);
    return this.dias().filter((dia) => dia.data >= janela(this.desempenho.hoje(), selecionada).inicio && dia.data <= janela(this.desempenho.hoje(), selecionada).fim).map((dia) => this.pessoal() ? dia.entregas.length : (dia.minutosRegistrados + dia.minutosDeReuniao) / 60);
  });
  readonly serieDosDias = computed(() => [{ nome: 'Horas', cor: 'var(--c)', valores: this.valoresDosDias() }]);
  readonly janelaSelecionada = computed(() => this.semana() === null ? null : this.janelas().find((item) => item.indice === this.semana()) ?? null);
  readonly destaque = computed(() => destaques(this.pessoal(), this.resumo(), this.desempenho.hoje(), this.resumo().periodo.horas, this.metas().filter((meta) => !meta.ok).length));
  readonly abertas = computed(() => (this.desempenho.dados()?.abertas ?? []).filter((atividade) => atividade.espacoId === this.espaco().id && atividade.coluna !== 'FEITO'));
  readonly atrasadas = computed(() => this.abertas().filter((atividade) => atividade.prazo !== null && atividade.prazo < this.desempenho.hoje()));
  readonly fazendo = computed(() => this.abertas().filter((atividade) => atividade.coluna === 'FAZENDO'));
  readonly aberto = computed(() => [...this.abertas()].sort((a, b) => this.ordemDaAberta(a) - this.ordemDaAberta(b) || a.titulo.localeCompare(b.titulo, 'pt-BR')).slice(0, 6));
  readonly vazio = computed(() => !this.pessoal() && this.resumo().periodo.horas === 0 && this.resumo().periodo.concluidas === 0 && (this.resumo().anterior?.horas ?? 0) === 0 && (this.resumo().anterior?.concluidas ?? 0) === 0);
  readonly metas = computed(() => this.pessoal() ? this.desempenho.metasNoRitmo() : []);
  readonly kpis = computed(() => {
    const resumo = this.resumo();
    const anterior = resumo.anterior;
    const noPrazo = resumo.periodo.concluidas ? resumo.periodo.noPrazo / resumo.periodo.concluidas * 100 : null;
    const noPrazoAnterior = anterior?.concluidas ? anterior.noPrazo / anterior.concluidas * 100 : null;
    const deltaDePrazo = noPrazo === null || noPrazoAnterior === null ? null : delta(noPrazo, noPrazoAnterior, 'pp');
    const deltaDePrazoMedio = delta(resumo.periodo.diasParaConcluir ?? 0, anterior?.diasParaConcluir ?? null, 'dias');
    if (this.pessoal()) return [
      { rotulo: 'Atividades concluídas', valor: String(resumo.periodo.concluidas), variacao: delta(resumo.periodo.concluidas, anterior?.concluidas ?? null, 'n'), extra: null },
      { rotulo: 'No prazo', valor: noPrazo === null ? '—' : `${Math.round(noPrazo)}%`, variacao: deltaDePrazo, extra: null },
      { rotulo: 'Tempo para concluir', valor: this.diasParaConcluir(), variacao: deltaDePrazoMedio, extra: 'em média' },
      { rotulo: 'Tempo registrado', valor: textoDasHoras(resumo.periodo.horas), variacao: delta(resumo.periodo.horas, anterior?.horas ?? null, 'h'), extra: null },
      { rotulo: 'Sequência atual', valor: `${resumo.sequencia} ${resumo.sequencia === 1 ? 'dia' : 'dias'}`, variacao: null, extra: 'seguidos fazendo algo' },
      { rotulo: 'Metas no ritmo', valor: `${this.metas().filter((meta) => meta.ok).length} de ${this.metas().filter((meta) => meta.esperado !== null).length}`, variacao: null, extra: 'entre as metas com prazo' },
    ];
    return [
      { rotulo: 'Horas', valor: textoDasHoras(resumo.periodo.horas), variacao: delta(resumo.periodo.horas, anterior?.horas ?? null, 'h'), extra: null },
      { rotulo: 'Média por dia trabalhado', valor: resumo.periodo.diasComHoras ? textoDasHoras(resumo.periodo.horas / resumo.periodo.diasComHoras) : '—', variacao: null, extra: `em ${resumo.periodo.diasComHoras} ${resumo.periodo.diasComHoras === 1 ? 'dia' : 'dias'} com registro` },
      { rotulo: 'Entregas', valor: String(resumo.periodo.concluidas), variacao: delta(resumo.periodo.concluidas, anterior?.concluidas ?? null, 'n'), extra: null },
      { rotulo: 'No prazo', valor: noPrazo === null ? '—' : `${Math.round(noPrazo)}%`, variacao: deltaDePrazo, extra: null },
      { rotulo: 'Tempo para concluir', valor: this.diasParaConcluir(), variacao: deltaDePrazoMedio, extra: 'em média' },
      { rotulo: 'Em aberto', valor: String(this.abertas().length), variacao: null, extra: this.textoDasAbertas() },
    ];
  });
  rotuloDaJanela = rotuloDaJanela;
  textoDasHoras = textoDasHoras;
  textoDosMinutos = textoDosMinutos;
  umaCasa = umaCasa;
  dataCurta = dataCurta;
  dataCompleta = dataCompleta;
  percentual(numero: number, total: number): number { return Math.round(numero / total * 100); }
  percentualDaMeta(numero: number): number { return Math.round(numero * 100); }
  textoDasQuantidade(valor: number): string { return String(Math.round(valor)); }
  rotularDia = (indice: number): boolean => {
    const valores = this.valoresDosDias();
    return valores[indice] === Math.max(...valores) && (valores[indice] ?? 0) > 0;
  };
  diasParaConcluir(): string { const valor = this.resumo().periodo.diasParaConcluir; return valor === null ? '—' : `${umaCasa(valor)} dias`; }
  tituloDosDias(): string { return this.semana() === null ? 'Média por dia da semana' : `Dias de ${rotuloDaJanela(this.desempenho.hoje(), this.semana()!)}`; }
  resumoDaSemana() { return this.resumo().semanas.find((item) => item.indice === this.semana()) ?? null; }
  selecionar(indice: number): void { this.escolherSemana.emit(this.semana() === indice ? null : indice); }
  emTabela(id: string): boolean { return this.graficosEmTabela().has(id); }
  alternarTabela(id: string): void { const proximos = new Set(this.graficosEmTabela()); if (proximos.has(id)) proximos.delete(id); else proximos.add(id); this.graficosEmTabela.set(proximos); }
  registrar(): void { this.paineisDeTempo.abrirRegistro({ espacoId: this.espaco().id }); }
  editar(id: number): void { const registro = this.registros().find((item) => item.id === id); if (registro) this.paineisDeTempo.abrirEdicao(registro); }
  abrirAtividade(id: number): void { this.paineisDeAtividade.abrir(id); }
  abrirMeta(id: number): void { this.paineisDeMeta.abrir(id); }
  nomeDoTrabalho(id: number): string { return this.trabalhos().find((trabalho) => trabalho.id === id)?.nome ?? ''; }
  corDoTrabalho(id: number): string { return this.trabalhos().find((trabalho) => trabalho.id === id)?.cor ?? ''; }
  linhaDaComparacao(id: number) { return this.comparacao().linhas.find((linha) => linha.id === id)!; }
  resumoDoTrabalho(id: number) { return this.desempenho.resumo(id, this.periodo()).periodo; }
  textoDaComparacao(): string { return `Divisão do tempo de trabalho: ${this.comparacao().linhas.map((linha) => `${this.nomeDoTrabalho(linha.id)} ${this.percentual(linha.horas, this.comparacao().linhas.reduce((soma, item) => soma + item.horas, 0) || 1)}%`).join(', ')}`; }
  rotuloDaMeta(item: { readonly progresso: number; readonly esperado: number | null }): string {
    const esperado = item.esperado === null ? '' : `; o esperado para hoje era ${this.percentualDaMeta(item.esperado)}%`;
    return `${this.percentualDaMeta(item.progresso)}% feito${esperado}`;
  }
  atrasada(atividade: Pick<Atividade, 'prazo' | 'prazoHora' | 'coluna'>): boolean {
    return atrasada(atividade, this.relogio.agora());
  }
  textoDoAtraso(atividade: Pick<Atividade, 'prazo'>): string {
    return textoDoAtraso(atividade, this.relogio.agora());
  }
  itensFeitos(atividade: Pick<Atividade, 'itens'>): number {
    return atividade.itens.filter((item) => item.feito).length;
  }
  private ordemDaAberta(atividade: { readonly prazo: string | null; readonly coluna: string }): number {
    if (atividade.prazo !== null && atividade.prazo < this.desempenho.hoje()) return 0;
    return atividade.coluna === 'FAZENDO' ? 1 : 2;
  }
  private textoDasAbertas(): string {
    const atrasadas = this.atrasadas().length;
    const fazendo = this.fazendo().length;
    return `${atrasadas ? `! ${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}, ` : ''}${fazendo} em andamento`;
  }
}
