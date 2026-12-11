import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { catchError, firstValueFrom, tap, throwError } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { Espaco } from './espaco';

export type EstadoDosEspacos = 'vazio' | 'carregando' | 'pronto' | 'erro';

@Injectable({ providedIn: 'root' })
export class EspacosService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly aviso = inject(AvisoRapido);
  private haviaPessoa = false;

  readonly espacos = signal<readonly Espaco[]>([]);
  readonly estado = signal<EstadoDosEspacos>('vazio');
  readonly pessoal = computed(
    () => this.espacos().find((espaco) => espaco.tipo === 'PESSOAL') ?? null,
  );
  readonly trabalhosAtivos = computed(() =>
    this.espacos().filter((espaco) => espaco.tipo === 'TRABALHO' && !espaco.arquivado),
  );
  readonly trabalhosArquivados = computed(() =>
    this.espacos().filter((espaco) => espaco.tipo === 'TRABALHO' && espaco.arquivado),
  );
  readonly ativos = computed(() => this.espacos().filter((espaco) => !espaco.arquivado));

  constructor() {
    effect(() => {
      const temPessoa = this.auth.usuario() !== null;
      if (this.haviaPessoa && !temPessoa) {
        this.limpar();
      }
      this.haviaPessoa = temPessoa;
    });
  }

  async carregar(): Promise<void> {
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) {
      return;
    }
    this.estado.set('carregando');
    try {
      const espacos = await firstValueFrom(this.http.get<readonly Espaco[]>('/api/espacos'));
      if (this.auth.usuario()?.id === usuarioId) {
        this.espacos.set(espacos);
        this.estado.set('pronto');
      }
    } catch {
      if (this.auth.usuario()?.id === usuarioId) {
        this.estado.set('erro');
      }
    }
  }

  criarTrabalho(nome: string, cor: string) {
    return this.http
      .post<Espaco>('/api/espacos', { nome, cor })
      .pipe(tap((espaco) => this.adicionar(espaco)));
  }

  editarTrabalho(id: number, nome: string, cor: string) {
    return this.http
      .put<Espaco>(`/api/espacos/${id}`, { nome, cor })
      .pipe(tap((espaco) => this.substituir(espaco)));
  }

  arquivar(id: number) {
    return this.http
      .post<Espaco>(`/api/espacos/${id}/arquivar`, null)
      .pipe(tap((espaco) => this.substituir(espaco)));
  }

  reativar(id: number) {
    return this.http
      .post<Espaco>(`/api/espacos/${id}/reativar`, null)
      .pipe(tap((espaco) => this.substituir(espaco)));
  }

  verCor(id: number, cor: string): void {
    const atual = this.espacos().find((espaco) => espaco.id === id);
    if (atual) {
      this.substituir({ ...atual, cor });
    }
  }

  mudarCor(id: number, cor: string) {
    const anterior = this.espacos().find((espaco) => espaco.id === id);
    return this.http.put<Espaco>(`/api/espacos/${id}/cor`, { cor }).pipe(
      tap((espaco) => this.substituir(espaco)),
      catchError((erro: unknown) => {
        if (anterior) {
          this.substituir(anterior);
        }
        this.aviso.mostrar('Não foi possível salvar a cor. Tente de novo.');
        return throwError(() => erro);
      }),
    );
  }

  limpar(): void {
    this.espacos.set([]);
    this.estado.set('vazio');
  }

  private adicionar(espaco: Espaco): void {
    this.espacos.update((atuais) => [...atuais, espaco]);
  }

  private substituir(espaco: Espaco): void {
    this.espacos.update((atuais) =>
      atuais.map((atual) => (atual.id === espaco.id ? espaco : atual)),
    );
  }
}
