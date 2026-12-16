import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { FinancasService } from '../../../../core/financas/financas.service';
import { mensagemDoErro } from '../../../../core/http/erros-http';
import { valorDoCampo, lerNumero } from '../../../../core/financas/totais';
import { textoDaQuantia } from '../../../../core/metas/quantias';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Alerta } from '../../../../shared/alerta/alerta';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
interface Dados {
  readonly contaId: number;
  readonly mes: string;
}
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Icone, Alerta],
  templateUrl: './pagar.html',
})
export class PagarPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as Dados;
  private readonly referencia = inject(MatDialogRef<PagarPainel>);
  readonly financas = inject(FinancasService);
  private readonly aviso = inject(AvisoRapido);
  readonly erro = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly conta = computed(
    () =>
      this.financas.contas().find((conta) => conta.id === this.dados.contaId) ??
      this.financas.contasDaJanela().find((conta) => conta.id === this.dados.contaId) ??
      null,
  );
  readonly formulario = inject(FormBuilder).group({ valor: [''] });
  constructor() {
    if (this.conta()) this.formulario.controls.valor.setValue(valorDoCampo(this.conta()!.valor));
  }
  async salvar(): Promise<void> {
    if (this.enviando()) return;
    const valor = lerNumero(this.formulario.controls.valor.value ?? '');
    if (!valor || valor <= 0) {
      this.erro.set('Informe um valor, por exemplo 98,40');
      return;
    }
    this.enviando.set(true);
    try {
      await this.financas.pagar(this.dados.contaId, this.dados.mes, valor);
      const nome = this.conta()?.descricao ?? 'Conta';
      this.referencia.close();
      this.aviso.mostrar(`${nome} paga. O lançamento entrou no mês.`);
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
  fechar(): void {
    this.referencia.close();
  }
  textoDaQuantia = textoDaQuantia;
}
