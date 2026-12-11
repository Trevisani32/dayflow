import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { AtividadesService } from '../../core/atividades/atividades.service';
import { Atividade, COLUNAS, Coluna } from '../../core/atividades/atividade';
import { movimentoPeloTeclado, porColuna, semEfeito } from '../../core/atividades/ordem';
import { atrasada, textoDaConclusao, textoDoPrazo } from '../../core/atividades/prazo';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { mensagemDoErro } from '../../core/http/erros-http';
import { Relogio } from '../../core/tempo/relogio';
import { Alerta } from '../../shared/alerta/alerta';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Confete } from '../../shared/confete/confete';
import { Icone } from '../../shared/icone/icone';
import { PaineisDeAtividade } from './paineis-de-atividade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Icone],
  templateUrl: './atividades.html',
})
export class AtividadesTela {
  readonly atividades = inject(AtividadesService);
  readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  readonly paineis = inject(PaineisDeAtividade);
  private readonly confete = inject(Confete);
  private readonly aviso = inject(AvisoRapido);
  private readonly relogio = inject(Relogio);
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly breakpoint = inject(BreakpointObserver);
  private readonly injetor = inject(Injector);
  readonly colunasFixas = COLUNAS;
  readonly arrastando = signal<number | null>(null);
  readonly sobre = signal<Coluna | null>(null);
  readonly anuncio = signal('');
  readonly novaRapida = signal('');
  readonly campoRapido = viewChild<ElementRef<HTMLInputElement>>('campoRapido');
  private filaDeCriacoes = Promise.resolve();
  readonly podeArrastar = toSignal(
    this.breakpoint.observe('(pointer: fine)').pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );
  readonly visiveis = computed(() => {
    const ids = this.selecao.idsSelecionados();
    return ids?.length
      ? this.atividades.atividades().filter((atividade) => ids.includes(atividade.espacoId))
      : [];
  });
  readonly colunas = computed(() => porColuna(this.visiveis()));

  constructor() {
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      if (ids?.length) untracked(() => void this.atividades.carregar(ids));
    });
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      const id = Number(parametros.get('atividade'));
      if (!Number.isInteger(id) || id <= 0) return;
      this.paineis.abrir(id);
      void this.router.navigate([], {
        relativeTo: this.rota,
        queryParams: { atividade: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    });
  }

  cor(atividade: Atividade): string {
    return (
      this.espacos.espacos().find((espaco) => espaco.id === atividade.espacoId)?.cor ?? 'var(--acc)'
    );
  }
  nomeDoEspaco(id: number): string {
    return this.espacos.espacos().find((espaco) => espaco.id === id)?.nome ?? '';
  }
  itensFeitos(atividade: Atividade): number {
    return atividade.itens.filter((item) => item.feito).length;
  }
  estaAtrasada(atividade: Atividade): boolean {
    return atrasada(atividade, this.relogio.agora());
  }
  prazo(atividade: Atividade): string | null {
    return textoDoPrazo(atividade, this.relogio.agora());
  }
  conclusao(atividade: Atividade): string {
    return textoDaConclusao(atividade.concluidaEm, this.relogio.agora());
  }
  hoje(atividade: Atividade): boolean {
    return !this.estaAtrasada(atividade) && this.prazo(atividade)?.startsWith('Hoje') === true;
  }

  arrastarInicio(evento: DragEvent, id: number): void {
    evento.dataTransfer?.setData('text/plain', String(id));
    if (evento.dataTransfer) evento.dataTransfer.effectAllowed = 'move';
    this.arrastando.set(id);
  }
  arrastarFim(): void {
    this.arrastando.set(null);
    this.sobre.set(null);
  }
  sobreColuna(evento: DragEvent, coluna: Coluna): void {
    if (this.arrastando() !== null) {
      evento.preventDefault();
      this.sobre.set(coluna);
    }
  }
  sairDaColuna(evento: DragEvent, coluna: Coluna): void {
    if (
      !(evento.currentTarget as Element).contains(evento.relatedTarget as Node | null) &&
      this.sobre() === coluna
    )
      this.sobre.set(null);
  }
  soltar(evento: DragEvent, coluna: Coluna): void {
    evento.preventDefault();
    const id = this.arrastando() ?? Number(evento.dataTransfer?.getData('text/plain'));
    const alvo = (evento.target as Element).closest<HTMLElement>('.cartao[data-id]');
    const antesDe = alvo ? Number(alvo.dataset['id']) : null;
    this.arrastarFim();
    const origem = id ? document.querySelector<HTMLElement>(`.cartao[data-id="${id}"]`) : null;
    if (id && !semEfeito(this.visiveis(), id, coluna, antesDe)) {
      void this.mover(id, coluna, antesDe, origem);
    }
  }

  tecla(evento: KeyboardEvent, atividade: Atividade): void {
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault();
      this.paineis.abrir(atividade.id);
      return;
    }
    if (
      !evento.shiftKey ||
      !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(evento.key)
    )
      return;
    evento.preventDefault();
    const movimento = movimentoPeloTeclado(
      this.colunas(),
      atividade.id,
      evento.key as 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
    );
    if (movimento)
      void this.mover(
        atividade.id,
        movimento.coluna,
        movimento.antesDe,
        evento.currentTarget as Element,
        true,
      );
  }

  criarRapida(): Promise<void> {
    const titulo = this.novaRapida().trim();
    const espacoId = this.selecao.espacoPadraoParaNovo();
    if (!titulo || !espacoId) return Promise.resolve();
    this.novaRapida.set('');
    this.campoRapido()?.nativeElement.focus();
    this.filaDeCriacoes = this.filaDeCriacoes.then(async () => {
      try {
        await this.atividades.criar({
          espacoId,
          titulo,
          prazo: null,
          prazoHora: null,
          prioridade: 'MEDIA',
        });
      } catch (erro) {
        this.aviso.mostrar(
          mensagemDoErro(erro, 'Não foi possível criar a atividade. Tente novamente.'),
        );
        if (!this.novaRapida()) this.novaRapida.set(titulo);
      }
    });
    return this.filaDeCriacoes;
  }

  private async mover(
    id: number,
    coluna: Coluna,
    antesDe: number | null,
    origem: Element | null,
    anunciar = false,
  ): Promise<void> {
    const anterior = this.atividades.porId(id);
    if (anterior?.coluna !== 'FEITO' && coluna === 'FEITO') this.confete.soltar(origem);
    const resposta = await this.atividades.mover(id, coluna, antesDe);
    if (!resposta || !anunciar) return;
    const itens = this.colunas()[coluna];
    const indice = itens.findIndex((item) => item.id === id);
    this.anuncio.set(
      `${resposta.titulo}: ${COLUNAS.find((item) => item.chave === coluna)?.nome}, posição ${indice + 1} de ${itens.length}.`,
    );
    afterNextRender(
      () => document.querySelector<HTMLElement>(`.cartao[data-id="${id}"]`)?.focus(),
      { injector: this.injetor },
    );
  }
}
