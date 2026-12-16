import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { ativaComNome, opcoesDeCategoria } from '../../../../core/financas/categorias';
import type { DadosDaConta, NovaConta } from '../../../../core/financas/financas';
import { FinancasService } from '../../../../core/financas/financas.service';
import { lerNumero } from '../../../../core/metas/quantias';
import { valorDoCampo } from '../../../../core/financas/totais';
import { Relogio } from '../../../../core/tempo/relogio';
import { dataCivil } from '../../../../core/atividades/prazo';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';

interface Dados {
  readonly id?: number;
}
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Icone, Alerta],
  templateUrl: './conta.html',
  styleUrl: './conta.scss',
})
export class ContaPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as Dados;
  private readonly referencia = inject(MatDialogRef<ContaPainel>);
  private readonly router = inject(Router);
  private readonly relogio = inject(Relogio);
  readonly financas = inject(FinancasService);
  readonly espacos = inject(EspacosService);
  private readonly aviso = inject(AvisoRapido);
  readonly erro = signal<string | null>(null);
  readonly erros = signal<{
    descricao?: string;
    valor?: string;
    diaVencimento?: string;
    ultimoMes?: string;
    novaCategoria?: string;
    categoriaId?: string;
  }>({});
  readonly enviando = signal(false);
  readonly conta = computed(() =>
    this.dados.id
      ? (this.financas.contas().find((conta) => conta.id === this.dados.id) ??
        this.financas.contasDaJanela().find((conta) => conta.id === this.dados.id) ??
        null)
      : null,
  );
  readonly formulario = inject(FormBuilder).group({
    descricao: [''],
    valor: [''],
    valorVaria: [false],
    categoriaId: [null as number | 'nova' | null],
    diaVencimento: [''],
    ultimoMes: [''],
    inicio: ['ESTE_MES' as 'ESTE_MES' | 'PROXIMO_MES'],
    novaCategoria: [''],
  });
  readonly opcoes = computed(() =>
    opcoesDeCategoria(this.financas.categorias(), 'DESPESA', this.conta()?.categoriaId ?? null),
  );
  constructor() {
    const conta = this.conta();
    const moradia = ativaComNome(this.financas.categorias(), 'DESPESA', 'Moradia');
    if (conta)
      this.formulario.reset({
        descricao: conta.descricao,
        valor: valorDoCampo(conta.valor),
        valorVaria: conta.valorVaria,
        categoriaId: conta.categoriaId,
        diaVencimento: String(conta.diaVencimento),
        ultimoMes: conta.ultimoMes ?? '',
        inicio: 'ESTE_MES',
        novaCategoria: '',
      });
    else this.formulario.controls.categoriaId.setValue(moradia?.id ?? null);
    void this.financas.garantirCategorias().then(() => {
      if (!conta && this.formulario.controls.categoriaId.value === null)
        this.formulario.controls.categoriaId.setValue(
          ativaComNome(this.financas.categorias(), 'DESPESA', 'Moradia')?.id ?? null,
        );
    });
  }
  async salvar(): Promise<void> {
    if (this.enviando()) return;
    this.erro.set(null);
    this.erros.set({});
    const valores = this.formulario.getRawValue();
    const valor = lerNumero(valores.valor ?? '');
    const dia = Number(valores.diaVencimento);
    const campos: {
      descricao?: string;
      valor?: string;
      diaVencimento?: string;
      ultimoMes?: string;
      novaCategoria?: string;
      categoriaId?: string;
    } = {};
    if (!valores.descricao?.trim()) campos.descricao = 'Escreva uma descrição.';
    if (!valor || valor <= 0) campos.valor = 'Informe um valor, por exemplo 120,50';
    if (!Number.isInteger(dia) || dia < 1 || dia > 31)
      campos.diaVencimento = 'Escolha um dia de 1 a 31.';
    let categoriaId = valores.categoriaId;
    if (categoriaId === 'nova') {
      const nome = valores.novaCategoria?.trim() ?? '';
      if (!nome) campos.novaCategoria = 'Dê um nome à categoria';
    }
    if (typeof categoriaId !== 'number' && categoriaId !== 'nova')
      campos.categoriaId = 'Escolha a categoria.';
    if (Object.keys(campos).length) {
      this.erros.set(campos);
      return;
    }
    this.enviando.set(true);
    try {
      if (categoriaId === 'nova') {
        const nome = valores.novaCategoria!.trim();
        categoriaId =
          ativaComNome(this.financas.categorias(), 'DESPESA', nome)?.id ??
          (await this.financas
            .criarCategoria('DESPESA', nome, null)
            .then((categoria) => categoria.id));
      }
      if (typeof categoriaId !== 'number') return;
      const dados: DadosDaConta = {
        descricao: valores.descricao!.trim(),
        valor: valor!,
        valorVaria: !!valores.valorVaria,
        categoriaId,
        diaVencimento: dia,
        ultimoMes: valores.ultimoMes || null,
      };
      if (this.dados.id) {
        await this.financas.editarConta(this.dados.id, dados);
        this.referencia.close();
        this.aviso.mostrar('Conta fixa salva.');
      } else {
        const nova: NovaConta = {
          ...dados,
          espacoId: this.espacos.pessoal()!.id,
          inicio: valores.inicio ?? 'ESTE_MES',
        };
        await this.financas.criarConta(nova);
        this.referencia.close();
        this.financas.garantirPessoal();
        await this.router.navigate(['/financas'], { queryParams: { mes: this.hoje() } });
        this.aviso.mostrar(
          `${dados.descricao} ${nova.inicio === 'ESTE_MES' ? 'entrou nas contas fixas do mês.' : 'entra nas contas a partir do próximo mês.'}`,
        );
      }
    } catch (erro) {
      this.registrarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }
  async excluir(): Promise<void> {
    if (this.enviando()) return;
    if (!this.dados.id || !this.conta()) return;
    const nome = this.conta()!.descricao;
    this.enviando.set(true);
    this.erro.set(null);
    try {
      await this.financas.excluirConta(this.dados.id);
      this.referencia.close();
      this.aviso.mostrar(`${nome} não se repete mais.`);
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
  fechar(): void {
    this.referencia.close();
  }
  erroDo(
    campo: 'descricao' | 'valor' | 'diaVencimento' | 'ultimoMes' | 'novaCategoria' | 'categoriaId',
  ): string | null {
    return this.erros()[campo] ?? null;
  }
  hoje(): string {
    return dataCivil(this.relogio.agora()).slice(0, 7);
  }
  private registrarErro(erro: unknown): void {
    const campos = Object.fromEntries(
      ['descricao', 'valor', 'diaVencimento', 'ultimoMes', 'novaCategoria', 'categoriaId'].flatMap(
        (campo) => {
          const mensagem = mensagemDoCampo(erro, campo);
          return mensagem ? [[campo, mensagem]] : [];
        },
      ),
    ) as {
      descricao?: string;
      valor?: string;
      diaVencimento?: string;
      ultimoMes?: string;
      novaCategoria?: string;
      categoriaId?: string;
    };
    this.erros.set(campos);
    this.erro.set(Object.keys(campos).length ? null : mensagemDoErro(erro));
  }
}
