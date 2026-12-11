import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { debounceTime, firstValueFrom, Subject } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { EspacosService } from '../espacos/espacos.service';
import { APARENCIA_PADRAO, Aparencia } from './aparencia';
import { reduzirParaJpeg } from './reducao-de-imagem';
import { atributosDaAparencia, variaveisDaAparencia } from './variaveis';

interface CacheDaAparencia {
  readonly usuarioId: number;
  readonly aparencia: Aparencia;
  readonly pendente: boolean;
  readonly variaveis: Record<string, string>;
}

@Injectable({ providedIn: 'root' })
export class AparenciaService {
  private readonly http = inject(HttpClient);
  private readonly documento = inject(DOCUMENT);
  private readonly auth = inject(AuthService);
  private readonly espacos = inject(EspacosService);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly aviso = inject(AvisoRapido);
  private readonly mudancas = new Subject<void>();
  private readonly escuroNoSistema = signal(false);
  private urlAnterior: string | null = null;
  private versao = 0;
  private versaoConfirmada = 0;
  private gravacaoEmAndamento = false;
  private readonly filaDeGravacao: (() => void)[] = [];

  readonly aparencia = signal<Aparencia>(this.cache()?.aparencia ?? APARENCIA_PADRAO);
  readonly imagemUrl = signal<string | null>(null);
  readonly enviandoImagem = signal(false);

  constructor() {
    this.breakpoints
      .observe('(prefers-color-scheme: dark)')
      .subscribe((resultado) => this.escuroNoSistema.set(resultado.matches));
    effect(() => this.aplicarNoDocumento());
    this.mudancas
      .pipe(
        debounceTime(400),
      )
      .subscribe(() => void this.enfileirar(() => this.gravarAparencia()));
  }

  async carregar(): Promise<void> {
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) return;
    const cache = this.cache();
    if (cache?.pendente && cache.usuarioId === usuarioId) {
      try {
        const resposta = await firstValueFrom(
          this.http.put<Aparencia>('/api/aparencia', this.corpo(cache.aparencia)),
        );
        this.aplicarResposta(resposta, false);
        return;
      } catch {
        this.gravarCache(false, cache.aparencia);
      }
    }
    try {
      this.aplicarResposta(await firstValueFrom(this.http.get<Aparencia>('/api/aparencia')), false);
    } catch {
      return;
    }
  }

  alterar(
    parcial: Partial<Pick<Aparencia, 'tema' | 'destaque' | 'fonte' | 'cantos' | 'fundo' | 'veu'>>,
  ): void {
    const proxima = { ...this.aparencia(), ...parcial };
    const mudar = () => this.aparencia.set(proxima);
    this.comTransicao(mudar);
    this.versao += 1;
    this.gravarCache(true, proxima);
    this.mudancas.next();
  }

  alternarTema(botao?: HTMLElement): void {
    const tema = this.escuroEfetivo() ? 'claro' : 'escuro';
    if (!botao) {
      this.alterar({ tema });
      return;
    }
    this.alterarComOrigem({ tema }, botao);
  }

  restaurarPadrao(): void {
    this.alterar({
      tema: APARENCIA_PADRAO.tema,
      destaque: APARENCIA_PADRAO.destaque,
      fonte: APARENCIA_PADRAO.fonte,
      cantos: APARENCIA_PADRAO.cantos,
      fundo: APARENCIA_PADRAO.fundo,
      veu: APARENCIA_PADRAO.veu,
    });
    this.aviso.mostrar('Aparência restaurada.');
  }

  async enviarImagem(arquivo: File): Promise<void> {
    this.enviandoImagem.set(true);
    try {
      const jpeg = await reduzirParaJpeg(arquivo);
      const dados = new FormData();
      dados.append('arquivo', jpeg, 'fundo.jpg');
      await this.enfileirar(
        () =>
          new Promise<void>((resolver, rejeitar) =>
            this.http.post<Aparencia>('/api/aparencia/fundo', dados).subscribe({
              next: (resposta) => {
                this.aplicarRespostaDaImagem(resposta);
                resolver();
              },
              error: rejeitar,
            }),
          ),
      );
      this.aviso.mostrar('Imagem de fundo aplicada.');
    } catch (erro) {
      this.aviso.mostrar(this.mensagemDaImagem(erro));
    } finally {
      this.enviandoImagem.set(false);
    }
  }

  async removerImagem(): Promise<void> {
    try {
      await this.enfileirar(
        () =>
          new Promise<void>((resolver, rejeitar) =>
            this.http.delete<Aparencia>('/api/aparencia/fundo').subscribe({
              next: (resposta) => {
                this.aplicarRespostaDaImagem(resposta);
                resolver();
              },
              error: rejeitar,
            }),
          ),
      );
      this.aviso.mostrar('Imagem removida.');
    } catch {
      this.aviso.mostrar('Não foi possível remover a imagem.');
    }
  }

  private aplicarResposta(resposta: Aparencia, pendente: boolean): void {
    this.aparencia.set(resposta);
    this.gravarCache(pendente, resposta);
    if (resposta.imagem) {
      this.buscarImagem(resposta.imagem.chave);
    } else {
      this.revogarImagem();
    }
  }

  private buscarImagem(chave: string): void {
    this.http.get(`/api/aparencia/fundo/${chave}`, { responseType: 'blob' }).subscribe({
      next: (imagem) => {
        this.revogarImagem();
        this.urlAnterior = URL.createObjectURL(imagem);
        this.imagemUrl.set(this.urlAnterior);
      },
      error: () => this.revogarImagem(),
    });
  }

  private aplicarNoDocumento(): void {
    const raiz = this.documento.documentElement;
    const aparencia = this.aparencia();
    const cores = {
      pessoal: this.espacos.pessoal()?.cor ?? '#7c5cff',
      trabalho: this.espacos.trabalhosAtivos()[0]?.cor ?? '#0f9b8e',
    };
    const atributos = atributosDaAparencia(aparencia, this.escuroNoSistema(), !!this.imagemUrl());
    for (const [nome, valor] of Object.entries(atributos)) {
      if (valor === null) raiz.removeAttribute(nome);
      else raiz.setAttribute(nome, valor);
    }
    for (const [nome, valor] of Object.entries(variaveisDaAparencia(aparencia, cores))) {
      raiz.style.setProperty(nome, valor);
    }
    raiz.style.setProperty('--img', this.imagemUrl() ? `url("${this.imagemUrl()}")` : 'none');
    const fundo = atributos['data-esc'] === 'dark' ? '#0d0e12' : '#f3f2ee';
    this.documento
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => (meta.content = fundo));
  }

  private alterarComOrigem(parcial: Partial<Aparencia>, botao: HTMLElement): void {
    const proxima = { ...this.aparencia(), ...parcial };
    const mudar = () => this.aparencia.set(proxima);
    const documentoComTransicao = this.documento as Document & {
      startViewTransition?: (callback: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    };
    if (
      !documentoComTransicao.startViewTransition ||
      this.breakpoints.isMatched('(prefers-reduced-motion: reduce)')
    ) {
      mudar();
    } else {
      const caixa = botao.getBoundingClientRect();
      const x = caixa.left + caixa.width / 2;
      const y = caixa.top + caixa.height / 2;
      const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      this.documento.documentElement.classList.add('vt-tema');
      const transicao = documentoComTransicao.startViewTransition(mudar);
      void transicao.ready
        .then(() =>
          this.documento.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
            {
              duration: 600,
              easing: 'cubic-bezier(.2,.8,.2,1)',
              pseudoElement: '::view-transition-new(root)',
            },
          ),
        )
        .catch(() => undefined);
      void transicao.finished.finally(() =>
        this.documento.documentElement.classList.remove('vt-tema'),
      );
    }
    this.versao += 1;
    this.gravarCache(true, proxima);
    this.mudancas.next();
  }

  private enfileirar<T>(gravacao: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolver, rejeitar) => {
      this.filaDeGravacao.push(() => {
        let resultado: Promise<T>;
        try {
          resultado = gravacao();
        } catch (erro) {
          rejeitar(erro);
          this.finalizarGravacao();
          return;
        }
        void resultado.then(resolver, rejeitar).finally(() => this.finalizarGravacao());
      });
      this.executarProximaGravacao();
    });
  }

  private executarProximaGravacao(): void {
    if (this.gravacaoEmAndamento) return;
    const proxima = this.filaDeGravacao.shift();
    if (!proxima) return;
    this.gravacaoEmAndamento = true;
    proxima();
  }

  private finalizarGravacao(): void {
    this.gravacaoEmAndamento = false;
    this.executarProximaGravacao();
  }

  private async gravarAparencia(): Promise<void> {
    if (this.versaoConfirmada === this.versao) return;
    const versaoEnviada = this.versao;
    await new Promise<void>((resolver) =>
      this.http.put<Aparencia>('/api/aparencia', this.corpo(this.aparencia())).subscribe({
        next: (resposta) => {
          this.versaoConfirmada = versaoEnviada;
          if (versaoEnviada === this.versao) {
            this.aplicarResposta(resposta, false);
          } else {
            this.gravarCache(true, this.aparencia());
          }
          resolver();
        },
        error: () => {
          this.aviso.mostrar('Não foi possível salvar a aparência. Tente de novo.');
          resolver();
        },
      }),
    );
  }

  private aplicarRespostaDaImagem(resposta: Aparencia): void {
    if (this.versaoConfirmada === this.versao) {
      this.aplicarResposta(resposta, false);
      return;
    }
    this.aplicarResposta(
      { ...this.aparencia(), fundo: resposta.fundo, imagem: resposta.imagem },
      true,
    );
  }

  private comTransicao(mudar: () => void): void {
    const documentoComTransicao = this.documento as Document & {
      startViewTransition?: (callback: () => void) => unknown;
    };
    if (
      documentoComTransicao.startViewTransition &&
      !this.breakpoints.isMatched('(prefers-reduced-motion: reduce)')
    ) {
      documentoComTransicao.startViewTransition(mudar);
    } else {
      mudar();
    }
  }

  private escuroEfetivo(): boolean {
    return (
      atributosDaAparencia(this.aparencia(), this.escuroNoSistema(), !!this.imagemUrl())[
        'data-esc'
      ] === 'dark'
    );
  }

  private corpo(aparencia: Aparencia) {
    return {
      tema: aparencia.tema,
      destaque: aparencia.destaque,
      fonte: aparencia.fonte,
      cantos: aparencia.cantos,
      fundo: aparencia.fundo,
      veu: aparencia.veu,
    };
  }

  private gravarCache(pendente: boolean, aparencia: Aparencia): void {
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) return;
    try {
      const cores = {
        pessoal: this.espacos.pessoal()?.cor ?? '#7c5cff',
        trabalho: this.espacos.trabalhosAtivos()[0]?.cor ?? '#0f9b8e',
      };
      const cache: CacheDaAparencia = {
        usuarioId,
        aparencia,
        pendente,
        variaveis: variaveisDaAparencia(aparencia, cores),
      };
      localStorage.setItem('dayflow:aparencia', JSON.stringify(cache));
    } catch {
      return;
    }
  }

  private cache(): CacheDaAparencia | null {
    try {
      const valor = localStorage.getItem('dayflow:aparencia');
      return valor ? (JSON.parse(valor) as CacheDaAparencia) : null;
    } catch {
      return null;
    }
  }

  private revogarImagem(): void {
    if (this.urlAnterior) URL.revokeObjectURL(this.urlAnterior);
    this.urlAnterior = null;
    this.imagemUrl.set(null);
  }

  private mensagemDaImagem(erro: unknown): string {
    if (erro instanceof HttpErrorResponse) {
      if (erro.status === 413) return 'A imagem pode ter no máximo 2 MB.';
      if (erro.status === 400 && typeof erro.error?.detail === 'string') return erro.error.detail;
      return 'Não foi possível enviar a imagem. Tente de novo.';
    }
    return erro instanceof Error
      ? erro.message
      : 'Não foi possível enviar a imagem. Tente de novo.';
  }
}
