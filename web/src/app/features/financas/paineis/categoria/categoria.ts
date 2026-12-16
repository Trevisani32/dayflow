import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { arvore, nomeCompleto } from '../../../../core/financas/categorias';
import type { TipoFinanceiro } from '../../../../core/financas/financas';
import { FinancasService } from '../../../../core/financas/financas.service';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import { textoDaQuantia } from '../../../../core/metas/quantias';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
interface Dados {
  readonly id?: number;
  readonly tipo?: TipoFinanceiro;
}
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Icone, Alerta],
  templateUrl: './categoria.html',
  styleUrl: './categoria.scss',
})
export class CategoriaPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as Dados;
  private readonly referencia = inject(MatDialogRef<CategoriaPainel>);
  readonly financas = inject(FinancasService);
  private readonly aviso = inject(AvisoRapido);
  readonly erro = signal<string | null>(null);
  readonly erroNome = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly tipoSelecionado = signal<TipoFinanceiro>(this.dados.tipo ?? 'DESPESA');
  readonly categoria = computed(() =>
    this.dados.id
      ? (this.financas.categorias().find((categoria) => categoria.id === this.dados.id) ?? null)
      : null,
  );
  readonly formulario = inject(FormBuilder).group({
    nome: [''],
    tipo: [(this.dados.tipo ?? 'DESPESA') as TipoFinanceiro],
    maeId: [null as number | null],
  });
  readonly maes = computed(() =>
    arvore(this.financas.categorias(), this.tipoSelecionado(), false)
      .filter((item) => item.nivel === 0)
      .map((item) => item.categoria),
  );
  constructor() {
    this.formulario.controls.tipo.valueChanges.subscribe((tipo) =>
      this.tipoSelecionado.set(tipo ?? 'DESPESA'),
    );
    const categoria = this.categoria();
    if (categoria) {
      this.formulario.reset({ nome: categoria.nome, tipo: categoria.tipo, maeId: categoria.maeId });
      this.aoTrocarMae();
    }
  }
  async salvar(): Promise<void> {
    if (this.enviando()) return;
    const valores = this.formulario.getRawValue();
    const nome = valores.nome?.trim() ?? '';
    if (!nome) {
      this.erroNome.set('Dê um nome à categoria');
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    this.erroNome.set(null);
    try {
      if (this.dados.id) {
        await this.financas.renomearCategoria(this.dados.id, nome);
        this.referencia.close();
        this.aviso.mostrar('Categoria salva.');
      } else {
        const categoria = await this.financas.criarCategoria(
          valores.tipo ?? 'DESPESA',
          nome,
          valores.maeId,
        );
        this.referencia.close();
        this.aviso.mostrar(`Categoria ${categoria.nome} criada.`);
      }
    } catch (erro) {
      this.erroNome.set(mensagemDoCampo(erro, 'nome'));
      this.erro.set(this.erroNome() ? null : mensagemDoErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
  async arquivar(): Promise<void> {
    if (this.enviando()) return;
    if (!this.dados.id || !this.categoria()) return;
    const nome = this.categoria()!.nome;
    this.enviando.set(true);
    this.erro.set(null);
    try {
      await this.financas.arquivarCategoria(this.dados.id);
      this.referencia.close();
      this.aviso.mostrar(`${nome} arquivada.`);
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
  async reativar(): Promise<void> {
    if (this.enviando()) return;
    if (!this.dados.id || !this.categoria()) return;
    this.enviando.set(true);
    this.erro.set(null);
    try {
      const nome = this.categoria()!.nome;
      await this.financas.reativarCategoria(this.dados.id);
      this.referencia.close();
      this.aviso.mostrar(`${nome} reativada.`);
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
  async excluir(): Promise<void> {
    if (this.enviando()) return;
    if (!this.dados.id || !this.categoria()) return;
    const nome = this.categoria()!.nome;
    this.enviando.set(true);
    this.erro.set(null);
    try {
      await this.financas.excluirCategoria(this.dados.id);
      this.referencia.close();
      this.aviso.mostrar(`${nome} excluída.`);
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
  fechar(): void {
    this.referencia.close();
  }
  aoTrocarMae(): void {
    if (this.formulario.controls.maeId.value === null) this.formulario.controls.tipo.enable();
    else this.formulario.controls.tipo.disable();
  }
  textoDoUso(): string {
    const categoria = this.categoria();
    if (!categoria?.uso.emUso) return 'ainda sem uso';
    const { lancamentosNoMes, contasFixas, limite } = categoria.uso;
    const usos: string[] = [];
    if (lancamentosNoMes)
      usos.push(
        `${lancamentosNoMes} ${lancamentosNoMes === 1 ? 'lan\u00e7amento' : 'lan\u00e7amentos'} no m\u00eas`,
      );
    if (contasFixas)
      usos.push(`${contasFixas} ${contasFixas === 1 ? 'conta fixa' : 'contas fixas'}`);
    if (limite !== null) usos.push('o or\u00e7amento');
    return `usada em ${usos.join(', ')}`;
  }
  nomeCompleto = nomeCompleto;
  textoDaQuantia = textoDaQuantia;
}
