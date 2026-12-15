import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import type { DadosDoSonho, Sonho } from '../../../../core/metas/meta';
import { MetasService } from '../../../../core/metas/metas.service';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';

interface DadosDoPainel { readonly id?: number }
type CampoDoSonho = 'nome' | 'descricao' | 'espacoId' | 'ilustracao';

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, imports: [Alerta, Icone, ReactiveFormsModule], templateUrl: './sonho.html', styleUrl: './sonho.scss' })
export class SonhoPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as DadosDoPainel;
  private readonly referencia = inject(MatDialogRef<SonhoPainel>);
  readonly metas = inject(MetasService);
  readonly espacos = inject(EspacosService);
  private readonly selecao = inject(SelecaoDeEspaco);
  private readonly avisoRapido = inject(AvisoRapido);
  readonly avulsa = signal<Sonho | null>(null);
  readonly erroCarregamento = signal(false);
  readonly erro = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly excluindo = signal(false);
  readonly confirmando = signal(false);
  readonly errosDeCampo = signal<Partial<Record<CampoDoSonho, string>>>({});
  readonly sonho = computed(() => this.dados.id ? this.metas.sonhoPorId(this.dados.id) ?? this.avulsa() : null);
  readonly quantidadeDeMetas = computed(() => this.sonho() ? this.metas.metas().filter((meta) => meta.sonhoId === this.sonho()!.id).length : 0);
  readonly formulario = inject(FormBuilder).group({ nome: ['', [Validators.required, Validators.maxLength(60)]], descricao: ['', Validators.maxLength(160)], espacoId: [this.selecao.espacoPadraoParaNovo(), Validators.required], ilustracao: ['MONTANHA' as 'MONTANHA' | 'CASA'] });
  private formularioFoiTocado = false;
  private preenchendoFormulario = false;
  private readonly espacoEscolhido = toSignal(this.formulario.controls.espacoId.valueChanges, { initialValue: this.formulario.controls.espacoId.value });
  readonly mudouEspaco = computed(() => !!this.sonho() && this.espacoEscolhido() !== this.sonho()!.espacoId);

  constructor() { this.formulario.valueChanges.subscribe(() => { if (!this.preenchendoFormulario) this.formularioFoiTocado = true; }); if (this.dados.id) { const sonho = this.sonho(); if (sonho) this.preencherFormulario(sonho); void this.carregar(this.dados.id); } }
  get editando(): boolean { return !!this.dados.id; }
  fechar(): void { this.referencia.close(); }
  erroDoCampo(campo: CampoDoSonho): string | null { return this.errosDeCampo()[campo] ?? null; }
  async salvar(): Promise<void> {
    if (this.enviando() || (this.dados.id && !this.sonho())) return;
    const valores = this.formulario.getRawValue(); const nome = valores.nome?.trim() ?? '';
    if (!nome) { this.errosDeCampo.set({ nome: 'Dê um nome ao sonho.' }); return; }
    const dados: DadosDoSonho = { espacoId: valores.espacoId ?? 0, nome, descricao: valores.descricao?.trim() || null, ilustracao: valores.ilustracao ?? 'MONTANHA' };
    this.enviando.set(true); this.erro.set(null); this.errosDeCampo.set({});
    try { if (this.dados.id) { await this.metas.editarSonho(this.dados.id, dados); this.referencia.close(); this.avisoRapido.mostrar('Sonho salvo.'); } else { await this.metas.criarSonho(dados); this.referencia.close(); this.avisoRapido.mostrar('Sonho criado. Agora ligue metas a ele.'); } }
    catch (erro) { this.registrarErro(erro); } finally { this.enviando.set(false); }
  }
  async excluir(): Promise<void> { const sonho = this.sonho(); if (!sonho || this.excluindo()) return; if (!this.confirmando()) { this.confirmando.set(true); return; } this.excluindo.set(true); try { await this.metas.excluirSonho(sonho.id); this.referencia.close(); this.avisoRapido.mostrar('Sonho excluído. As metas dele viraram metas soltas.'); } catch (erro) { this.erro.set(mensagemDoErro(erro)); this.confirmando.set(false); } finally { this.excluindo.set(false); } }
  private async carregar(id: number): Promise<void> { try { const sonho = await this.metas.obterSonho(id); this.avulsa.set(sonho); if (!this.formularioFoiTocado) this.preencherFormulario(sonho); } catch (erro) { if ((erro as { readonly status?: number }).status === 404) this.erroCarregamento.set(true); else this.erro.set('Não foi possível carregar o sonho.'); } }
  private preencherFormulario(sonho: Sonho): void { this.preenchendoFormulario = true; this.formulario.reset({ nome: sonho.nome, descricao: sonho.descricao ?? '', espacoId: sonho.espacoId, ilustracao: sonho.ilustracao }); this.preenchendoFormulario = false; }
  private registrarErro(erro: unknown): void { const campos = Object.fromEntries((['nome', 'descricao', 'espacoId', 'ilustracao'] as const).flatMap((campo) => { const mensagem = mensagemDoCampo(erro, campo); return mensagem ? [[campo, mensagem]] : []; })) as Partial<Record<CampoDoSonho, string>>; this.errosDeCampo.set(campos); this.erro.set(Object.keys(campos).length ? null : mensagemDoErro(erro)); }
}
