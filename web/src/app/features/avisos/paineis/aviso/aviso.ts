import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { Aviso, CORES_DO_AVISO, CorDoAviso, DadosDoAviso } from '../../../../core/avisos/aviso';
import { AvisosService } from '../../../../core/avisos/avisos.service';
import { vigente } from '../../../../core/avisos/datas-do-aviso';
import { dataCivil } from '../../../../core/atividades/prazo';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import { Relogio } from '../../../../core/tempo/relogio';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';

interface DadosDoPainel { readonly id?: number }
type CampoDoAviso = 'texto' | 'espacoId' | 'validade' | 'cor';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Icone, ReactiveFormsModule],
  templateUrl: './aviso.html',
  styleUrl: './aviso.scss',
})
export class AvisoPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as DadosDoPainel;
  private readonly referencia = inject(MatDialogRef<AvisoPainel>);
  private readonly avisos = inject(AvisosService);
  private readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  private readonly relogio = inject(Relogio);
  private readonly router = inject(Router);
  private readonly avisoRapido = inject(AvisoRapido);
  readonly aviso = signal<Aviso | null>(null);
  readonly vencido = signal(false);
  readonly erroCarregamento = signal(false);
  readonly erro = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly confirmando = signal(false);
  readonly errosDeCampo = signal<Partial<Record<CampoDoAviso, string>>>({});
  readonly cores = CORES_DO_AVISO;
  readonly formulario = inject(FormBuilder).group({
    texto: ['', [Validators.required, Validators.maxLength(160)]],
    espacoId: [this.selecao.espacoPadraoParaNovo(), Validators.required],
    validade: [''],
    cor: ['AMARELO' as CorDoAviso],
    fixado: [false],
  });

  constructor() {
    if (this.dados.id) void this.carregar(this.dados.id);
  }

  get editando(): boolean { return !!this.dados.id; }

  fechar(): void { this.referencia.close(); }

  erroDoCampo(campo: CampoDoAviso): string | null {
    return this.errosDeCampo()[campo] ?? null;
  }

  erroDoTexto(): string | null {
    const texto = this.formulario.controls.texto.value?.trim() ?? '';
    if (this.formulario.controls.texto.touched && !texto) return 'Escreva o recado.';
    return this.erroDoCampo('texto');
  }

  async salvar(): Promise<void> {
    if (this.enviando()) return;
    const dados = this.dadosParaEnviar();
    if (!dados.texto.trim() || this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      if (!dados.texto.trim()) this.errosDeCampo.set({ texto: 'Escreva o recado.' });
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    this.errosDeCampo.set({});
    try {
      if (this.dados.id) {
        await this.avisos.editar(this.dados.id, dados);
        this.referencia.close();
        this.avisoRapido.mostrar('Aviso salvo.');
      } else {
        await this.avisos.criar(dados);
        this.referencia.close();
        await this.router.navigate(['/avisos']);
        this.avisoRapido.mostrar('Aviso publicado.');
      }
    } catch (erro) {
      this.registrarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  async excluir(): Promise<void> {
    if (!this.dados.id || !this.aviso()) return;
    if (!this.confirmando()) { this.confirmando.set(true); return; }
    try {
      await this.avisos.excluir(this.dados.id);
      this.referencia.close();
      this.avisoRapido.mostrar('Aviso excluído.');
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    }
  }

  cancelarExclusao(): void { this.confirmando.set(false); }

  private async carregar(id: number): Promise<void> {
    try {
      const aviso = await this.avisos.obter(id);
      this.aviso.set(aviso);
      this.vencido.set(!vigente(aviso, dataCivil(this.relogio.agora())));
      this.formulario.reset({
        texto: aviso.texto,
        espacoId: aviso.espacoId,
        validade: aviso.validade ?? '',
        cor: aviso.cor,
        fixado: aviso.fixado,
      });
    } catch (erro) {
      if ((erro as { readonly status?: number }).status === 404) this.erroCarregamento.set(true);
      else this.erro.set('Não foi possível carregar o aviso.');
    }
  }

  private dadosParaEnviar(): DadosDoAviso {
    const valores = this.formulario.getRawValue();
    return {
      espacoId: valores.espacoId ?? 0,
      texto: valores.texto ?? '',
      cor: (valores.cor ?? 'AMARELO') as CorDoAviso,
      fixado: valores.fixado ?? false,
      validade: valores.validade || null,
    };
  }

  private registrarErro(erro: unknown): void {
    const erros = Object.fromEntries(
      (['texto', 'espacoId', 'validade', 'cor'] as const).flatMap((campo) => {
        const mensagem = mensagemDoCampo(erro, campo);
        return mensagem ? [[campo, mensagem]] : [];
      }),
    ) as Partial<Record<CampoDoAviso, string>>;
    this.errosDeCampo.set(erros);
    this.erro.set(Object.keys(erros).length ? null : mensagemDoErro(erro));
  }
}
