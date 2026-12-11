import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { AuthService } from '../../../../core/auth/auth.service';
import { SessaoResponse } from '../../../../core/auth/sessao';
import { mensagemDoErro } from '../../../../core/http/erros-http';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Alerta } from '../../../../shared/alerta/alerta';
import { Icone } from '../../../../shared/icone/icone';
import { senhasIguais } from '../../../../shared/validadores/validadores';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Icone, ReactiveFormsModule],
  templateUrl: './trocar-senha.html',
})
export class TrocarSenhaPainel {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly referencia = inject(MatDialogRef<TrocarSenhaPainel>);
  private readonly aviso = inject(AvisoRapido);
  readonly formulario = inject(FormBuilder).nonNullable.group(
    {
      senhaAtual: ['', Validators.required],
      novaSenha: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(72)]],
      confirmacao: ['', Validators.required],
    },
    { validators: senhasIguais },
  );
  readonly enviando = signal(false);
  readonly erro = signal<string | null>(null);

  salvar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    const { senhaAtual, novaSenha } = this.formulario.getRawValue();
    this.http.put<SessaoResponse>('/api/usuarios/me/senha', { senhaAtual, novaSenha }).subscribe({
      next: (sessao) => {
        this.auth.aplicarSessao(sessao);
        this.referencia.close(true);
        this.aviso.mostrar('Senha trocada. As outras sessões foram encerradas.');
      },
      error: (erro: unknown) => {
        this.erro.set(
          erro instanceof HttpErrorResponse && erro.status === 429
            ? 'Muitas tentativas. Tente de novo em alguns minutos.'
            : mensagemDoErro(erro, 'Não foi possível trocar a senha. Tente novamente.'),
        );
        this.enviando.set(false);
      },
      complete: () => this.enviando.set(false),
    });
  }

  fechar(): void {
    this.referencia.close(false);
  }
}
