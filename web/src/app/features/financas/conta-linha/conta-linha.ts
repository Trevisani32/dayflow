import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { EspacosService } from '../../../core/espacos/espacos.service';
import type { Ocorrencia } from '../../../core/financas/financas';
import { textoDoVencimento, vencida } from '../../../core/financas/contas';
import { textoDoFim } from '../../../core/financas/meses';
import { textoDaQuantia } from '../../../core/metas/quantias';
import { AvisoRapido } from '../../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../../shared/icone/icone';
import { mensagemDoErro } from '../../../core/http/erros-http';
import { FinancasService } from '../../../core/financas/financas.service';
import { PaineisDeFinancas } from '../paineis-de-financas';

@Component({
  selector: 'app-conta-linha',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  templateUrl: './conta-linha.html',
  styleUrl: './conta-linha.scss',
})
export class ContaLinha {
  readonly ocorrencia = input.required<Ocorrencia>();
  readonly hoje = input.required<string>();
  readonly mostrarEspaco = input(true);
  readonly financas = inject(FinancasService);
  readonly paineis = inject(PaineisDeFinancas);
  private readonly aviso = inject(AvisoRapido);
  private readonly espacos = inject(EspacosService);
  readonly enviando = signal(false);
  readonly atrasada = computed(() => vencida(this.ocorrencia(), this.hoje()));
  readonly vencimento = computed(() =>
    textoDoVencimento(this.ocorrencia().vencimento, this.hoje()),
  );
  readonly valor = computed(
    () => this.ocorrencia().pagamento?.valor ?? this.ocorrencia().conta.valor,
  );
  private readonly espaco = computed(() =>
    this.espacos.espacos().find((espaco) => espaco.id === this.ocorrencia().conta.espacoId),
  );
  readonly nomeDoEspaco = computed(() => this.espaco()?.nome ?? 'Pessoal');
  readonly corDoEspaco = computed(() => this.espaco()?.cor ?? null);

  async pagar(): Promise<void> {
    const ocorrencia = this.ocorrencia();
    if (ocorrencia.conta.valorVaria) {
      this.paineis.abrirPagamento(ocorrencia.conta.id, ocorrencia.mes);
      return;
    }
    if (this.enviando()) return;
    this.enviando.set(true);
    try {
      await this.financas.pagar(ocorrencia.conta.id, ocorrencia.mes, ocorrencia.conta.valor);
      this.aviso.mostrar(`${ocorrencia.conta.descricao} paga. O lançamento entrou no mês.`);
    } catch (erro) {
      this.aviso.mostrar(mensagemDoErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }

  editar(): void {
    this.paineis.abrirConta(this.ocorrencia().conta.id);
  }
  textoDoFim = textoDoFim;
  textoDaQuantia = textoDaQuantia;
}
