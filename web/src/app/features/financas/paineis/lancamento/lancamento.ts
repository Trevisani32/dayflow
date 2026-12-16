import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { dataCivil } from '../../../../core/atividades/prazo';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { ativaComNome, opcoesDeCategoria } from '../../../../core/financas/categorias';
import type {
  DadosDoLancamento,
  Lancamento,
  TipoFinanceiro,
} from '../../../../core/financas/financas';
import { FinancasService } from '../../../../core/financas/financas.service';
import { valorDoCampo } from '../../../../core/financas/totais';
import { lerNumero } from '../../../../core/metas/quantias';
import { Relogio } from '../../../../core/tempo/relogio';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import { mesDe } from '../../../../core/calendario/datas-do-calendario';
import { nomeDoMes, vencimentoNoMes } from '../../../../core/financas/meses';

interface Dados {
  readonly id?: number;
  readonly mes?: string;
}
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Icone, Alerta],
  templateUrl: './lancamento.html',
  styleUrl: './lancamento.scss',
})
export class LancamentoPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as Dados;
  private readonly referencia = inject(MatDialogRef<LancamentoPainel>);
  private readonly router = inject(Router);
  private readonly relogio = inject(Relogio);
  readonly financas = inject(FinancasService);
  readonly espacos = inject(EspacosService);
  private readonly aviso = inject(AvisoRapido);
  readonly erro = signal<string | null>(null);
  readonly erros = signal<{
    descricao?: string;
    valor?: string;
    novaCategoria?: string;
    categoriaId?: string;
    data?: string;
  }>({});
  readonly enviando = signal(false);
  readonly tipoSelecionado = signal<TipoFinanceiro>('DESPESA');
  private readonly lancamentoCarregado = signal<Lancamento | null>(null);
  private readonly campoDaNovaCategoria = viewChild<ElementRef<HTMLInputElement>>('novaCategoria');
  readonly item = computed(() =>
    this.dados.id
      ? (this.financas.lancamentos().find((lancamento) => lancamento.id === this.dados.id) ??
        this.lancamentoCarregado())
      : null,
  );
  readonly formulario = inject(FormBuilder).group({
    descricao: [''],
    tipo: ['DESPESA' as TipoFinanceiro],
    valor: [''],
    categoriaId: [null as number | 'nova' | null],
    data: [this.dataInicial()],
    novaCategoria: [''],
  });
  readonly tipo = this.tipoSelecionado.asReadonly();
  readonly opcoes = computed(() =>
    opcoesDeCategoria(this.financas.categorias(), this.tipo(), this.item()?.categoriaId ?? null),
  );

  constructor() {
    this.formulario.controls.tipo.valueChanges.subscribe((tipo) =>
      this.tipoSelecionado.set(tipo ?? 'DESPESA'),
    );
    const item = this.item();
    if (item) this.preencher(item);
    else if (this.dados.id)
      void this.financas
        .obterLancamento(this.dados.id)
        .then((lancamento) => {
          this.lancamentoCarregado.set(lancamento);
          this.preencher(lancamento);
        })
        .catch(() => this.erro.set('Lançamento não encontrado.'));
    else this.formulario.controls.categoriaId.setValue(this.opcoes()[0]?.id ?? null);
    void this.financas.garantirCategorias().then(() => {
      if (!this.dados.id && this.formulario.controls.categoriaId.value === null)
        this.formulario.controls.categoriaId.setValue(this.opcoes()[0]?.id ?? null);
    });
  }
  aoTrocarTipo(): void {
    const categoria = this.formulario.controls.categoriaId.value;
    const tipo = this.formulario.controls.tipo.value ?? 'DESPESA';
    if (
      typeof categoria === 'number' &&
      !opcoesDeCategoria(this.financas.categorias(), tipo, this.item()?.categoriaId ?? null).some(
        (opcao) => opcao.id === categoria,
      )
    )
      this.formulario.controls.categoriaId.setValue(null);
  }
  aoTrocarCategoria(): void {
    if (this.formulario.controls.categoriaId.value === 'nova')
      queueMicrotask(() => this.campoDaNovaCategoria()?.nativeElement.focus());
  }
  async salvar(): Promise<void> {
    if (this.enviando()) return;
    const valores = this.formulario.getRawValue();
    const valor = lerNumero(valores.valor ?? '');
    const campos: {
      descricao?: string;
      valor?: string;
      novaCategoria?: string;
      categoriaId?: string;
    } = {};
    if (!valor || valor <= 0) campos.valor = 'Informe um valor, por exemplo 120,50';
    if (!valores.descricao?.trim()) campos.descricao = 'Escreva uma descrição.';
    let categoriaId = valores.categoriaId;
    if (typeof categoriaId !== 'number' && categoriaId !== 'nova')
      campos.categoriaId = 'Escolha a categoria.';
    if (Object.keys(campos).length) {
      this.erros.set(campos);
      return;
    }
    if (categoriaId === 'nova') {
      const nome = valores.novaCategoria?.trim() ?? '';
      if (!nome) campos.novaCategoria = 'Dê um nome à categoria';
      else {
        this.enviando.set(true);
        try {
          categoriaId =
            ativaComNome(this.financas.categorias(), valores.tipo ?? 'DESPESA', nome)?.id ??
            (await this.financas
              .criarCategoria(valores.tipo ?? 'DESPESA', nome, null)
              .then((categoria) => categoria.id));
        } catch (erro) {
          this.registrarErro(erro);
          this.enviando.set(false);
          return;
        }
      }
    }
    if (typeof categoriaId !== 'number') campos.categoriaId = 'Escolha a categoria.';
    if (Object.keys(campos).length) {
      this.erros.set(campos);
      return;
    }
    const dados: DadosDoLancamento = {
      espacoId: this.espacos.pessoal()!.id,
      tipo: valores.tipo ?? 'DESPESA',
      valor: valor!,
      data: valores.data ?? '',
      categoriaId: categoriaId as number,
      descricao: valores.descricao!.trim(),
    };
    this.enviando.set(true);
    this.erro.set(null);
    this.erros.set({});
    try {
      if (this.dados.id) {
        await this.financas.editarLancamento(this.dados.id, dados);
        this.referencia.close();
        this.aviso.mostrar('Lançamento salvo.');
      } else {
        await this.financas.criarLancamento(dados);
        this.referencia.close();
        this.financas.garantirPessoal();
        await this.router.navigate(['/financas'], { queryParams: { mes: dados.data.slice(0, 7) } });
        this.aviso.mostrar('Lançamento registrado.');
      }
    } catch (erro) {
      this.registrarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }
  async excluir(): Promise<void> {
    if (this.enviando()) return;
    if (!this.dados.id) return;
    this.enviando.set(true);
    this.erro.set(null);
    try {
      await this.financas.excluirLancamento(this.dados.id);
      this.referencia.close();
      this.aviso.mostrar('Lançamento excluído.');
    } catch (erro) {
      this.registrarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }
  fechar(): void {
    this.referencia.close();
  }
  erroDo(campo: keyof ReturnType<typeof this.erros>): string | null {
    return this.erros()[campo] ?? null;
  }
  ehPagamento(): boolean {
    const item = this.item();
    return !!item && item.contaFixaId !== null && item.mesDaConta !== null;
  }
  minimoDaData(): string | null {
    const mes = this.item()?.mesDaConta;
    return mes ? `${mes}-01` : null;
  }
  maximoDaData(): string | null {
    const mes = this.item()?.mesDaConta;
    return mes ? vencimentoNoMes(mes, 31) : null;
  }
  nomeDoMes = nomeDoMes;
  private dataInicial(): string {
    const hoje = dataCivil(this.relogio.agora());
    return this.dados.mes && this.dados.mes !== mesDe(hoje) ? `${this.dados.mes}-01` : hoje;
  }
  private preencher(item: Lancamento): void {
    this.formulario.reset({
      descricao: item.descricao,
      tipo: item.tipo,
      valor: valorDoCampo(item.valor),
      categoriaId: item.categoriaId,
      data: item.data,
      novaCategoria: '',
    });
    if (item.contaFixaId !== null) this.formulario.controls.tipo.disable();
  }
  private registrarErro(erro: unknown): void {
    const campos = Object.fromEntries(
      ['descricao', 'valor', 'categoriaId', 'data', 'novaCategoria'].flatMap((campo) => {
        const mensagem = mensagemDoCampo(erro, campo);
        return mensagem ? [[campo, mensagem]] : [];
      }),
    ) as {
      descricao?: string;
      valor?: string;
      novaCategoria?: string;
      categoriaId?: string;
      data?: string;
    };
    this.erros.set(campos);
    this.erro.set(Object.keys(campos).length ? null : mensagemDoErro(erro));
  }
}
