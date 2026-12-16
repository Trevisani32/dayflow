import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AtividadesService } from '../atividades/atividades.service';
import { dataCivil, somarDias } from '../atividades/prazo';
import { AuthService } from '../auth/auth.service';
import type { Ocorrencia } from '../calendario/evento';
import { EventosService } from '../calendario/eventos.service';
import { EspacosService } from '../espacos/espacos.service';
import type { Meta, RegistroDaMeta } from '../metas/meta';
import { MetasService } from '../metas/metas.service';
import { Relogio } from '../tempo/relogio';
import type { RegistroDeTempo } from '../tempo/tempo';
import { TempoService } from '../tempo/tempo.service';
import { ConcluidasService } from './concluidas.service';
import type { AtividadeConcluida, DiaDoItem, Periodo } from './desempenho';
import { diasDoItem, resumir, tempoPorAtividade } from './resumo';
import { minutosDeReuniao } from './reunioes';
import { metasNoRitmo } from './ritmo';

export type EstadoDoDesempenho = 'vazio' | 'carregando' | 'pronto' | 'erro';

interface DadosDoDesempenho {
  readonly concluidas: readonly AtividadeConcluida[];
  readonly registros: readonly RegistroDeTempo[];
  readonly ocorrencias: readonly Ocorrencia[];
  readonly abertas: readonly import('../atividades/atividade').Atividade[];
  readonly metas: readonly Meta[];
  readonly registrosDasMetas: ReadonlyMap<number, readonly RegistroDaMeta[]>;
}

@Injectable({ providedIn: 'root' })
export class DesempenhoService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly documento = inject(DOCUMENT);
  private readonly relogio = inject(Relogio);
  private readonly espacos = inject(EspacosService);
  private readonly concluidas = inject(ConcluidasService);
  private readonly tempo = inject(TempoService);
  private readonly metasService = inject(MetasService);
  private readonly atividades = inject(AtividadesService);
  private readonly eventos = inject(EventosService);
  private readonly estadoInterno = signal<EstadoDoDesempenho>('vazio');
  private readonly dadosInternos = signal<DadosDoDesempenho | null>(null);
  private readonly acompanhandoInterno = signal(false);
  private pedido = 0;
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private recargaEmVoo = false;
  private recargaDepois = false;
  private assinatura: string | null = null;

  readonly estado = this.estadoInterno.asReadonly();
  readonly dados = this.dadosInternos.asReadonly();
  readonly hoje = computed(() => dataCivil(this.relogio.agora()));
  readonly reunioes = computed(() => {
    const dados = this.dados();
    return dados ? minutosDeReuniao(dados.ocorrencias, dados.registros, new Set(this.espacos.trabalhosAtivos().map((espaco) => espaco.id)), this.relogio.agora().getTime()) : new Map();
  });

  constructor() {
    effect(() => {
      const ativo = this.acompanhandoInterno();
      const assinatura = [this.tempo.versao(), this.atividades.escritas(), this.eventos.escritas(), this.metasService.escritas(), this.hoje(), this.espacos.espacos().map((espaco) => `${espaco.id}:${espaco.arquivado}`).join(',')].join('|');
      if (!ativo) return;
      if (this.assinatura !== null && this.assinatura !== assinatura) untracked(() => this.pedirRecarga());
      this.assinatura = assinatura;
    });
    this.documento.addEventListener('visibilitychange', () => {
      if (this.documento.visibilityState === 'visible' && this.acompanhandoInterno()) this.pedirRecarga();
    });
  }

  acompanhar(): void {
    if (this.acompanhandoInterno()) return;
    this.assinatura = null;
    this.acompanhandoInterno.set(true);
    void this.executarRecarga();
  }

  soltar(): void {
    this.acompanhandoInterno.set(false);
    this.assinatura = null;
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = null;
  }

  pedirRecarga(): void {
    if (!this.acompanhandoInterno()) return;
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      void this.executarRecarga();
    }, 400);
  }

  private async executarRecarga(): Promise<void> {
    if (!this.acompanhandoInterno()) return;
    if (this.recargaEmVoo) { this.recargaDepois = true; return; }
    this.recargaEmVoo = true;
    try { await this.carregar(); }
    finally {
      this.recargaEmVoo = false;
      if (this.recargaDepois) { this.recargaDepois = false; this.pedirRecarga(); }
    }
  }

  async carregar(): Promise<void> {
    const pessoa = this.auth.usuario()?.id;
    const pessoal = this.espacos.pessoal();
    if (!pessoa || !pessoal) return;
    const trabalhos = this.espacos.trabalhosAtivos();
    const ids = [pessoal.id, ...trabalhos.map((espaco) => espaco.id)];
    if (!ids.length) return;
    const hoje = this.hoje();
    const de = somarDias(hoje, -83);
    const pedido = ++this.pedido;
    if (!this.dados()) this.estadoInterno.set('carregando');
    try {
      const pedidos: [Promise<readonly AtividadeConcluida[]>, Promise<readonly RegistroDeTempo[]>, Promise<readonly Ocorrencia[]>, Promise<readonly import('../atividades/atividade').Atividade[]>, Promise<readonly Meta[]>] = [
        this.concluidas.doPeriodo(ids, de, hoje),
        this.tempo.doPeriodo(ids, de, hoje),
        trabalhos.length ? this.carregarEventos(trabalhos.map((espaco) => espaco.id), de, hoje) : Promise.resolve([]),
        trabalhos.length ? this.httpDireto<readonly import('../atividades/atividade').Atividade[]>('/api/atividades', trabalhos.map((espaco) => espaco.id)) : Promise.resolve([]),
        this.httpDireto<readonly Meta[]>('/api/metas', [pessoal.id]),
      ];
      const [concluidas, registros, ocorrencias, abertas, metas] = await Promise.all(pedidos);
      const registrosDasMetas = new Map<number, readonly RegistroDaMeta[]>();
      await Promise.all(metas.filter((meta) => meta.medida === 'NUMERO' && meta.situacao === 'ATIVA' && meta.prazo).map(async (meta) => registrosDasMetas.set(meta.id, await this.metasService.registros(meta.id))));
      if (pedido !== this.pedido || this.auth.usuario()?.id !== pessoa || !this.acompanhandoInterno()) return;
      this.dadosInternos.set({ concluidas, registros, ocorrencias, abertas, metas, registrosDasMetas });
      this.estadoInterno.set('pronto');
    } catch {
      if (pedido === this.pedido && this.auth.usuario()?.id === pessoa && this.acompanhandoInterno()) this.estadoInterno.set('erro');
    }
  }

  dias(espacoId: number): readonly DiaDoItem[] {
    const dados = this.dados();
    return dados ? diasDoItem(this.hoje(), espacoId, dados.concluidas, dados.registros, this.reunioes()) : [];
  }

  resumo(espacoId: number, periodo: Periodo) { return resumir(this.dias(espacoId), periodo); }
  tempoPorAtividade(espacoId: number, periodo: Periodo) {
    const dados = this.dados(); if (!dados) return [];
    const inicio = somarDias(this.hoje(), -periodo * 7 + 1);
    const reunioes = [...(this.reunioes().get(espacoId)?.entries() ?? [])].filter(([data]) => data >= inicio).reduce((soma, [, minutos]) => soma + minutos, 0);
    return tempoPorAtividade(dados.registros.filter((registro) => registro.espacoId === espacoId && registro.dia >= inicio), reunioes);
  }
  metasNoRitmo() {
    const dados = this.dados(); const pessoal = this.espacos.pessoal();
    if (!dados || !pessoal) return [];
    const primeiros = new Map<number, string>();
    for (const [id, registros] of dados.registrosDasMetas) if (registros.length) primeiros.set(id, [...registros].sort((a, b) => a.data.localeCompare(b.data))[0]!.data);
    return metasNoRitmo(dados.metas, primeiros, this.hoje(), pessoal.id);
  }
  registrosRecentes(espacoId: number, periodo: Periodo): readonly RegistroDeTempo[] {
    const dados = this.dados(); if (!dados) return [];
    const inicio = somarDias(this.hoje(), -periodo * 7 + 1);
    return dados.registros.filter((registro) => registro.espacoId === espacoId && registro.dia >= inicio).sort((a, b) => b.dia.localeCompare(a.dia) || b.id - a.id).slice(0, 10);
  }

  private async carregarEventos(ids: readonly number[], de: string, ate: string): Promise<readonly Ocorrencia[]> {
    const meio = somarDias(ate, -41);
    const [antes, depois] = await Promise.all([
      this.httpDireto<readonly Ocorrencia[]>('/api/eventos', ids, de, somarDias(meio, -1)),
      this.httpDireto<readonly Ocorrencia[]>('/api/eventos', ids, meio, ate),
    ]);
    return [...antes, ...depois];
  }

  private httpDireto<T>(url: string, ids: readonly number[], de?: string, ate?: string): Promise<T> {
    let params = ids.reduce((atual, id) => atual.append('espacos', id), new HttpParams());
    if (de) params = params.set('de', de);
    if (ate) params = params.set('ate', ate);
    return firstValueFrom(this.http.get<T>(url, { params }));
  }
}
