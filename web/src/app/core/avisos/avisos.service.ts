import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { chaveDosIds } from '../calendario/eventos.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { mensagemDoErro } from '../http/erros-http';
import { dataCivil } from '../atividades/prazo';
import { Relogio } from '../tempo/relogio';
import { Aviso, DadosDoAviso } from './aviso';
import { vigente } from './datas-do-aviso';

export type EstadoDosAvisos = 'vazio' | 'carregando' | 'pronto' | 'erro';

@Injectable({ providedIn: 'root' })
export class AvisosService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly selecao = inject(SelecaoDeEspaco);
  private readonly avisoRapido = inject(AvisoRapido);
  private readonly relogio = inject(Relogio);
  private readonly avisosInternos = signal<readonly Aviso[]>([]);
  private readonly estadoInterno = signal<EstadoDosAvisos>('vazio');
  private readonly idsCarregadosInterno = signal<string | null>(null);
  private idsPedidos: readonly number[] | null = null;
  private versaoLocal = 0;
  private readonly versoes = new Map<number, number>();
  private fila: Promise<void> | null = null;
  private haviaPessoa = false;

  readonly avisos: Signal<readonly Aviso[]> = this.avisosInternos.asReadonly();
  readonly estado: Signal<EstadoDosAvisos> = this.estadoInterno.asReadonly();
  readonly idsCarregados: Signal<string | null> = this.idsCarregadosInterno.asReadonly();

  constructor() {
    effect(() => {
      const temPessoa = this.auth.usuario() !== null;
      if (this.haviaPessoa && !temPessoa) this.limpar();
      this.haviaPessoa = temPessoa;
    });
  }

  carregar(ids: readonly number[]): Promise<void> {
    this.idsPedidos = [...ids];
    if (!this.avisos().length) this.estadoInterno.set('carregando');
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) return Promise.resolve();
    return this.enfileirar(async () => {
      const versaoAntes = this.versaoLocal;
      try {
        const avisos = await firstValueFrom(
          this.http.get<readonly Aviso[]>('/api/avisos', {
            params: this.selecao.paramsDoFiltro(ids),
          }),
        );
        if (this.auth.usuario()?.id !== usuarioId) return;
        if (versaoAntes !== this.versaoLocal) {
          void this.recarregar();
          return;
        }
        this.avisosInternos.set(avisos);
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

  obter(id: number): Promise<Aviso> {
    return firstValueFrom(this.http.get<Aviso>(`/api/avisos/${id}`));
  }

  criar(dados: DadosDoAviso): Promise<Aviso> {
    this.versaoLocal++;
    return this.enfileirar(async () => {
      const aviso = await firstValueFrom(this.http.post<Aviso>('/api/avisos', dados));
      this.aplicarResposta(aviso);
      return aviso;
    });
  }

  editar(id: number, dados: DadosDoAviso): Promise<Aviso> {
    this.versaoLocal++;
    const versao = this.proximaVersao(id);
    return this.enfileirar(async () => {
      const aviso = await firstValueFrom(this.http.put<Aviso>(`/api/avisos/${id}`, dados));
      if (this.versoes.get(id) === versao) this.aplicarResposta(aviso);
      return aviso;
    });
  }

  fixar(id: number, fixado: boolean): Promise<Aviso | null> {
    const foto = this.porId(id);
    this.versaoLocal++;
    const versao = this.proximaVersao(id);
    if (foto) this.substituir({ ...foto, fixado });
    return this.enfileirar(async () => {
      try {
        const aviso = await firstValueFrom(
          this.http.put<Aviso>(`/api/avisos/${id}/fixado`, { fixado }),
        );
        if (this.versoes.get(id) === versao) this.aplicarResposta(aviso);
        return aviso;
      } catch (erro) {
        this.avisoRapido.mostrar(
          mensagemDoErro(erro, 'Não foi possível atualizar o aviso. Tente novamente.'),
        );
        if (foto && this.versoes.get(id) === versao) this.substituir(foto);
        void this.recarregar();
        return null;
      }
    });
  }

  excluir(id: number): Promise<void> {
    this.versaoLocal++;
    this.proximaVersao(id);
    return this.enfileirar(async () => {
      await firstValueFrom(this.http.delete<void>(`/api/avisos/${id}`));
      this.avisosInternos.update((atuais) => atuais.filter((aviso) => aviso.id !== id));
      this.versoes.delete(id);
    });
  }

  limpar(): void {
    this.idsPedidos = null;
    this.versaoLocal++;
    this.versoes.clear();
    this.avisosInternos.set([]);
    this.idsCarregadosInterno.set(null);
    this.estadoInterno.set('vazio');
  }

  private porId(id: number): Aviso | null {
    return this.avisos().find((aviso) => aviso.id === id) ?? null;
  }

  private proximaVersao(id: number): number {
    const versao = (this.versoes.get(id) ?? 0) + 1;
    this.versoes.set(id, versao);
    return versao;
  }

  private substituir(aviso: Aviso): void {
    this.avisosInternos.update((atuais) =>
      atuais.map((atual) => (atual.id === aviso.id ? aviso : atual)),
    );
  }

  private aplicarResposta(aviso: Aviso): void {
    this.avisosInternos.update((atuais) => {
      const indice = atuais.findIndex((atual) => atual.id === aviso.id);
      const pertence =
        !!this.idsPedidos?.includes(aviso.espacoId) && vigente(aviso, dataCivil(this.relogio.agora()));
      if (indice < 0) return pertence ? [aviso, ...atuais] : atuais;
      if (!pertence) return atuais.filter((atual) => atual.id !== aviso.id);
      return atuais.map((atual) => (atual.id === aviso.id ? aviso : atual));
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
