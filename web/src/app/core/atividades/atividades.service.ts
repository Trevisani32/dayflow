import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { mensagemDoErro } from '../http/erros-http';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { Relogio } from '../tempo/relogio';
import { Atividade, Coluna, DadosDaAtividade, NovaAtividade } from './atividade';
import { aplicarMovimento } from './ordem';
import { noFeitoRecente } from './prazo';

export type EstadoDasAtividades = 'vazio' | 'carregando' | 'pronto' | 'erro';

@Injectable({ providedIn: 'root' })
export class AtividadesService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly selecao = inject(SelecaoDeEspaco);
  private readonly aviso = inject(AvisoRapido);
  private readonly relogio = inject(Relogio);
  private readonly documento = inject(DOCUMENT);
  private readonly atividadesInternas = signal<readonly Atividade[]>([]);
  private readonly estadoInterno = signal<EstadoDasAtividades>('vazio');
  private readonly escritasInternas = signal(0);
  private idsCarregados: readonly number[] | null = null;
  private versaoLocal = 0;
  private fila: Promise<void> | null = null;
  private haviaPessoa = false;

  readonly atividades: Signal<readonly Atividade[]> = this.atividadesInternas.asReadonly();
  readonly estado: Signal<EstadoDasAtividades> = this.estadoInterno.asReadonly();
  readonly escritas = computed(() => this.escritasInternas());

  constructor() {
    effect(() => {
      const temPessoa = this.auth.usuario() !== null;
      if (this.haviaPessoa && !temPessoa) this.limpar();
      this.haviaPessoa = temPessoa;
    });
    this.documento.addEventListener('visibilitychange', () => {
      if (this.documento.visibilityState === 'visible' && this.estado() === 'pronto') {
        void this.recarregar();
      }
    });
  }

  porId(id: number): Atividade | null {
    return this.atividades().find((atividade) => atividade.id === id) ?? null;
  }

  carregar(ids: readonly number[]): Promise<void> {
    this.idsCarregados = [...ids];
    if (!this.atividades().length) this.estadoInterno.set('carregando');
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) return Promise.resolve();
    return this.enfileirar(async () => {
      const versaoAntes = this.versaoLocal;
      try {
        const atividades = await firstValueFrom(
          this.http.get<readonly Atividade[]>('/api/atividades', {
            params: this.selecao.paramsDoFiltro(ids),
          }),
        );
        if (this.auth.usuario()?.id !== usuarioId) return;
        if (versaoAntes !== this.versaoLocal) {
          void this.recarregar();
          return;
        }
        this.atividadesInternas.set(atividades);
        this.estadoInterno.set('pronto');
      } catch {
        if (this.auth.usuario()?.id === usuarioId) this.estadoInterno.set('erro');
      }
    });
  }

  recarregar(): Promise<void> {
    return this.idsCarregados ? this.carregar(this.idsCarregados) : Promise.resolve();
  }

  obter(id: number): Promise<Atividade> {
    return firstValueFrom(this.http.get<Atividade>(`/api/atividades/${id}`));
  }

  criar(nova: NovaAtividade): Promise<Atividade> {
    this.versaoLocal++;
    return this.enfileirar(async () => {
      const atividade = await firstValueFrom(this.http.post<Atividade>('/api/atividades', nova));
      this.aplicarResposta(atividade);
      return atividade;
    });
  }

  editar(id: number, dados: DadosDaAtividade): Promise<Atividade> {
    this.versaoLocal++;
    return this.enfileirar(async () => {
      const atividade = await firstValueFrom(
        this.http.put<Atividade>(`/api/atividades/${id}`, dados),
      );
      this.aplicarResposta(atividade);
      return atividade;
    });
  }

  trocarEspaco(id: number, espacoId: number): Promise<Atividade> {
    this.versaoLocal++;
    return this.enfileirar(async () => {
      const atividade = await firstValueFrom(
        this.http.put<Atividade>(`/api/atividades/${id}/espaco`, { espacoId }),
      );
      this.aplicarResposta(atividade);
      return atividade;
    });
  }

  excluir(id: number): Promise<void> {
    this.versaoLocal++;
    return this.enfileirar(async () => {
      await firstValueFrom(this.http.delete<void>(`/api/atividades/${id}`));
      this.atividadesInternas.update((atuais) => atuais.filter((atividade) => atividade.id !== id));
      this.escritasInternas.update((quantidade) => quantidade + 1);
    });
  }

  adicionarItem(id: number, texto: string): Promise<Atividade> {
    this.versaoLocal++;
    return this.enfileirar(async () => {
      const atividade = await firstValueFrom(
        this.http.post<Atividade>(`/api/atividades/${id}/itens`, { texto }),
      );
      this.aplicarResposta(atividade);
      return atividade;
    });
  }

  removerItem(id: number, itemId: number): Promise<Atividade> {
    this.versaoLocal++;
    return this.enfileirar(async () => {
      const atividade = await firstValueFrom(
        this.http.delete<Atividade>(`/api/atividades/${id}/itens/${itemId}`),
      );
      this.aplicarResposta(atividade);
      return atividade;
    });
  }

  marcarItem(id: number, itemId: number, feito: boolean): Promise<Atividade | null> {
    const foto = this.atividades();
    const versao = ++this.versaoLocal;
    this.atividadesInternas.update((atuais) =>
      atuais.map((atividade) =>
        atividade.id === id
          ? {
              ...atividade,
              itens: atividade.itens.map((item) =>
                item.id === itemId ? { ...item, feito } : item,
              ),
            }
          : atividade,
      ),
    );
    return this.enfileirar(async () => {
      try {
        const atividade = await firstValueFrom(
          this.http.put<Atividade>(`/api/atividades/${id}/itens/${itemId}`, { feito }),
        );
        this.aplicarResposta(atividade);
        return atividade;
      } catch (erro) {
        this.aviso.mostrar(
          mensagemDoErro(erro, 'Não foi possível atualizar a checklist. Tente novamente.'),
        );
        if (this.versaoLocal === versao) this.atividadesInternas.set(foto);
        void this.recarregar();
        return null;
      }
    });
  }

  mover(id: number, coluna: Coluna, antesDe: number | null): Promise<Atividade | null> {
    const foto = this.atividades();
    const versao = ++this.versaoLocal;
    this.atividadesInternas.set(aplicarMovimento(foto, id, coluna, antesDe, this.relogio.agora()));
    return this.enfileirar(async () => {
      try {
        const atividade = await firstValueFrom(
          this.http.post<Atividade>(`/api/atividades/${id}/mover`, { coluna, antesDe }),
        );
        this.aplicarResposta(atividade);
        if (this.pertenceAoQuadro(atividade)) {
          this.atividadesInternas.update((atuais) =>
            aplicarMovimento(atuais, id, coluna, antesDe, this.relogio.agora()),
          );
        }
        return atividade;
      } catch (erro) {
        this.aviso.mostrar(
          mensagemDoErro(erro, 'Não foi possível mover a atividade. Tente novamente.'),
        );
        if (this.versaoLocal === versao) this.atividadesInternas.set(foto);
        void this.recarregar();
        return null;
      }
    });
  }

  limpar(): void {
    this.idsCarregados = null;
    this.versaoLocal++;
    this.atividadesInternas.set([]);
    this.estadoInterno.set('vazio');
  }

  private pertenceAoQuadro(atividade: Atividade): boolean {
    return (
      !!this.idsCarregados?.includes(atividade.espacoId) &&
      (atividade.coluna !== 'FEITO' || noFeitoRecente(atividade.concluidaEm, this.relogio.agora()))
    );
  }

  private aplicarResposta(atividade: Atividade): void {
    this.atividadesInternas.update((atuais) => {
      const indice = atuais.findIndex((atual) => atual.id === atividade.id);
      const pertence = this.pertenceAoQuadro(atividade);
      if (indice < 0) return pertence ? [...atuais, atividade] : atuais;
      if (!pertence) return atuais.filter((atual) => atual.id !== atividade.id);
      return atuais.map((atual) => (atual.id === atividade.id ? atividade : atual));
    });
    this.estadoInterno.set('pronto');
    this.escritasInternas.update((quantidade) => quantidade + 1);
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
