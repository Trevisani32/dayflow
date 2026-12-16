import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { DadosDoEvento, Evento, Ocorrencia } from './evento';

export type EstadoDosEventos = 'vazio' | 'carregando' | 'pronto' | 'erro';

interface Janela {
  readonly ids: readonly number[];
  readonly de: string;
  readonly ate: string;
}

export function chaveDosIds(ids: readonly number[]): string {
  return [...ids].sort((a, b) => a - b).join(',');
}

export function chaveDaJanela(ids: readonly number[], de: string, ate: string): string {
  return `${chaveDosIds(ids)}|${de}|${ate}`;
}

@Injectable({ providedIn: 'root' })
export class EventosService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly selecao = inject(SelecaoDeEspaco);
  private readonly ocorrenciasInternas = signal<readonly Ocorrencia[]>([]);
  private readonly estadoInterno = signal<EstadoDosEventos>('vazio');
  private readonly janelaAplicadaInterna = signal<string | null>(null);
  private readonly escritasInternas = signal(0);
  private ultimaJanela: Janela | null = null;
  private numeroDoPedido = 0;
  private haviaPessoa = false;

  readonly ocorrencias: Signal<readonly Ocorrencia[]> = this.ocorrenciasInternas.asReadonly();
  readonly estado: Signal<EstadoDosEventos> = this.estadoInterno.asReadonly();
  readonly janelaCarregada: Signal<string | null> = this.janelaAplicadaInterna.asReadonly();
  readonly escritas = computed(() => this.escritasInternas());

  constructor() {
    effect(() => {
      const temPessoa = this.auth.usuario() !== null;
      if (this.haviaPessoa && !temPessoa) this.limpar();
      this.haviaPessoa = temPessoa;
    });
  }

  async carregar(ids: readonly number[], de: string, ate: string): Promise<void> {
    const janela: Janela = { ids: [...ids], de, ate };
    this.ultimaJanela = janela;
    const pedido = ++this.numeroDoPedido;
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) return;
    if (!this.ocorrencias().length) this.estadoInterno.set('carregando');
    try {
      const ocorrencias = await firstValueFrom(
        this.http.get<readonly Ocorrencia[]>('/api/eventos', {
          params: this.selecao.paramsDoFiltro(ids).set('de', de).set('ate', ate),
        }),
      );
      if (pedido !== this.numeroDoPedido || this.auth.usuario()?.id !== usuarioId) return;
      this.ocorrenciasInternas.set(ocorrencias);
      this.janelaAplicadaInterna.set(chaveDaJanela(ids, de, ate));
      this.estadoInterno.set('pronto');
    } catch {
      if (pedido === this.numeroDoPedido && this.auth.usuario()?.id === usuarioId) {
        this.estadoInterno.set('erro');
      }
    }
  }

  recarregar(): Promise<void> {
    return this.ultimaJanela
      ? this.carregar(this.ultimaJanela.ids, this.ultimaJanela.de, this.ultimaJanela.ate)
      : Promise.resolve();
  }

  obter(id: number): Promise<Evento> {
    return firstValueFrom(this.http.get<Evento>(`/api/eventos/${id}`));
  }

  async criar(dados: DadosDoEvento): Promise<Evento> {
    const evento = await firstValueFrom(this.http.post<Evento>('/api/eventos', dados));
    this.escritasInternas.update((quantidade) => quantidade + 1);
    void this.recarregar();
    return evento;
  }

  async editar(id: number, dados: DadosDoEvento): Promise<Evento> {
    const evento = await firstValueFrom(this.http.put<Evento>(`/api/eventos/${id}`, dados));
    this.escritasInternas.update((quantidade) => quantidade + 1);
    void this.recarregar();
    return evento;
  }

  async excluir(id: number): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`/api/eventos/${id}`));
    this.escritasInternas.update((quantidade) => quantidade + 1);
    void this.recarregar();
  }

  private limpar(): void {
    this.numeroDoPedido++;
    this.ultimaJanela = null;
    this.ocorrenciasInternas.set([]);
    this.janelaAplicadaInterna.set(null);
    this.estadoInterno.set('vazio');
  }
}
