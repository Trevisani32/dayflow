import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, Validators, FormBuilder } from '@angular/forms';
import { Router } from '@angular/router';
import { MatDialogRef } from '@angular/material/dialog';
import { AtividadesService } from '../../../../core/atividades/atividades.service';
import { Prioridade } from '../../../../core/atividades/atividade';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../../../shared/icone/icone';

type CampoDaNovaAtividade = 'titulo' | 'espacoId' | 'prazo' | 'prazoHora';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Icone, ReactiveFormsModule],
  templateUrl: './nova-atividade.html',
})
export class NovaAtividadePainel {
  private readonly referencia = inject(MatDialogRef<NovaAtividadePainel>);
  private readonly atividades = inject(AtividadesService);
  private readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  private readonly router = inject(Router);
  private readonly aviso = inject(AvisoRapido);
  readonly enviando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly erroHora = signal<string | null>(null);
  readonly errosDeCampo = signal<Partial<Record<CampoDaNovaAtividade, string>>>({});
  readonly formulario = inject(FormBuilder).group({
    titulo: ['', [Validators.required, Validators.maxLength(120)]],
    espacoId: [this.selecao.espacoPadraoParaNovo(), Validators.required],
    prazo: [''],
    prazoHora: [''],
    prioridade: ['MEDIA' as Prioridade, Validators.required],
  });

  fechar(): void {
    this.referencia.close();
  }

  erroDoCampo(campo: CampoDaNovaAtividade): string | null {
    return this.errosDeCampo()[campo] ?? null;
  }

  erroDoTitulo(): string | null {
    if (this.formulario.controls.titulo.touched && this.formulario.controls.titulo.invalid) {
      return 'Dê um título à atividade.';
    }
    return this.erroDoCampo('titulo');
  }

  async criar(): Promise<void> {
    if (this.enviando()) return;
    const valores = this.formulario.getRawValue();
    this.erroHora.set(
      valores.prazoHora && !valores.prazo ? 'Escolha a data do prazo antes da hora.' : null,
    );
    if (this.formulario.invalid || this.erroHora()) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    this.errosDeCampo.set({});
    try {
      await this.atividades.criar({
        espacoId: valores.espacoId!,
        titulo: valores.titulo ?? '',
        prazo: valores.prazo || null,
        prazoHora: valores.prazoHora || null,
        prioridade: valores.prioridade ?? 'MEDIA',
      });
      this.referencia.close();
      await this.router.navigateByUrl('/atividades');
      this.aviso.mostrar('Atividade criada no quadro.');
    } catch (erro) {
      const errosDeCampo = Object.fromEntries(
        (['titulo', 'espacoId', 'prazo', 'prazoHora'] as const).flatMap((campo) => {
          const mensagem = mensagemDoCampo(erro, campo);
          return mensagem ? [[campo, mensagem]] : [];
        }),
      ) as Partial<Record<CampoDaNovaAtividade, string>>;
      this.errosDeCampo.set(errosDeCampo);
      this.erroHora.set(errosDeCampo.prazoHora ?? null);
      this.erro.set(
        Object.keys(errosDeCampo).length
          ? null
          : mensagemDoErro(erro, 'Não foi possível criar a atividade. Tente novamente.'),
      );
    } finally {
      this.enviando.set(false);
    }
  }
}
