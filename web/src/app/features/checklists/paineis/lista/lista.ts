import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import { DadosDaLista, Lista } from '../../../../core/listas/lista';
import { ListasService } from '../../../../core/listas/listas.service';
import { aplicarMovimentoDoItem } from '../../../../core/listas/ordem-dos-itens';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Checklist, ItemDeChecklist } from '../../../../shared/checklist/checklist';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';

interface DadosDoPainel { readonly id?: number }
type CampoDaLista = 'nome' | 'espacoId' | 'itens';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Checklist, Icone, ReactiveFormsModule],
  templateUrl: './lista.html',
})
export class ListaPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as DadosDoPainel;
  private readonly referencia = inject(MatDialogRef<ListaPainel>);
  private readonly listas = inject(ListasService);
  private readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  private readonly router = inject(Router);
  private readonly avisoRapido = inject(AvisoRapido);
  readonly avulsa = signal<Lista | null>(null);
  readonly erroCarregamento = signal(false);
  readonly erro = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly confirmando = signal(false);
  readonly errosDeCampo = signal<Partial<Record<CampoDaLista, string>>>({});
  private versaoDaAvulsa = 0;
  readonly lista = computed(() => (this.dados.id ? this.listas.porId(this.dados.id) ?? this.avulsa() : null));
  readonly formulario = inject(FormBuilder).group({
    nome: ['', [Validators.required, Validators.maxLength(60)]],
    espacoId: [this.selecao.espacoPadraoParaNovo(), Validators.required],
    itens: [''],
  });

  constructor() { if (this.dados.id) void this.carregar(this.dados.id); }

  get editando(): boolean { return !!this.dados.id; }
  fechar(): void { this.referencia.close(); }
  erroDoCampo(campo: CampoDaLista): string | null { return this.errosDeCampo()[campo] ?? null; }
  erroDoNome(): string | null {
    const nome = this.formulario.controls.nome.value?.trim() ?? '';
    if (this.formulario.controls.nome.touched && !nome) return 'Dê um nome à lista.';
    return this.erroDoCampo('nome');
  }

  cor(): string {
    const id = this.lista()?.espacoId ?? this.formulario.controls.espacoId.value;
    return this.espacos.espacos().find((espaco) => espaco.id === id)?.cor ?? 'var(--acc)';
  }

  async salvar(): Promise<void> {
    if (this.enviando()) return;
    const dados = this.dadosParaEnviar();
    if (!dados.nome.trim() || this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      if (!dados.nome.trim()) this.errosDeCampo.set({ nome: 'Dê um nome à lista.' });
      return;
    }
    this.enviando.set(true);
    this.errosDeCampo.set({});
    this.erro.set(null);
    try {
      if (this.dados.id) {
        await this.listas.editar(this.dados.id, dados);
        this.referencia.close();
        this.avisoRapido.mostrar('Lista salva.');
      } else {
        const itens = (this.formulario.controls.itens.value ?? '')
          .split('\n').map((item) => item.trim()).filter(Boolean);
        await this.listas.criar({ ...dados, itens });
        this.referencia.close();
        await this.router.navigate(['/checklists']);
        this.avisoRapido.mostrar('Lista criada.');
      }
    } catch (erro) {
      this.registrarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  async excluir(): Promise<void> {
    if (!this.dados.id || !this.lista()) return;
    if (!this.confirmando()) { this.confirmando.set(true); return; }
    try {
      await this.listas.excluir(this.dados.id);
      this.referencia.close();
      this.avisoRapido.mostrar('Lista excluída.');
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    }
  }

  cancelarExclusao(): void { this.confirmando.set(false); }

  marcar(item: ItemDeChecklist, feito: boolean): void {
    this.operarNoItem(item, (lista) => this.listas.marcarItem(lista.id, item.id, feito), (lista) => ({
      ...lista, itens: lista.itens.map((atual) => atual.id === item.id ? { ...atual, feito } : atual),
    }));
  }

  remover(item: ItemDeChecklist): void {
    this.operarNoItem(item, (lista) => this.listas.removerItem(lista.id, item.id));
  }

  adicionar(texto: string): void {
    const lista = this.lista();
    if (!lista) return;
    const versao = ++this.versaoDaAvulsa;
    void this.listas.adicionarItem(lista.id, texto).then((resposta) => this.aplicarAvulsa(versao, resposta));
  }

  mover(evento: { readonly item: ItemDeChecklist; readonly antesDe: number | null }): void {
    this.operarNoItem(
      evento.item,
      (lista) => this.listas.moverItem(lista.id, evento.item.id, evento.antesDe),
      (lista) => aplicarMovimentoDoItem(lista, evento.item.id, evento.antesDe),
    );
  }

  private operarNoItem(
    item: ItemDeChecklist,
    chamar: (lista: Lista) => Promise<Lista | null>,
    otimista?: (lista: Lista) => Lista,
  ): void {
    const lista = this.lista();
    if (!lista) return;
    const foraDoServico = !this.listas.porId(lista.id);
    const versao = ++this.versaoDaAvulsa;
    if (foraDoServico && otimista) this.avulsa.set(otimista(lista));
    void chamar(lista).then((resposta) => this.aplicarAvulsa(versao, resposta));
  }

  private aplicarAvulsa(versao: number, resposta: Lista | null): void {
    if (!this.dados.id || this.listas.porId(this.dados.id) || this.versaoDaAvulsa !== versao) return;
    if (resposta) this.avulsa.set(resposta);
    else void this.carregar(this.dados.id, false);
  }

  private async carregar(id: number, preencherFormulario = true): Promise<void> {
    try {
      const lista = await this.listas.obter(id);
      this.avulsa.set(lista);
      if (preencherFormulario) {
        this.formulario.reset({ nome: lista.nome, espacoId: lista.espacoId, itens: '' });
      }
    } catch (erro) {
      if ((erro as { readonly status?: number }).status === 404) this.erroCarregamento.set(true);
      else this.erro.set('Não foi possível carregar a lista.');
    }
  }

  private dadosParaEnviar(): DadosDaLista {
    const valores = this.formulario.getRawValue();
    return { espacoId: valores.espacoId ?? 0, nome: valores.nome ?? '' };
  }

  private registrarErro(erro: unknown): void {
    const erros = Object.fromEntries(
      (['nome', 'espacoId', 'itens'] as const).flatMap((campo) => {
        const mensagem = mensagemDoCampo(erro, campo);
        return mensagem ? [[campo, mensagem]] : [];
      }),
    ) as Partial<Record<CampoDaLista, string>>;
    this.errosDeCampo.set(erros);
    this.erro.set(Object.keys(erros).length ? null : mensagemDoErro(erro));
  }
}
