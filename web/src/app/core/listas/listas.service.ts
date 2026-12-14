import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { chaveDosIds } from '../calendario/eventos.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { mensagemDoErro } from '../http/erros-http';
import { aplicarMovimentoDoItem, desmarcarTodos } from './ordem-dos-itens';
import { DadosDaLista, Lista, NovaLista } from './lista';

export type EstadoDasListas = 'vazio' | 'carregando' | 'pronto' | 'erro';

@Injectable({ providedIn: 'root' })
export class ListasService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly selecao = inject(SelecaoDeEspaco);
  private readonly avisoRapido = inject(AvisoRapido);
  private readonly listasInternas = signal<readonly Lista[]>([]);
  private readonly estadoInterno = signal<EstadoDasListas>('vazio');
  private readonly idsCarregadosInterno = signal<string | null>(null);
  private idsPedidos: readonly number[] | null = null;
  private versaoLocal = 0;
  private readonly versoes = new Map<number, number>();
  private fila: Promise<void> | null = null;
  private haviaPessoa = false;

  readonly listas: Signal<readonly Lista[]> = this.listasInternas.asReadonly();
  readonly estado: Signal<EstadoDasListas> = this.estadoInterno.asReadonly();
  readonly idsCarregados: Signal<string | null> = this.idsCarregadosInterno.asReadonly();

  constructor() {
    effect(() => {
      const temPessoa = this.auth.usuario() !== null;
      if (this.haviaPessoa && !temPessoa) this.limpar();
      this.haviaPessoa = temPessoa;
    });
  }

  porId(id: number): Lista | null {
    return this.listas().find((lista) => lista.id === id) ?? null;
  }

  carregar(ids: readonly number[]): Promise<void> {
    this.idsPedidos = [...ids];
    if (!this.listas().length) this.estadoInterno.set('carregando');
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) return Promise.resolve();
    return this.enfileirar(async () => {
      const versaoAntes = this.versaoLocal;
      try {
        const listas = await firstValueFrom(
          this.http.get<readonly Lista[]>('/api/listas', { params: this.selecao.paramsDoFiltro(ids) }),
        );
        if (this.auth.usuario()?.id !== usuarioId) return;
        if (versaoAntes !== this.versaoLocal) {
          void this.recarregar();
          return;
        }
        this.listasInternas.set(listas);
        this.idsCarregadosInterno.set(chaveDosIds(ids));
        this.estadoInterno.set('pronto');
      } catch {
        if (this.auth.usuario()?.id === usuarioId) this.estadoInterno.set('erro');
      }
    });
  }

  recarregar(): Promise<void> {
    return this.idsPedidos ? this.carregar(this.idsPedidos) : Promise.resolve();
  }

  obter(id: number): Promise<Lista> {
    return firstValueFrom(this.http.get<Lista>(`/api/listas/${id}`));
  }

  criar(nova: NovaLista): Promise<Lista> {
    this.versaoLocal++;
    return this.enfileirar(async () => {
      const lista = await firstValueFrom(this.http.post<Lista>('/api/listas', nova));
      this.aplicarResposta(lista);
      return lista;
    });
  }

  editar(id: number, dados: DadosDaLista): Promise<Lista> {
    this.versaoLocal++;
    const versao = this.proximaVersao(id);
    return this.enfileirar(async () => {
      try {
        const lista = await firstValueFrom(this.http.put<Lista>(`/api/listas/${id}`, dados));
        if (this.versoes.get(id) === versao) this.aplicarResposta(lista);
        return lista;
      } catch (erro) {
        if (this.versoes.get(id) === versao) void this.recarregar();
        throw erro;
      }
    });
  }

  excluir(id: number): Promise<void> {
    this.versaoLocal++;
    const versao = this.proximaVersao(id);
    return this.enfileirar(async () => {
      try {
        await firstValueFrom(this.http.delete<void>(`/api/listas/${id}`));
        this.listasInternas.update((atuais) => atuais.filter((lista) => lista.id !== id));
        this.versoes.delete(id);
      } catch (erro) {
        if (this.versoes.get(id) === versao) void this.recarregar();
        throw erro;
      }
    });
  }

  adicionarItem(id: number, texto: string): Promise<Lista | null> {
    return this.escreverItem(
      id,
      () => firstValueFrom(this.http.post<Lista>(`/api/listas/${id}/itens`, { texto })),
      null,
      'Não foi possível adicionar o item. Tente novamente.',
    );
  }

  removerItem(id: number, itemId: number): Promise<Lista | null> {
    return this.escreverItem(
      id,
      () => firstValueFrom(this.http.delete<Lista>(`/api/listas/${id}/itens/${itemId}`)),
      null,
      'Não foi possível remover o item. Tente novamente.',
    );
  }

  marcarItem(id: number, itemId: number, feito: boolean): Promise<Lista | null> {
    return this.escreverItem(
      id,
      () => firstValueFrom(this.http.put<Lista>(`/api/listas/${id}/itens/${itemId}`, { feito })),
      (lista) => ({
        ...lista,
        itens: lista.itens.map((item) => (item.id === itemId ? { ...item, feito } : item)),
      }),
      'Não foi possível atualizar a lista. Tente novamente.',
    );
  }

  desmarcarTudo(id: number): Promise<Lista | null> {
    return this.escreverItem(
      id,
      () => firstValueFrom(this.http.post<Lista>(`/api/listas/${id}/desmarcar`, {})),
      desmarcarTodos,
      'Não foi possível desmarcar a lista. Tente novamente.',
    );
  }

  moverItem(id: number, itemId: number, antesDe: number | null): Promise<Lista | null> {
    return this.escreverItem(
      id,
      () =>
        firstValueFrom(
          this.http.post<Lista>(`/api/listas/${id}/itens/${itemId}/mover`, { antesDe }),
        ),
      (lista) => aplicarMovimentoDoItem(lista, itemId, antesDe),
      'Não foi possível mover o item. Tente novamente.',
    );
  }

  limpar(): void {
    this.idsPedidos = null;
    this.versaoLocal++;
    this.versoes.clear();
    this.listasInternas.set([]);
    this.idsCarregadosInterno.set(null);
    this.estadoInterno.set('vazio');
  }

  private escreverItem(
    id: number,
    requisicao: () => Promise<Lista>,
    otimista: ((lista: Lista) => Lista) | null,
    alternativa: string,
  ): Promise<Lista | null> {
    const foto = this.porId(id);
    this.versaoLocal++;
    const versao = this.proximaVersao(id);
    if (foto && otimista) this.substituir(otimista(foto));
    return this.enfileirar(async () => {
      try {
        const lista = await requisicao();
        if (this.versoes.get(id) === versao) this.aplicarResposta(lista);
        return lista;
      } catch (erro) {
        this.avisoRapido.mostrar(mensagemDoErro(erro, alternativa));
        if (foto && otimista && this.versoes.get(id) === versao) this.substituir(foto);
        if (this.versoes.get(id) === versao) void this.recarregar();
        return null;
      }
    });
  }

  private proximaVersao(id: number): number {
    const versao = (this.versoes.get(id) ?? 0) + 1;
    this.versoes.set(id, versao);
    return versao;
  }

  private substituir(lista: Lista): void {
    this.listasInternas.update((atuais) =>
      atuais.map((atual) => (atual.id === lista.id ? lista : atual)),
    );
  }

  private aplicarResposta(lista: Lista): void {
    this.listasInternas.update((atuais) => {
      const indice = atuais.findIndex((atual) => atual.id === lista.id);
      const pertence = !!this.idsPedidos?.includes(lista.espacoId);
      if (indice < 0) return pertence ? [lista, ...atuais] : atuais;
      if (!pertence) return atuais.filter((atual) => atual.id !== lista.id);
      return atuais.map((atual) => (atual.id === lista.id ? lista : atual));
    });
    this.estadoInterno.set('pronto');
  }

  private enfileirar<T>(acao: () => Promise<T>): Promise<T> {
    const proxima = this.fila ? this.fila.then(acao) : acao();
    const liberada = proxima.then(
      () => undefined,
      () => undefined,
    );
    this.fila = liberada;
    void liberada.finally(() => {
      if (this.fila === liberada) this.fila = null;
    });
    return proxima;
  }
}
