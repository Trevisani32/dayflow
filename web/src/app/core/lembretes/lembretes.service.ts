import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, tap } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import type {
  ConfiguracaoDosLembretes,
  InscricaoDoAparelho,
  NovaInscricao,
  PreferenciasDeLembrete,
} from './lembretes';

@Injectable({ providedIn: 'root' })
export class LembretesService {
  private readonly http = inject(HttpClient);
  private readonly aviso = inject(AvisoRapido);
  private readonly configuracaoInterna = signal<ConfiguracaoDosLembretes | null>(null);
  private readonly erroInterno = signal(false);
  private readonly salvandoInterno = signal(false);
  private confirmadas: PreferenciasDeLembrete | null = null;
  private pedidoDeLeitura = 0;
  private pendente = false;

  readonly configuracao: Signal<ConfiguracaoDosLembretes | null> = this.configuracaoInterna.asReadonly();
  readonly erro: Signal<boolean> = this.erroInterno.asReadonly();
  readonly salvando: Signal<boolean> = this.salvandoInterno.asReadonly();

  async carregar(): Promise<ConfiguracaoDosLembretes | null> {
    const pedido = ++this.pedidoDeLeitura;
    this.erroInterno.set(false);
    try {
      const configuracao = await firstValueFrom(this.http.get<ConfiguracaoDosLembretes>('/api/lembretes'));
      if (pedido !== this.pedidoDeLeitura) return this.configuracao();
      this.configuracaoInterna.set(configuracao);
      this.confirmadas = configuracao.preferencias;
      return configuracao;
    } catch {
      if (pedido === this.pedidoDeLeitura) this.erroInterno.set(true);
      return null;
    }
  }

  mudar(parcial: Partial<PreferenciasDeLembrete>): void {
    const configuracao = this.configuracao();
    if (!configuracao) return;
    this.configuracaoInterna.set({
      ...configuracao,
      preferencias: { ...configuracao.preferencias, ...parcial },
    });
    if (this.salvando()) {
      this.pendente = true;
      return;
    }
    this.gravar();
  }

  inscrever(inscricao: NovaInscricao): Observable<void> {
    return this.http
      .post<void>('/api/lembretes/aparelhos', inscricao)
      .pipe(tap(() => this.recontar()));
  }

  conferir(inscricao: InscricaoDoAparelho): Observable<{ readonly inscrito: boolean }> {
    return this.http.post<{ readonly inscrito: boolean }>('/api/lembretes/aparelhos/conferir', inscricao);
  }

  remover(endpoint: string): Observable<void> {
    return this.http
      .post<void>('/api/lembretes/aparelhos/remover', { endpoint })
      .pipe(tap(() => this.recontar()));
  }

  testar(endpoint: string): Observable<{ readonly enviado: boolean }> {
    return this.http.post<{ readonly enviado: boolean }>('/api/lembretes/aparelhos/teste', { endpoint });
  }

  private gravar(): void {
    const configuracao = this.configuracao();
    if (!configuracao) return;
    const preferencias = configuracao.preferencias;
    this.pendente = false;
    this.salvandoInterno.set(true);
    this.http.put<PreferenciasDeLembrete>('/api/lembretes/preferencias', preferencias).subscribe({
      next: (gravadas) => {
        this.confirmadas = gravadas;
        if (!this.pendente) {
          const atual = this.configuracao();
          if (atual) this.configuracaoInterna.set({ ...atual, preferencias: gravadas });
        }
      },
      error: () => {
        this.pendente = false;
        const atual = this.configuracao();
        if (atual && this.confirmadas) {
          this.configuracaoInterna.set({ ...atual, preferencias: this.confirmadas });
        }
        this.aviso.mostrar('Não foi possível salvar as notificações. Tente de novo.');
        this.finalizarGravacao();
      },
      complete: () => this.finalizarGravacao(),
    });
  }

  private finalizarGravacao(): void {
    this.salvandoInterno.set(false);
    if (this.pendente) this.gravar();
  }

  private recontar(): void {
    if (!this.configuracao()) return;
    this.http.get<ConfiguracaoDosLembretes>('/api/lembretes').subscribe({
      next: (atualizada) => {
        const atual = this.configuracao();
        if (atual) this.configuracaoInterna.set({ ...atual, aparelhos: atualizada.aparelhos });
      },
      error: () => undefined,
    });
  }
}
