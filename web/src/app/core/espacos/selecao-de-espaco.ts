import { HttpParams } from '@angular/common/http';
import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { EspacosService } from './espacos.service';

export type Selecao =
  | { readonly tipo: 'tudo' }
  | { readonly tipo: 'pessoal' }
  | { readonly tipo: 'trabalhos' }
  | { readonly tipo: 'trabalho'; readonly id: number };

@Injectable({ providedIn: 'root' })
export class SelecaoDeEspaco {
  private readonly auth = inject(AuthService);
  private readonly espacos = inject(EspacosService);
  private readonly escolhida = signal<{
    readonly usuarioId: number;
    readonly valor: Selecao;
  } | null>(null);

  readonly selecao: Signal<Selecao> = computed(() => {
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) {
      return { tipo: 'tudo' };
    }
    const escolhida = this.escolhida();
    if (escolhida?.usuarioId === usuarioId) {
      return this.normalizar(escolhida.valor);
    }
    return this.normalizar(this.ler(usuarioId));
  });

  readonly idsSelecionados: Signal<readonly number[] | null> = computed(() => {
    if (this.espacos.estado() !== 'pronto') {
      return null;
    }
    const selecao = this.selecao();
    if (selecao.tipo === 'tudo') {
      return this.espacos.ativos().map((espaco) => espaco.id);
    }
    if (selecao.tipo === 'pessoal') {
      return this.espacos.pessoal() ? [this.espacos.pessoal()!.id] : null;
    }
    if (selecao.tipo === 'trabalhos') {
      return this.espacos.trabalhosAtivos().map((espaco) => espaco.id);
    }
    return this.espacos.trabalhosAtivos().some((espaco) => espaco.id === selecao.id)
      ? [selecao.id]
      : null;
  });

  readonly rotulo = computed(() => {
    const selecao = this.selecao();
    if (selecao.tipo === 'tudo') return 'todos os espaços';
    if (selecao.tipo === 'pessoal') return 'Pessoal';
    if (selecao.tipo === 'trabalhos') return 'todos os trabalhos';
    return (
      this.espacos.trabalhosAtivos().find((espaco) => espaco.id === selecao.id)?.nome ??
      'todos os trabalhos'
    );
  });

  readonly espacoPadraoParaNovo = computed(() => {
    if (this.espacos.estado() !== 'pronto') {
      return null;
    }
    const selecao = this.selecao();
    if (selecao.tipo === 'trabalho') return selecao.id;
    if (selecao.tipo === 'trabalhos') return this.espacos.trabalhosAtivos()[0]?.id ?? null;
    return this.espacos.pessoal()?.id ?? null;
  });

  selecionar(selecao: Selecao): void {
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) {
      return;
    }
    const valor = this.normalizar(selecao);
    this.escolhida.set({ usuarioId, valor });
    try {
      localStorage.setItem(`dayflow:espaco:${usuarioId}`, this.serializar(valor));
    } catch {
      return;
    }
  }

  paramsDoFiltro(ids: readonly number[]): HttpParams {
    if (!ids.length) {
      throw new Error('Um filtro precisa de espaço.');
    }
    return ids.reduce((params, id) => params.append('espacos', id), new HttpParams());
  }

  private ler(usuarioId: number): Selecao {
    try {
      const valor = localStorage.getItem(`dayflow:espaco:${usuarioId}`);
      if (valor === 'pessoal') return { tipo: 'pessoal' };
      if (valor === 'trabalhos') return { tipo: 'trabalhos' };
      if (valor?.startsWith('trabalho:')) {
        const id = Number(valor.slice('trabalho:'.length));
        return Number.isInteger(id) ? { tipo: 'trabalho', id } : { tipo: 'tudo' };
      }
    } catch {
      return { tipo: 'tudo' };
    }
    return { tipo: 'tudo' };
  }

  private normalizar(selecao: Selecao): Selecao {
    const trabalhos = this.espacos.trabalhosAtivos();
    if (selecao.tipo === 'trabalho' && !trabalhos.some((trabalho) => trabalho.id === selecao.id)) {
      return trabalhos.length ? { tipo: 'trabalhos' } : { tipo: 'tudo' };
    }
    if (selecao.tipo === 'trabalhos' && !trabalhos.length) {
      return { tipo: 'tudo' };
    }
    return selecao;
  }

  private serializar(selecao: Selecao): string {
    return selecao.tipo === 'trabalho' ? `trabalho:${selecao.id}` : selecao.tipo;
  }
}
