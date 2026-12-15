import { ChangeDetectionStrategy, Component, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { dataCivil } from '../../../../core/atividades/prazo';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import type { DadosDaMeta, Meta, NovaMeta, RegistroDaMeta, SituacaoDaMeta } from '../../../../core/metas/meta';
import { SITUACOES } from '../../../../core/metas/meta';
import { MetasService } from '../../../../core/metas/metas.service';
import { etapasFeitas, percentual, progressoDaMeta } from '../../../../core/metas/progresso';
import { dataCompleta, dataCurta, lerNumero, textoDaQuantia, textoDoNumero } from '../../../../core/metas/quantias';
import { Relogio } from '../../../../core/tempo/relogio';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Checklist, ItemDeChecklist } from '../../../../shared/checklist/checklist';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { GraficoDeEvolucao } from './evolucao/evolucao';

interface DadosDoPainel { readonly id?: number }
type CampoDaMeta = 'titulo' | 'espacoId' | 'prazo' | 'sonhoId' | 'etapas' | 'alvo' | 'valor' | 'data';
type Modo = 'nova' | 'ver' | 'editar';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Checklist, GraficoDeEvolucao, Icone, ReactiveFormsModule],
  templateUrl: './meta.html',
  styleUrl: './meta.scss',
})
export class MetaPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as DadosDoPainel;
  private readonly referencia = inject(MatDialogRef<MetaPainel>);
  readonly metas = inject(MetasService);
  readonly espacos = inject(EspacosService);
  private readonly selecao = inject(SelecaoDeEspaco);
  private readonly router = inject(Router);
  private readonly avisoRapido = inject(AvisoRapido);
  private readonly relogio = inject(Relogio);
  private readonly injetor = inject(Injector);
  readonly avulsa = signal<Meta | null>(null);
  private versaoDaAvulsa = 0;
  readonly erroCarregamento = signal(false);
  readonly erro = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly excluindo = signal(false);
  readonly confirmando = signal(false);
  readonly todos = signal(false);
  readonly registros = signal<readonly RegistroDaMeta[]>([]);
  readonly modo = signal<Modo>(this.dados.id ? 'ver' : 'nova');
  readonly situacoes = SITUACOES;
  readonly errosDeCampo = signal<Partial<Record<CampoDaMeta, string>>>({});
  readonly meta = computed(() => this.dados.id ? this.metas.porId(this.dados.id) ?? this.avulsa() : null);
  readonly sonhoDaMeta = computed(() => this.meta()?.sonhoId ? this.metas.sonhoPorId(this.meta()!.sonhoId!) : null);
  readonly medida = signal<'ETAPAS' | 'NUMERO'>('ETAPAS');
  readonly formulario = inject(FormBuilder).group({
    titulo: ['', [Validators.required, Validators.maxLength(80)]],
    espacoId: [this.selecao.espacoPadraoParaNovo(), Validators.required],
    prazo: [''], sonhoId: [null as number | null], medida: ['ETAPAS' as 'ETAPAS' | 'NUMERO'], etapas: [''], unidade: [''], alvo: [''], valorInicial: [''],
    valor: [''], data: [dataCivil(this.relogio.agora())],
  });

  constructor() { if (this.dados.id) void this.carregar(this.dados.id); }
  get editando(): boolean { return this.modo() === 'editar'; }
  get nova(): boolean { return this.modo() === 'nova'; }
  hoje(): string { return dataCivil(this.relogio.agora()); }
  fechar(): void { this.referencia.close(); }
  cor(): string { const id = this.meta()?.espacoId ?? this.formulario.controls.espacoId.value; return this.espacos.espacos().find((espaco) => espaco.id === id)?.cor ?? 'var(--acc)'; }
  nomeDoEspaco(id: number): string { return this.espacos.espacos().find((espaco) => espaco.id === id)?.nome ?? ''; }
  sonhosDoEspaco(): readonly import('../../../../core/metas/meta').Sonho[] { const id = this.formulario.controls.espacoId.value; return this.metas.sonhos().filter((sonho) => sonho.espacoId === id); }
  aoTrocarEspaco(): void { const sonho = this.formulario.controls.sonhoId.value; if (sonho && !this.sonhosDoEspaco().some((item) => item.id === sonho)) this.formulario.controls.sonhoId.setValue(null); }
  aoTrocarMedida(): void { this.medida.set(this.formulario.controls.medida.value ?? 'ETAPAS'); }
  nomeDaSituacao(situacao: SituacaoDaMeta): string { return this.situacoes.find((item) => item.chave === situacao)?.nome ?? ''; }
  erroDoCampo(campo: CampoDaMeta): string | null { return this.errosDeCampo()[campo] ?? null; }
  progressoDaMeta = progressoDaMeta; percentual = percentual; etapasFeitas = etapasFeitas; textoDaQuantia = textoDaQuantia; dataCurta = dataCurta; dataCompleta = dataCompleta; textoDoNumero = textoDoNumero;

  editar(): void { const meta = this.meta(); if (!meta) return; this.erro.set(null); this.medida.set(meta.medida); this.modo.set('editar'); this.formulario.reset({ titulo: meta.titulo, espacoId: meta.espacoId, prazo: meta.prazo ?? '', sonhoId: meta.sonhoId, medida: meta.medida, etapas: '', unidade: meta.unidade ?? '', alvo: meta.alvo === null ? '' : textoDoNumero(meta.alvo), valorInicial: '', valor: '', data: this.hoje() }); }
  voltar(): void { this.modo.set('ver'); this.focarTitulo(); }
  async salvar(): Promise<void> {
    if (this.enviando()) return;
    const valores = this.formulario.getRawValue(); const titulo = valores.titulo?.trim() ?? ''; const medida = valores.medida ?? 'ETAPAS';
    const campos: Partial<Record<CampoDaMeta, string>> = {};
    if (!titulo) campos.titulo = 'Escreva a meta.';
    const etapas = (valores.etapas ?? '').split('\n').map((texto) => texto.trim()).filter(Boolean);
    const alvo = lerNumero(valores.alvo ?? ''); const inicial = (valores.valorInicial ?? '').trim() ? lerNumero(valores.valorInicial ?? '') : undefined;
    if (this.nova && medida === 'ETAPAS' && !etapas.length) campos.etapas = 'Escreva pelo menos uma etapa.';
    if (medida === 'NUMERO' && (alvo === null || alvo <= 0)) campos.alvo = 'Informe o alvo, por exemplo 12';
    if (this.nova && medida === 'NUMERO' && inicial === null) campos.valor = 'Informe um número, por exemplo 3';
    if (Object.keys(campos).length) { this.errosDeCampo.set(campos); return; }
    const dados: DadosDaMeta = { espacoId: valores.espacoId ?? 0, titulo, prazo: valores.prazo || null, sonhoId: valores.sonhoId ?? null, ...(medida === 'NUMERO' ? { unidade: valores.unidade ?? '', alvo: alvo ?? undefined } : {}) };
    this.enviando.set(true); this.erro.set(null); this.errosDeCampo.set({});
    try {
      if (this.dados.id) { const versao = this.proximaVersaoDaAvulsa(); const meta = await this.metas.editar(this.dados.id, dados); this.atualizarAvulsa(meta, versao); this.modo.set('ver'); this.avisoRapido.mostrar('Meta salva.'); this.focarTitulo(); }
      else { const nova: NovaMeta = { ...dados, medida, ...(medida === 'ETAPAS' ? { etapas } : { valorInicial: inicial ?? undefined }) }; await this.metas.criar(nova); this.referencia.close(); await this.router.navigate(['/metas']); this.avisoRapido.mostrar('Meta criada.'); }
    } catch (erro) { this.registrarErro(erro); } finally { this.enviando.set(false); }
  }
  async mudarSituacao(situacao: SituacaoDaMeta): Promise<void> { const meta = this.meta(); if (!meta || meta.situacao === situacao) return; const versao = this.proximaVersaoDaAvulsa(); const resposta = await this.metas.mudarSituacao(meta.id, situacao); this.atualizarAvulsa(resposta, versao); if (resposta) this.avisoRapido.mostrar(`Meta marcada como ${this.nomeDaSituacao(situacao).toLocaleLowerCase('pt-BR')}.`); }
  async marcar(item: ItemDeChecklist, feito: boolean): Promise<void> { const meta = this.meta(); if (!meta) return; const versao = this.proximaVersaoDaAvulsa(); const resposta = await this.metas.marcarEtapa(meta.id, item.id, feito); this.atualizarAvulsa(resposta, versao); }
  async adicionar(texto: string): Promise<void> { const meta = this.meta(); if (!meta) return; const versao = this.proximaVersaoDaAvulsa(); const resposta = await this.metas.adicionarEtapa(meta.id, texto); this.atualizarAvulsa(resposta, versao); }
  async remover(item: ItemDeChecklist): Promise<void> { const meta = this.meta(); if (!meta) return; if (meta.etapas.length === 1) { this.erro.set('A meta precisa de pelo menos uma etapa.'); return; } const versao = this.proximaVersaoDaAvulsa(); const resposta = await this.metas.removerEtapa(meta.id, item.id); this.atualizarAvulsa(resposta, versao); }
  async registrar(): Promise<void> { if (this.enviando()) return; const meta = this.meta(); if (!meta) return; const valorInformado = this.formulario.controls.valor.value ?? ''; const dataInformada = this.formulario.controls.data.value ?? ''; const valor = lerNumero(valorInformado); const data = dataInformada; const campos: Partial<Record<CampoDaMeta, string>> = {}; if (valor === null || valor < 0) campos.valor = meta.unidade === 'R$' ? 'Informe um número, por exemplo 7.900,00' : 'Informe um número, por exemplo 3'; if (!data) campos.data = 'Escolha a data.'; else if (data > this.hoje()) campos.data = 'Escolha hoje ou uma data passada.'; if (Object.keys(campos).length) { this.errosDeCampo.set(campos); return; } this.enviando.set(true); this.errosDeCampo.set({}); const versao = this.proximaVersaoDaAvulsa(); try { const resposta = await this.metas.registrar(meta.id, data, valor!); if (!resposta) return; this.atualizarAvulsa(resposta.meta, versao); this.registros.set(resposta.registros); if (this.formulario.controls.valor.value === valorInformado && this.formulario.controls.data.value === dataInformada) { this.formulario.controls.valor.setValue(''); this.formulario.controls.data.setValue(this.hoje()); } this.avisoRapido.mostrar('Progresso registrado.'); } catch (erro) { this.registrarErro(erro); } finally { this.enviando.set(false); } }
  async removerRegistro(registro: RegistroDaMeta): Promise<void> { const meta = this.meta(); if (!meta) return; const versao = this.proximaVersaoDaAvulsa(); const resposta = await this.metas.removerRegistro(meta.id, registro.id); if (resposta) { this.atualizarAvulsa(resposta.meta, versao); this.registros.set(resposta.registros); } }
  async excluir(): Promise<void> { const meta = this.meta(); if (!meta || this.excluindo()) return; if (!this.confirmando()) { this.confirmando.set(true); return; } this.excluindo.set(true); try { await this.metas.excluir(meta.id); this.referencia.close(); this.avisoRapido.mostrar('Meta excluída.'); } catch (erro) { this.erro.set(mensagemDoErro(erro)); this.confirmando.set(false); } finally { this.excluindo.set(false); } }
  registrosVisiveis(): readonly RegistroDaMeta[] { const registros = [...this.registros()].sort((a, b) => b.data.localeCompare(a.data)); return this.todos() ? registros : registros.slice(0, 4); }
  legendaNumerica(meta: Meta): string { return `de ${textoDaQuantia(meta.unidade, meta.alvo ?? 0)}, ${percentual(progressoDaMeta(meta))}% do caminho${meta.prazo ? `, até ${dataCurta(meta.prazo)}` : ''}`; }
  legendaDeEtapas(meta: Meta): string { return `etapas concluídas${meta.prazo ? `, até ${dataCurta(meta.prazo)}` : ''}`; }
  private async carregar(id: number): Promise<void> { const versao = this.proximaVersaoDaAvulsa(); try { const meta = await this.metas.obter(id); this.atualizarAvulsa(meta, versao); if (meta.medida === 'NUMERO') this.registros.set(await this.metas.registros(id)); } catch (erro) { if ((erro as { readonly status?: number }).status === 404) this.erroCarregamento.set(true); else this.erro.set('Não foi possível carregar a meta.'); } }
  private focarTitulo(): void { afterNextRender(() => document.querySelector<HTMLElement>('#titulo-painel')?.focus(), { injector: this.injetor }); }
  private registrarErro(erro: unknown): void { const campos = Object.fromEntries((['titulo', 'espacoId', 'prazo', 'sonhoId', 'etapas', 'alvo', 'valor', 'data'] as const).flatMap((campo) => { const mensagem = mensagemDoCampo(erro, campo); return mensagem ? [[campo, mensagem]] : []; })) as Partial<Record<CampoDaMeta, string>>; this.errosDeCampo.set(campos); this.erro.set(Object.keys(campos).length ? null : mensagemDoErro(erro)); }
  private proximaVersaoDaAvulsa(): number { this.versaoDaAvulsa += 1; return this.versaoDaAvulsa; }
  private atualizarAvulsa(meta: Meta | null, versao: number): void { if (meta && versao === this.versaoDaAvulsa && !this.metas.porId(meta.id)) this.avulsa.set(meta); }
}
