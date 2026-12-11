import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export interface DadosDoCadastro { nome: string; email: string; senha: string; }
export interface EmailDoLink { email: string; }
@Injectable({ providedIn: 'root' })
export class ContaPublicaService {
  private readonly http = inject(HttpClient);
  cadastrar(dados: DadosDoCadastro): Observable<void> { return this.http.post('/api/auth/cadastrar', dados).pipe(map(() => undefined)); }
  reenviarConfirmacao(email: string): Observable<void> { return this.http.post('/api/auth/reenviar-confirmacao', { email }).pipe(map(() => undefined)); }
  esqueciASenha(email: string): Observable<void> { return this.http.post('/api/auth/esqueci-a-senha', { email }).pipe(map(() => undefined)); }
  confirmarEmail(token: string): Observable<EmailDoLink> { return this.http.post<EmailDoLink>('/api/auth/confirmar-email', { token }); }
  conferirRedefinicao(token: string): Observable<EmailDoLink> { return this.http.post<EmailDoLink>('/api/auth/redefinir-senha/conferir', { token }); }
  redefinirSenha(token: string, novaSenha: string): Observable<void> { return this.http.post('/api/auth/redefinir-senha', { token, novaSenha }).pipe(map(() => undefined)); }
}
