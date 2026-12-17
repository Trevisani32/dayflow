import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import { AparelhoDePush } from '../../../core/lembretes/aparelho-de-push';
import { PREFERENCIAS_PADRAO, type EstadoDoAparelho, type Quando } from '../../../core/lembretes/lembretes';
import { LembretesService } from '../../../core/lembretes/lembretes.service';
import { Alerta } from '../../../shared/alerta/alerta';

@Component({
  selector: 'app-bloco-de-notificacoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta],
  templateUrl: './notificacoes.html',
  styleUrl: './notificacoes.scss',
})
export class BlocoDeNotificacoes implements OnInit {
  readonly servico = inject(LembretesService);
  readonly aparelho = inject(AparelhoDePush);
  readonly preferenciasPadrao = PREFERENCIAS_PADRAO;
  readonly horas = Array.from({ length: 18 }, (_, indice) => indice + 5);
  readonly antecedencias = [5, 15, 30, 60] as const;
  readonly preferencias = computed(
    () => this.servico.configuracao()?.preferencias ?? this.preferenciasPadrao,
  );
  readonly camposDesabilitados = computed(() => !this.servico.configuracao()?.chavePublica);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  private readonly pronta = computed(() => this.servico.configuracao() !== null);
  private avaliadaJa = false;

  constructor() {
    effect(() => {
      const pronta = this.pronta();
      if (pronta && !this.avaliadaJa) {
        this.avaliadaJa = true;
        untracked(() => void this.aparelho.avaliar());
      }
      if (!pronta) this.avaliadaJa = false;
    });
  }

  ngOnInit(): void {
    void this.servico.carregar();
  }

  textoDoEstado(): string {
    const textos: Record<EstadoDoAparelho, string> = {
      carregando: 'Conferindo…',
      'instalar-no-iphone': 'No iPhone e no iPad, as notificações só funcionam com o DayFlow na tela de início.',
      'sem-suporte': 'Este navegador não recebe notificações.',
      'servidor-sem-chave': 'As notificações por push não estão configuradas neste servidor.',
      negado: 'As notificações estão bloqueadas para o DayFlow neste navegador.',
      instalando: 'O DayFlow ainda não terminou de instalar neste navegador.',
      ativado: 'Ativadas. Você recebe os lembretes aqui.',
      desativado: 'Desativadas.',
    };
    return textos[this.aparelho.estado()];
  }

  instrucao(): string | null {
    const instrucoes: Partial<Record<EstadoDoAparelho, string>> = {
      'instalar-no-iphone': 'Abra o DayFlow no Safari, toque em Compartilhar e depois em Adicionar à Tela de Início. Abra pelo ícone novo e ative aqui.',
      negado: 'Para receber os lembretes, libere as notificações do DayFlow nos ajustes do navegador ou do aparelho e recarregue a página.',
      instalando: 'Espere alguns segundos, recarregue a página e tente de novo. No ambiente de desenvolvimento, as notificações não funcionam.',
    };
    return instrucoes[this.aparelho.estado()] ?? null;
  }

  textoDosAparelhos(): string {
    const aparelhos = this.servico.configuracao()?.aparelhos ?? 0;
    if (!aparelhos) return 'As escolhas valem para todos os seus aparelhos.';
    return `As escolhas valem para todos os seus aparelhos. ${aparelhos} ${aparelhos === 1 ? 'aparelho inscrito.' : 'aparelhos inscritos.'}`;
  }

  textoDaAntecedencia(minutos: number): string {
    return minutos === 60 ? '1 hora antes' : `${minutos} minutos antes`;
  }

  textoDaHora(hora: number): string {
    return `${String(hora).padStart(2, '0')}:00`;
  }

  mudarQuando(campo: 'atividadesQuando' | 'contasQuando' | 'metasQuando', evento: Event): void {
    this.servico.mudar({ [campo]: (evento.target as HTMLSelectElement).value as Quando });
  }

  mudarAntecedencia(evento: Event): void {
    this.servico.mudar({
      eventosMinutos: Number((evento.target as HTMLSelectElement).value) as 5 | 15 | 30 | 60,
    });
  }

  mudarHora(campo: 'horaDosLembretes' | 'horaDoResumo', evento: Event): void {
    this.servico.mudar({ [campo]: Number((evento.target as HTMLSelectElement).value) });
  }

  focarTitulo(): void {
    const titulo = this.titulo()?.nativeElement;
    titulo?.scrollIntoView?.({ block: 'start' });
    titulo?.focus();
  }
}
