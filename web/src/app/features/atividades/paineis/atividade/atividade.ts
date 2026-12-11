import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { AtividadesService } from '../../../../core/atividades/atividades.service';
import { Atividade, COLUNAS, Coluna, Prioridade } from '../../../../core/atividades/atividade';
import { prazoPorExtenso } from '../../../../core/atividades/prazo';
import { sobreCor } from '../../../../core/aparencia/contraste';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Checklist } from '../../../../shared/checklist/checklist';
import { Confete } from '../../../../shared/confete/confete';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';

interface Dados {
  readonly id: number;
}

type CampoDaAtividade = 'titulo' | 'espacoId' | 'prazo' | 'prazoHora' | 'etiquetas';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Checklist, Icone, ReactiveFormsModule],
  templateUrl: './atividade.html',
})
export class AtividadePainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as Dados;
  private readonly referencia = inject(MatDialogRef<AtividadePainel>);
  private readonly atividades = inject(AtividadesService);
  readonly espacos = inject(EspacosService);
  private readonly aviso = inject(AvisoRapido);
  private readonly confete = inject(Confete);
  private readonly injetor = inject(Injector);
  readonly avulsa = signal<Atividade | null>(null);
  readonly erroCarregamento = signal(false);
  readonly erro = signal<string | null>(null);
  readonly errosDeCampo = signal<Partial<Record<CampoDaAtividade, string>>>({});
  readonly modo = signal<'ver' | 'editar'>('ver');
  readonly confirmando = signal(false);
  readonly colunas = COLUNAS;
  readonly atividade = computed(() => this.atividades.porId(this.dados.id) ?? this.avulsa());
  readonly formulario = inject(FormBuilder).group({
    titulo: ['', [Validators.required, Validators.maxLength(120)]],
    descricao: ['', Validators.maxLength(2000)],
    prazo: [''],
    prazoHora: [''],
    prioridade: ['MEDIA' as Prioridade, Validators.required],
    etiquetas: [''],
  });

  constructor() {
    if (!this.atividades.porId(this.dados.id)) void this.carregar();
  }

  cor(): string {
    return (
      this.espacos.espacos().find((espaco) => espaco.id === this.atividade()?.espacoId)?.cor ??
      'var(--acc)'
    );
  }

  sobreCor(cor = this.cor()): string {
    return sobreCor(cor);
  }

  nomeDoEspaco(id: number): string {
    return this.espacos.espacos().find((espaco) => espaco.id === id)?.nome ?? '';
  }

  itensFeitos(atividade: Atividade): number {
    return atividade.itens.filter((item) => item.feito).length;
  }

  prazo(): string {
    const atividade = this.atividade();
    return atividade?.prazo ? prazoPorExtenso(atividade.prazo, atividade.prazoHora) : 'Sem prazo';
  }

  fechar(): void {
    this.referencia.close();
  }

  erroDoCampo(campo: CampoDaAtividade): string | null {
    return this.errosDeCampo()[campo] ?? null;
  }

  async mover(coluna: Coluna, origem: EventTarget | null): Promise<void> {
    const atividade = this.atividade();
    if (!atividade || atividade.coluna === coluna) return;
    if (coluna === 'FEITO') this.confete.soltar(origem instanceof Element ? origem : null);
    const resposta = await this.atividades.mover(atividade.id, coluna, null);
    if (resposta) this.avulsa.set(resposta);
  }

  async trocarEspaco(espacoId: number): Promise<void> {
    const atividade = this.atividade();
    if (!atividade || atividade.espacoId === espacoId) return;
    try {
      this.avulsa.set(await this.atividades.trocarEspaco(atividade.id, espacoId));
    } catch (erro) {
      this.registrarErro(erro, ['espacoId']);
    }
  }

  async adicionarItem(texto: string): Promise<void> {
    const atividade = this.atividade();
    if (!atividade) return;
    try {
      this.avulsa.set(await this.atividades.adicionarItem(atividade.id, texto));
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    }
  }

  async marcarItem(evento: {
    readonly item: { readonly id: number };
    readonly feito: boolean;
  }): Promise<void> {
    const atividade = this.atividade();
    if (!atividade) return;
    const resposta = await this.atividades.marcarItem(atividade.id, evento.item.id, evento.feito);
    if (resposta) this.avulsa.set(resposta);
  }

  async removerItem(item: { readonly id: number }): Promise<void> {
    const atividade = this.atividade();
    if (!atividade) return;
    try {
      this.avulsa.set(await this.atividades.removerItem(atividade.id, item.id));
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    }
  }

  editar(): void {
    const atividade = this.atividade();
    if (!atividade) return;
    this.formulario.reset({
      titulo: atividade.titulo,
      descricao: atividade.descricao ?? '',
      prazo: atividade.prazo ?? '',
      prazoHora: atividade.prazoHora ?? '',
      prioridade: atividade.prioridade,
      etiquetas: atividade.etiquetas.join(', '),
    });
    this.erro.set(null);
    this.errosDeCampo.set({});
    this.modo.set('editar');
    this.focarTitulo();
  }

  voltar(): void {
    this.modo.set('ver');
    this.erro.set(null);
    this.errosDeCampo.set({});
    this.focarTitulo();
  }

  async salvar(): Promise<void> {
    const atividade = this.atividade();
    const valores = this.formulario.getRawValue();
    if (!atividade || this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const etiquetas = (valores.etiquetas ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (etiquetas.length > 10 || etiquetas.some((item) => item.length > 30)) {
      this.erro.set(null);
      this.errosDeCampo.set({
        etiquetas: 'Use no máximo 10 etiquetas de até 30 caracteres.',
      });
      return;
    }
    this.erro.set(null);
    this.errosDeCampo.set({});
    try {
      this.avulsa.set(
        await this.atividades.editar(atividade.id, {
          titulo: valores.titulo ?? '',
          descricao: valores.descricao?.trim() || null,
          prazo: valores.prazo || null,
          prazoHora: valores.prazoHora || null,
          prioridade: valores.prioridade ?? 'MEDIA',
          etiquetas,
        }),
      );
      this.modo.set('ver');
      this.focarTitulo();
      this.aviso.mostrar('Atividade salva.');
    } catch (erro) {
      this.registrarErro(erro, ['titulo', 'prazo', 'prazoHora', 'etiquetas']);
    }
  }

  async excluir(): Promise<void> {
    const atividade = this.atividade();
    if (!atividade) return;
    if (!this.confirmando()) {
      this.confirmando.set(true);
      return;
    }
    try {
      await this.atividades.excluir(atividade.id);
      this.referencia.close();
      this.aviso.mostrar('Atividade excluída.');
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    }
  }

  cancelarExclusao(): void {
    this.confirmando.set(false);
  }

  private async carregar(): Promise<void> {
    try {
      this.avulsa.set(await this.atividades.obter(this.dados.id));
    } catch {
      this.erroCarregamento.set(true);
    }
  }

  private focarTitulo(): void {
    afterNextRender(() => document.querySelector<HTMLElement>('#titulo-painel')?.focus(), {
      injector: this.injetor,
    });
  }

  private registrarErro(erro: unknown, campos: readonly CampoDaAtividade[]): void {
    const errosDeCampo = Object.fromEntries(
      campos.flatMap((campo) => {
        const mensagem = mensagemDoCampo(erro, campo);
        return mensagem ? [[campo, mensagem]] : [];
      }),
    ) as Partial<Record<CampoDaAtividade, string>>;
    this.errosDeCampo.set(errosDeCampo);
    this.erro.set(Object.keys(errosDeCampo).length ? null : mensagemDoErro(erro));
  }
}
