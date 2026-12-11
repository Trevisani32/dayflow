import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import {
  Observable,
  catchError,
  defer,
  finalize,
  firstValueFrom,
  from,
  map,
  of,
  shareReplay,
  tap,
} from 'rxjs';
import { SessaoResponse, UsuarioResponse } from './sessao';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly usuarioInterno = signal<UsuarioResponse | null>(null);
  private readonly tokenInterno = signal<string | null>(null);
  private renovacaoEmAndamento: Observable<void> | null = null;
  private restauracaoEmAndamento: Promise<void> | null = null;

  readonly usuario: Signal<UsuarioResponse | null> = this.usuarioInterno.asReadonly();
  readonly autenticado = computed(() => this.tokenInterno() !== null);

  tokenAcesso(): string | null {
    return this.tokenInterno();
  }

  entrar(email: string, senha: string): Observable<void> {
    return this.http.post<SessaoResponse>('/api/auth/entrar', { email, senha }).pipe(
      tap((sessao) => this.aplicarSessao(sessao)),
      map(() => undefined),
    );
  }

  renovar(): Observable<void> {
    if (this.renovacaoEmAndamento) {
      return this.renovacaoEmAndamento;
    }

    const pedido = () =>
      this.http.post<SessaoResponse>('/api/auth/renovar', null).pipe(
        tap((sessao) => {
          const usuarioAtual = this.usuario();
          if (usuarioAtual && usuarioAtual.id !== sessao.usuario.id) {
            this.limparSessao();
            throw new Error('A sessão pertence a outra pessoa.');
          }
          this.aplicarSessao(sessao);
        }),
        map(() => undefined),
      );
    const executar = () => {
      if (!navigator.locks) {
        return pedido();
      }
      return from(
        navigator.locks.request('dayflow-renovacao', () => firstValueFrom(pedido())),
      ).pipe(map(() => undefined));
    };

    this.renovacaoEmAndamento = defer(executar).pipe(
      finalize(() => (this.renovacaoEmAndamento = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.renovacaoEmAndamento;
  }

  restaurarSessao(): Promise<void> {
    if (this.restauracaoEmAndamento) {
      return this.restauracaoEmAndamento;
    }
    this.restauracaoEmAndamento = firstValueFrom(
      this.renovar().pipe(
        catchError(() => {
          this.limparSessao();
          return of(undefined);
        }),
      ),
    )
      .then(() => undefined)
      .finally(() => (this.restauracaoEmAndamento = null));
    return this.restauracaoEmAndamento;
  }

  sair(): Observable<void> {
    return this.http.post('/api/auth/sair', null).pipe(
      catchError(() => of(null)),
      finalize(() => this.limparSessao()),
      map(() => undefined),
    );
  }

  aplicarSessao(sessao: SessaoResponse): void {
    this.tokenInterno.set(sessao.tokenAcesso);
    this.usuarioInterno.set(sessao.usuario);
  }

  atualizarUsuario(usuario: UsuarioResponse): void {
    if (this.usuario()) {
      this.usuarioInterno.set(usuario);
    }
  }

  limparSessao(): void {
    this.tokenInterno.set(null);
    this.usuarioInterno.set(null);
  }
}
