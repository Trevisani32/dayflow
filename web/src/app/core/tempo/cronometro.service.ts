import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AtividadesService } from '../atividades/atividades.service';
import { AuthService } from '../auth/auth.service';
import { EspacosService } from '../espacos/espacos.service';
import { mensagemDoErro } from '../http/erros-http';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { PaineisDeTempo } from '../../features/tempo/paineis-de-tempo';
import { textoDosMinutos } from './formatos';
import { TempoService } from './tempo.service';
import type { Cronometro, CronometroLongo, EstadoDoCronometro, NovoCronometro, Parada, RegistroDeTempo } from './tempo';

function codigo(erro: unknown): string | null {
  return (erro as { error?: { codigo?: string } })?.error?.codigo ?? null;
}

@Injectable({ providedIn: 'root' })
export class CronometroService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly espacos = inject(EspacosService);
  private readonly aviso = inject(AvisoRapido);
  private readonly tempo = inject(TempoService);
  private readonly paineis = inject(PaineisDeTempo);
  private readonly atividades = inject(AtividadesService);
  private readonly documento = inject(DOCUMENT);
  readonly cronometro = signal<Cronometro | null>(null);
  readonly diferenca = signal(0);
  readonly ocupado = signal(false);
  private pedido = 0;
  private ultimaEscrita = 0;

  constructor() {
    this.documento.addEventListener('visibilitychange', () => {
      if (this.documento.visibilityState === 'visible' && this.auth.usuario()) void this.carregar();
    });
    globalThis.addEventListener('focus', () => { if (this.auth.usuario()) void this.carregar(); });
    effect(() => {
      if (!this.auth.usuario()) { this.pedido++; this.cronometro.set(null); this.diferenca.set(0); }
    });
    effect(() => {
      const escritas = this.atividades.escritas();
      const cronometro = this.cronometro();
      const pessoa = this.auth.usuario();
      if (escritas !== this.ultimaEscrita && pessoa && cronometro?.atividadeId != null) untracked(() => void this.carregar());
      this.ultimaEscrita = escritas;
    });
  }

  async carregar(): Promise<void> {
    const pessoa = this.auth.usuario()?.id;
    if (!pessoa) return;
    const pedido = ++this.pedido;
    try {
      const resposta = await firstValueFrom(this.http.get<EstadoDoCronometro>('/api/tempo/cronometro'));
      if (pedido !== this.pedido || this.auth.usuario()?.id !== pessoa) return;
      this.cronometro.set(resposta.cronometro);
      this.diferenca.set(Date.parse(resposta.agora) - Date.now());
    } catch { /* a pílula não altera a navegação em caso de falha transitória */ }
  }

  decorrido(agoraLocal: number): number {
    const iniciado = this.cronometro()?.iniciadoEm;
    return iniciado ? Math.max(0, agoraLocal + this.diferenca() - Date.parse(iniciado)) : 0;
  }

  async iniciar(espacoId: number | null, atividadeId: number | null): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const estado = await firstValueFrom(this.http.post<EstadoDoCronometro>('/api/tempo/cronometro', { espacoId, atividadeId } satisfies NovoCronometro));
      this.cronometro.set(estado.cronometro);
      this.diferenca.set(Date.parse(estado.agora) - Date.now());
      this.tempo.avisarMudanca();
      const nome = this.nomeDoEspaco(estado.cronometro?.espacoId ?? espacoId);
      this.aviso.mostrar(`Cronômetro ligado em ${nome}.`);
    } catch (erro) {
      if (codigo(erro) === 'CRONOMETRO_LONGO') this.paineis.abrirCorrecao((erro as { error: CronometroLongo }).error);
      else this.aviso.mostrar(mensagemDoErro(erro, 'Não foi possível ligar o cronômetro. Tente novamente.'));
    } finally { this.ocupado.set(false); }
  }

  async parar(): Promise<void> {
    const cronometro = this.cronometro();
    if (!cronometro || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const registro = await firstValueFrom(this.http.post<RegistroDeTempo>('/api/tempo/cronometro/parar', { iniciadoEm: cronometro.iniciadoEm } satisfies Parada));
      this.cronometro.set(null);
      this.tempo.avisarMudanca();
      this.aviso.mostrar(`Tempo registrado: ${textoDosMinutos(registro.minutos)} em ${this.nomeDoEspaco(registro.espacoId)}.`);
    } catch (erro) {
      if (codigo(erro) === 'CRONOMETRO_LONGO') this.paineis.abrirCorrecao((erro as { error: CronometroLongo }).error);
      else if (codigo(erro) === 'SEM_CRONOMETRO') { this.aviso.mostrar('O cronômetro já foi parado.'); await this.carregar(); }
      else this.aviso.mostrar(mensagemDoErro(erro, 'Não foi possível parar o cronômetro. Tente novamente.'));
    } finally { this.ocupado.set(false); }
  }

  async pararCorrigido(corpo: Parada): Promise<RegistroDeTempo> {
    const resposta = await firstValueFrom(this.http.post<RegistroDeTempo>('/api/tempo/cronometro/parar', corpo));
    this.cronometro.set(null); this.tempo.avisarMudanca(); return resposta;
  }

  async descartar(iniciadoEm: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>('/api/tempo/cronometro', { params: new HttpParams().set('iniciadoEm', iniciadoEm) }));
    this.cronometro.set(null); this.tempo.avisarMudanca();
  }

  nomeDoEspaco(id: number | null): string {
    return this.espacos.espacos().find((espaco) => espaco.id === id)?.nome ?? 'este espaço';
  }
}
