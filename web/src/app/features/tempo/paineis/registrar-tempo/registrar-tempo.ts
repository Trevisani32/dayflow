import { HttpClient, HttpParams } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import type { Atividade } from '../../../../core/atividades/atividade';
import { dataCivil } from '../../../../core/atividades/prazo';
import { CronometroService } from '../../../../core/tempo/cronometro.service';
import { textoDosMinutos } from '../../../../core/tempo/formatos';
import type { CronometroLongo, DadosDoRegistro, RegistroDeTempo } from '../../../../core/tempo/tempo';
import { TempoService } from '../../../../core/tempo/tempo.service';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { Relogio } from '../../../../core/tempo/relogio';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { dataCompleta, dataPorExtenso } from '../../../../core/metas/quantias';

type Modo = 'novo' | 'editar' | 'corrigir';
interface Dados { readonly modo: Modo; readonly espacoId?: number; readonly atividadeId?: number; readonly atividadeTitulo?: string; readonly registro?: RegistroDeTempo; readonly correcao?: CronometroLongo }
type Campo = 'duracao' | 'dia' | 'espacoId' | 'atividadeId';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Alerta, Icone],
  templateUrl: './registrar-tempo.html',
  styleUrl: './registrar-tempo.scss',
})
export class RegistrarTempoPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as Dados;
  private readonly referencia = inject(MatDialogRef<RegistrarTempoPainel>);
  private readonly http = inject(HttpClient);
  private readonly relogio = inject(Relogio);
  private readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  private readonly tempo = inject(TempoService);
  private readonly cronometro = inject(CronometroService);
  private readonly aviso = inject(AvisoRapido);
  readonly enviando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly erros = signal<Partial<Record<Campo, string>>>({});
  readonly confirmando = signal<'excluir' | 'descartar' | null>(null);
  readonly atividades = signal<readonly Atividade[]>([]);
  readonly falhaDasAtividades = signal(false);
  readonly modo = this.dados.modo;
  readonly registro = this.dados.registro ?? null;
  readonly correcao = this.dados.correcao ?? null;
  readonly hoje = computed(() => dataCivil(this.relogio.agora()));
  readonly formulario = inject(FormBuilder).group({ horas: [''], minutos: [''], dia: [''], espacoId: [null as number | null], atividadeId: [null as number | null] });
  readonly atividadesPorEspaco = computed(() => this.espacos.ativos().map((espaco) => ({ espaco, atividades: this.atividades().filter((atividade) => atividade.espacoId === espaco.id && (atividade.coluna !== 'FEITO' || atividade.id === this.formulario.controls.atividadeId.value)) })));

  constructor() {
    const registro = this.registro;
    const correcao = this.correcao;
    const minutos = registro?.minutos ?? Math.min(correcao?.minutos ?? 0, 1440);
    this.formulario.reset({
      horas: minutos ? String(Math.floor(minutos / 60)) : '', minutos: minutos ? String(minutos % 60) : '',
      dia: registro?.dia ?? (correcao ? dataCivil(new Date(correcao.iniciadoEm)) : this.hoje()),
      espacoId: registro?.espacoId ?? correcao?.espacoId ?? this.dados.espacoId ?? this.selecao.espacoPadraoParaNovo(),
      atividadeId: registro?.atividadeId ?? correcao?.atividadeId ?? this.dados.atividadeId ?? null,
    });
    if (registro?.origem === 'CRONOMETRO') this.formulario.controls.dia.disable();
    this.formulario.controls.atividadeId.valueChanges.subscribe((id) => this.aoTrocarAtividade(id));
    void this.carregarAtividades();
  }

  titulo(): string { return this.modo === 'editar' ? 'Editar registro' : 'Registrar tempo'; }
  erroDo(campo: Campo): string | null { return this.erros()[campo] ?? null; }
  nomeDoEspaco(id: number | null): string { return this.espacos.espacos().find((espaco) => espaco.id === id)?.nome ?? 'este espaço'; }
  textoDoHorario(): string {
    const registro = this.registro;
    if (!registro?.inicio || !registro.fim) return '';
    const inicio = new Date(registro.inicio); const fim = new Date(registro.fim);
    const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' });
    const inicioDia = dataCivil(inicio); const fimDia = dataCivil(fim);
    return inicioDia === fimDia ? `Registrado pelo cronômetro das ${hora.format(inicio)} às ${hora.format(fim)}.` : `Registrado pelo cronômetro de ${dataCompleta(inicioDia)} às ${hora.format(inicio)} a ${dataCompleta(fimDia)} às ${hora.format(fim)}.`;
  }
  fechar(): void { this.referencia.close(); }

  async salvar(): Promise<void> {
    if (this.enviando()) return;
    const dados = this.dadosParaEnviar();
    if (!dados) return;
    this.enviando.set(true); this.erro.set(null); this.erros.set({});
    try {
      if (this.modo === 'corrigir') await this.cronometro.pararCorrigido({ ...dados, iniciadoEm: this.correcao!.iniciadoEm });
      else if (this.registro) await this.tempo.editar(this.registro.id, dados);
      else await this.tempo.registrar(dados);
      this.referencia.close();
      this.aviso.mostrar(this.modo === 'editar' ? 'Registro atualizado.' : `Tempo registrado: ${textoDosMinutos(dados.minutos!)} em ${this.nomeDoEspaco(dados.espacoId)}.`);
    } catch (erro) {
      if (this.modo === 'corrigir' && (erro as { error?: { codigo?: string } }).error?.codigo === 'SEM_CRONOMETRO') { this.referencia.close(); this.aviso.mostrar('O cronômetro já foi parado.'); await this.cronometro.carregar(); }
      else this.registrarErro(erro);
    } finally { this.enviando.set(false); }
  }

  async iniciar(): Promise<void> {
    if (this.enviando()) return;
    this.referencia.close();
    await this.cronometro.iniciar(this.formulario.controls.espacoId.value, this.formulario.controls.atividadeId.value);
  }
  pedirExcluir(): void { this.confirmando.set('excluir'); }
  pedirDescartar(): void { this.confirmando.set('descartar'); }
  cancelar(): void { this.confirmando.set(null); }
  async excluir(): Promise<void> {
    if (!this.registro || this.enviando()) return;
    this.enviando.set(true);
    try { await this.tempo.excluir(this.registro.id); this.referencia.close(); this.aviso.mostrar('Registro excluído.'); }
    catch (erro) { this.registrarErro(erro); } finally { this.enviando.set(false); }
  }
  async descartar(): Promise<void> {
    if (!this.correcao || this.enviando()) return;
    this.enviando.set(true);
    try { await this.cronometro.descartar(this.correcao.iniciadoEm); this.referencia.close(); this.aviso.mostrar('Cronômetro descartado.'); }
    catch (erro) { if ((erro as { error?: { codigo?: string } }).error?.codigo === 'SEM_CRONOMETRO') { this.referencia.close(); this.aviso.mostrar('O cronômetro já foi parado.'); await this.cronometro.carregar(); } else this.registrarErro(erro); } finally { this.enviando.set(false); }
  }

  private async carregarAtividades(): Promise<void> {
    const ids = this.espacos.ativos().map((espaco) => espaco.id);
    if (!ids.length) return;
    try { this.atividades.set(await firstValueFrom(this.http.get<readonly Atividade[]>('/api/atividades', { params: ids.reduce((params, id) => params.append('espacos', id), new HttpParams()) }))); }
    catch { this.falhaDasAtividades.set(true); }
  }
  private aoTrocarAtividade(id: number | null): void {
    const atividade = this.atividades().find((item) => item.id === id);
    if (atividade) this.formulario.controls.espacoId.setValue(atividade.espacoId, { emitEvent: false });
  }
  private dadosParaEnviar(): DadosDoRegistro | null {
    const valores = this.formulario.getRawValue();
    const horas = Number(valores.horas || 0); const minutos = Number(valores.minutos || 0);
    const erros: Partial<Record<Campo, string>> = {};
    if (!Number.isInteger(horas) || !Number.isInteger(minutos) || horas < 0 || horas > 24 || minutos < 0 || minutos > 59) erros.duracao = 'Use horas de 0 a 24 e minutos de 0 a 59.';
    const total = horas * 60 + minutos;
    if (!erros.duracao && total === 0) erros.duracao = 'Informe as horas ou os minutos.';
    if (!erros.duracao && total > 1440) erros.duracao = 'No máximo 24 horas por registro.';
    if (this.modo !== 'corrigir' && this.registro?.origem !== 'CRONOMETRO' && !valores.dia) erros.dia = 'Escolha o dia.';
    if (valores.dia && valores.dia > this.hoje()) erros.dia = 'O dia não pode ser no futuro.';
    if (!valores.espacoId && !valores.atividadeId) erros.espacoId = 'Escolha um espaço.';
    if (Object.keys(erros).length) { this.erros.set(erros); return null; }
    return { minutos: total, dia: this.modo === 'corrigir' ? null : (this.registro?.origem === 'CRONOMETRO' ? null : valores.dia || null), espacoId: valores.espacoId, atividadeId: valores.atividadeId };
  }
  private registrarErro(erro: unknown): void {
    const corpo = (erro as { error?: { campo?: string } }).error;
    const mapa: Record<string, Campo> = { minutos: 'duracao', dia: 'dia', espacoId: 'espacoId', atividadeId: 'atividadeId' };
    const campoDaApi = corpo?.campo;
    const campo = campoDaApi ? mapa[campoDaApi] : undefined;
    if (campo) { this.erros.set({ [campo]: mensagemDoErro(erro) }); this.erro.set(null); return; }
    const erros = Object.fromEntries((Object.keys(mapa) as (keyof typeof mapa)[]).flatMap((nome) => { const mensagem = mensagemDoCampo(erro, nome); return mensagem ? [[mapa[nome], mensagem]] : []; })) as Partial<Record<Campo, string>>;
    this.erros.set(erros); this.erro.set(Object.keys(erros).length ? null : mensagemDoErro(erro));
  }
  dataPorExtenso = dataPorExtenso;
}
