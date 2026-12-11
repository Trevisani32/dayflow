import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Espaco, PALETA_DE_TRABALHOS, primeiraCorLivre } from '../../../../core/espacos/espaco';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { Alerta } from '../../../../shared/alerta/alerta';
import { Icone } from '../../../../shared/icone/icone';
import { nomeNormalizado } from '../../../../shared/validadores/validadores';
import { mensagemDoCampo } from '../../../../core/http/erros-http';

interface Dados {
  readonly espaco: Espaco | null;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Icone, ReactiveFormsModule],
  templateUrl: './trabalho.html',
})
export class TrabalhoPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as Dados;
  private readonly referencia = inject(MatDialogRef<TrabalhoPainel>);
  private readonly espacos = inject(EspacosService);
  readonly paleta = PALETA_DE_TRABALHOS;
  readonly enviando = signal(false);
  private readonly salvo = signal(false);
  readonly erro = signal<string | null>(null);
  readonly formulario = inject(FormBuilder).nonNullable.group({
    nome: [this.dados.espaco?.nome ?? '', [Validators.required, Validators.maxLength(30)]],
    cor: [
      this.dados.espaco?.cor ??
        primeiraCorLivre(this.espacos.espacos().map((espaco) => espaco.cor)),
      Validators.required,
    ],
  });

  get edicao(): boolean {
    return !!this.dados.espaco;
  }

  salvar(): void {
    if (this.enviando()) return;
    if (this.formulario.invalid || this.repetido()) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    const { nome, cor } = this.formulario.getRawValue();
    const pedido = this.dados.espaco
      ? this.espacos.editarTrabalho(this.dados.espaco.id, nome, cor)
      : this.espacos.criarTrabalho(nome, cor);
    pedido.subscribe({
      next: () => {
        this.salvo.set(true);
        this.referencia.close(true);
      },
      error: (erro: unknown) => {
        this.erro.set(
          mensagemDoCampo(erro, 'nome') ?? 'Não foi possível salvar o trabalho. Tente novamente.',
        );
        this.enviando.set(false);
      },
      complete: () => this.enviando.set(false),
    });
  }

  arquivar(): void {
    if (this.dados.espaco)
      this.espacos.arquivar(this.dados.espaco.id).subscribe({
        next: () => this.referencia.close(true),
        error: () => this.erro.set('Não foi possível arquivar o trabalho. Tente novamente.'),
      });
  }
  fechar(): void {
    this.referencia.close(false);
  }
  repetido(): boolean {
    if (this.enviando() || this.salvo()) return false;
    const nome = nomeNormalizado(this.formulario.controls.nome.value);
    return (
      !!nome &&
      this.espacos
        .espacos()
        .some(
          (espaco) => espaco.id !== this.dados.espaco?.id && nomeNormalizado(espaco.nome) === nome,
        )
    );
  }
}
