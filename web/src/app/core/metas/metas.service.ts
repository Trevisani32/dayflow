import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { chaveDosIds } from '../calendario/eventos.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { mensagemDoErro } from '../http/erros-http';
import type { DadosDaMeta, DadosDoSonho, Meta, MetaComRegistros, NovaMeta, RegistroDaMeta, SituacaoDaMeta, Sonho } from './meta';

export type EstadoDasMetas = 'vazio' | 'carregando' | 'pronto' | 'erro';

@Injectable({ providedIn: 'root' })
export class MetasService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly selecao = inject(SelecaoDeEspaco);
  private readonly avisoRapido = inject(AvisoRapido);
  private readonly metasInternas = signal<readonly Meta[]>([]);
  private readonly sonhosInternos = signal<readonly Sonho[]>([]);
  private readonly estadoInterno = signal<EstadoDasMetas>('vazio');
  private readonly idsCarregadosInterno = signal<string | null>(null);
  private readonly escritasInternas = signal(0);
  private idsPedidos: readonly number[] | null = null;
  private versaoLocal = 0;
  private readonly versoes = new Map<number, number>();
  private readonly versoesDeSonho = new Map<number, number>();
  private fila: Promise<void> | null = null;
  private haviaPessoa = false;

  readonly metas: Signal<readonly Meta[]> = this.metasInternas.asReadonly();
  readonly sonhos: Signal<readonly Sonho[]> = this.sonhosInternos.asReadonly();
  readonly estado: Signal<EstadoDasMetas> = this.estadoInterno.asReadonly();
  readonly idsCarregados: Signal<string | null> = this.idsCarregadosInterno.asReadonly();
  readonly escritas = computed(() => this.escritasInternas());

  constructor() {
    effect(() => {
      const temPessoa = this.auth.usuario() !== null;
      if (this.haviaPessoa && !temPessoa) this.limpar();
      this.haviaPessoa = temPessoa;
    });
  }

  porId(id: number): Meta | null { return this.metas().find((meta) => meta.id === id) ?? null; }
  sonhoPorId(id: number): Sonho | null { return this.sonhos().find((sonho) => sonho.id === id) ?? null; }

  carregar(ids: readonly number[]): Promise<void> {
    this.idsPedidos = [...ids];
    if (!this.metas().length && !this.sonhos().length) this.estadoInterno.set('carregando');
    const pessoa = this.auth.usuario()?.id;
    if (!pessoa) return Promise.resolve();
    return this.enfileirar(async () => {
      const versaoAntes = this.versaoLocal;
      try {
        const resposta = await firstValueFrom(forkJoin({
          metas: this.http.get<readonly Meta[]>('/api/metas', { params: this.selecao.paramsDoFiltro(ids) }),
          sonhos: this.http.get<readonly Sonho[]>('/api/sonhos', { params: this.selecao.paramsDoFiltro(ids) }),
        }));
        if (this.auth.usuario()?.id !== pessoa) return;
        if (versaoAntes !== this.versaoLocal) { void this.recarregar(); return; }
        this.metasInternas.set(resposta.metas);
        this.sonhosInternos.set(resposta.sonhos);
        this.idsCarregadosInterno.set(chaveDosIds(ids));
        this.estadoInterno.set('pronto');
      } catch {
        if (this.auth.usuario()?.id === pessoa) this.estadoInterno.set('erro');
      }
    });
  }

  recarregar(): Promise<void> { return this.idsPedidos ? this.carregar(this.idsPedidos) : Promise.resolve(); }
  obter(id: number): Promise<Meta> { return firstValueFrom(this.http.get<Meta>(`/api/metas/${id}`)); }
  obterSonho(id: number): Promise<Sonho> { return firstValueFrom(this.http.get<Sonho>(`/api/sonhos/${id}`)); }
  registros(id: number): Promise<readonly RegistroDaMeta[]> { return firstValueFrom(this.http.get<readonly RegistroDaMeta[]>(`/api/metas/${id}/registros`)); }

  criar(nova: NovaMeta): Promise<Meta> {
    this.versaoLocal++;
    return this.enfileirar(async () => { const meta = await firstValueFrom(this.http.post<Meta>('/api/metas', nova)); this.aplicarResposta(meta); return meta; });
  }
  editar(id: number, dados: DadosDaMeta): Promise<Meta> {
    this.versaoLocal++; const versao = this.proximaVersao(this.versoes, id);
    return this.enfileirar(async () => {
      try { const meta = await firstValueFrom(this.http.put<Meta>(`/api/metas/${id}`, dados)); if (this.versoes.get(id) === versao) this.aplicarResposta(meta); return meta; }
      catch (erro) { if (this.versoes.get(id) === versao) void this.recarregar(); throw erro; }
    });
  }
  excluir(id: number): Promise<void> {
    this.versaoLocal++; const versao = this.proximaVersao(this.versoes, id);
    return this.enfileirar(async () => {
      try { await firstValueFrom(this.http.delete<void>(`/api/metas/${id}`)); this.metasInternas.update((metas) => metas.filter((meta) => meta.id !== id)); this.versoes.delete(id); this.avisarEscrita(); }
      catch (erro) { if (this.versoes.get(id) === versao) void this.recarregar(); throw erro; }
    });
  }
  criarSonho(dados: DadosDoSonho): Promise<Sonho> {
    this.versaoLocal++;
    return this.enfileirar(async () => { const sonho = await firstValueFrom(this.http.post<Sonho>('/api/sonhos', dados)); this.aplicarSonho(sonho); return sonho; });
  }
  editarSonho(id: number, dados: DadosDoSonho): Promise<Sonho> {
    this.versaoLocal++; const versao = this.proximaVersao(this.versoesDeSonho, id); const anterior = this.sonhoPorId(id);
    return this.enfileirar(async () => {
      try {
        const sonho = await firstValueFrom(this.http.put<Sonho>(`/api/sonhos/${id}`, dados));
        if (this.versoesDeSonho.get(id) === versao) {
          this.aplicarSonho(sonho);
          if (anterior && anterior.espacoId !== sonho.espacoId) this.metasInternas.update((metas) => metas.map((meta) => meta.sonhoId === id ? { ...meta, espacoId: sonho.espacoId } : meta).filter((meta) => this.pertence(meta.espacoId)));
        }
        return sonho;
      } catch (erro) { if (this.versoesDeSonho.get(id) === versao) void this.recarregar(); throw erro; }
    });
  }
  excluirSonho(id: number): Promise<void> {
    this.versaoLocal++; const versao = this.proximaVersao(this.versoesDeSonho, id);
    return this.enfileirar(async () => {
      try {
        await firstValueFrom(this.http.delete<void>(`/api/sonhos/${id}`));
        this.sonhosInternos.update((sonhos) => sonhos.filter((sonho) => sonho.id !== id));
        this.metasInternas.update((metas) => metas.map((meta) => meta.sonhoId === id ? { ...meta, sonhoId: null } : meta));
        this.versoesDeSonho.delete(id);
        this.avisarEscrita();
      } catch (erro) { if (this.versoesDeSonho.get(id) === versao) void this.recarregar(); throw erro; }
    });
  }
  mudarSituacao(id: number, situacao: SituacaoDaMeta): Promise<Meta | null> {
    const foto = this.porId(id); if (foto?.situacao === situacao) return Promise.resolve(foto);
    return this.escreverMeta(id, () => firstValueFrom(this.http.put<Meta>(`/api/metas/${id}/situacao`, { situacao })), foto ? { ...foto, situacao } : null, 'Não foi possível mudar a situação. Tente novamente.');
  }
  marcarEtapa(id: number, etapaId: number, feito: boolean): Promise<Meta | null> {
    const foto = this.porId(id);
    const otimista = foto ? { ...foto, etapas: foto.etapas.map((etapa) => etapa.id === etapaId ? { ...etapa, feito } : etapa) } : null;
    return this.escreverMeta(id, () => firstValueFrom(this.http.put<Meta>(`/api/metas/${id}/etapas/${etapaId}`, { feito })), otimista, 'Não foi possível atualizar a meta. Tente novamente.');
  }
  adicionarEtapa(id: number, texto: string): Promise<Meta | null> { return this.escreverMeta(id, () => firstValueFrom(this.http.post<Meta>(`/api/metas/${id}/etapas`, { texto })), null, 'Não foi possível adicionar a etapa. Tente novamente.'); }
  removerEtapa(id: number, etapaId: number): Promise<Meta | null> { return this.escreverMeta(id, () => firstValueFrom(this.http.delete<Meta>(`/api/metas/${id}/etapas/${etapaId}`)), null, 'Não foi possível remover a etapa. Tente novamente.'); }
  registrar(id: number, data: string, valor: number): Promise<MetaComRegistros | null> { return this.escreverRegistros(id, () => firstValueFrom(this.http.post<MetaComRegistros>(`/api/metas/${id}/registros`, { data, valor })), 'Não foi possível registrar o progresso. Tente novamente.'); }
  removerRegistro(id: number, registroId: number): Promise<MetaComRegistros | null> { return this.escreverRegistros(id, () => firstValueFrom(this.http.delete<MetaComRegistros>(`/api/metas/${id}/registros/${registroId}`)), 'Não foi possível remover o registro. Tente novamente.'); }

  limpar(): void { this.idsPedidos = null; this.versaoLocal++; this.versoes.clear(); this.versoesDeSonho.clear(); this.metasInternas.set([]); this.sonhosInternos.set([]); this.idsCarregadosInterno.set(null); this.estadoInterno.set('vazio'); }

  private escreverMeta(id: number, requisicao: () => Promise<Meta>, otimista: Meta | null, alternativa: string): Promise<Meta | null> {
    const foto = this.porId(id); this.versaoLocal++; const versao = this.proximaVersao(this.versoes, id); if (otimista) this.substituir(otimista);
    return this.enfileirar(async () => {
      try { const meta = await requisicao(); if (this.versoes.get(id) === versao) this.aplicarResposta(meta); return meta; }
      catch (erro) { this.avisoRapido.mostrar(mensagemDoErro(erro, alternativa)); if (foto && otimista && this.versoes.get(id) === versao) this.substituir(foto); if (this.versoes.get(id) === versao) void this.recarregar(); return null; }
    });
  }
  private escreverRegistros(id: number, requisicao: () => Promise<MetaComRegistros>, alternativa: string): Promise<MetaComRegistros | null> {
    this.versaoLocal++; const versao = this.proximaVersao(this.versoes, id);
    return this.enfileirar(async () => { try { const resposta = await requisicao(); if (this.versoes.get(id) === versao) this.aplicarResposta(resposta.meta); return resposta; } catch (erro) { this.avisoRapido.mostrar(mensagemDoErro(erro, alternativa)); if (this.versoes.get(id) === versao) void this.recarregar(); return null; } });
  }
  private proximaVersao(mapa: Map<number, number>, id: number): number { const versao = (mapa.get(id) ?? 0) + 1; mapa.set(id, versao); return versao; }
  private pertence(espacoId: number): boolean { return !!this.idsPedidos?.includes(espacoId); }
  private substituir(meta: Meta): void { this.metasInternas.update((metas) => metas.map((atual) => atual.id === meta.id ? meta : atual)); }
  private aplicarResposta(meta: Meta): void { this.metasInternas.update((metas) => { const indice = metas.findIndex((atual) => atual.id === meta.id); if (indice < 0) return this.pertence(meta.espacoId) ? [...metas, meta] : metas; if (!this.pertence(meta.espacoId)) return metas.filter((atual) => atual.id !== meta.id); return metas.map((atual) => atual.id === meta.id ? meta : atual); }); this.estadoInterno.set('pronto'); this.avisarEscrita(); }
  private aplicarSonho(sonho: Sonho): void { this.sonhosInternos.update((sonhos) => { const indice = sonhos.findIndex((atual) => atual.id === sonho.id); if (indice < 0) return this.pertence(sonho.espacoId) ? [...sonhos, sonho] : sonhos; if (!this.pertence(sonho.espacoId)) return sonhos.filter((atual) => atual.id !== sonho.id); return sonhos.map((atual) => atual.id === sonho.id ? sonho : atual); }); this.estadoInterno.set('pronto'); this.avisarEscrita(); }
  private avisarEscrita(): void { this.escritasInternas.update((quantidade) => quantidade + 1); }
  private enfileirar<T>(acao: () => Promise<T>): Promise<T> { const proxima = this.fila ? this.fila.then(acao) : acao(); const liberada = proxima.then(() => undefined, () => undefined); this.fila = liberada; void liberada.finally(() => { if (this.fila === liberada) this.fila = null; }); return proxima; }
}
