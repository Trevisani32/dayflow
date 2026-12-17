import { Injectable, Signal, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { mensagemDoErro } from '../http/erros-http';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { deBase64Url, mesmosBytes } from './base64url';
import type { EstadoDoAparelho } from './lembretes';
import { LembretesService } from './lembretes.service';
import { NavegadorDePush } from './navegador-de-push';

@Injectable({ providedIn: 'root' })
export class AparelhoDePush {
  private readonly lembretes = inject(LembretesService);
  private readonly navegador = inject(NavegadorDePush);
  private readonly auth = inject(AuthService);
  private readonly aviso = inject(AvisoRapido);
  private readonly estadoInterno = signal<EstadoDoAparelho>('carregando');
  private readonly enviandoInterno = signal(false);

  readonly estado: Signal<EstadoDoAparelho> = this.estadoInterno.asReadonly();
  readonly enviando: Signal<boolean> = this.enviandoInterno.asReadonly();

  async avaliar(): Promise<void> {
    const configuracao = this.lembretes.configuracao();
    if (!configuracao) {
      this.estadoInterno.set('carregando');
      return;
    }
    const suporte = this.navegador.suporte();
    if (suporte === 'iphone-fora-do-app') {
      this.estadoInterno.set('instalar-no-iphone');
      return;
    }
    if (suporte === 'sem-suporte') {
      this.estadoInterno.set('sem-suporte');
      return;
    }
    if (!configuracao.chavePublica) {
      this.estadoInterno.set('servidor-sem-chave');
      return;
    }
    if (this.navegador.permissao() === 'denied') {
      this.estadoInterno.set('negado');
      return;
    }
    const registro = await this.navegador.pronto();
    if (!registro) {
      this.estadoInterno.set('instalando');
      return;
    }
    const inscricao = await this.navegador.inscricao(registro);
    if (!inscricao) {
      this.estadoInterno.set('desativado');
      return;
    }
    try {
      const resposta = await firstValueFrom(this.lembretes.conferir(this.navegador.dados(inscricao)));
      if (resposta.inscrito) {
        this.estadoInterno.set('ativado');
        return;
      }
      await this.cancelar(inscricao);
      this.estadoInterno.set('desativado');
    } catch {
      this.estadoInterno.set('desativado');
    }
  }

  async ativar(): Promise<void> {
    if (this.enviando()) return;
    this.enviandoInterno.set(true);
    try {
      const permissao = await this.navegador.pedirPermissao();
      if (permissao === 'denied') {
        this.estadoInterno.set('negado');
        return;
      }
      if (permissao !== 'granted') {
        this.aviso.mostrar('A permissão não foi dada.');
        return;
      }
      const configuracao = this.lembretes.configuracao();
      const chave = configuracao?.chavePublica;
      if (!chave) {
        this.estadoInterno.set('servidor-sem-chave');
        return;
      }
      const registro = await this.navegador.pronto();
      if (!registro) {
        this.estadoInterno.set('instalando');
        return;
      }
      const antiga = await this.navegador.inscricao(registro);
      if (antiga) {
        await firstValueFrom(this.lembretes.remover(antiga.endpoint)).catch(() => undefined);
        await antiga.unsubscribe().catch(() => false);
      }
      let inscricao: PushSubscription;
      try {
        inscricao = await this.navegador.inscrever(registro, deBase64Url(chave));
      } catch {
        this.aviso.mostrar('Não foi possível ativar as notificações neste aparelho. Tente de novo.');
        return;
      }
      try {
        await firstValueFrom(this.lembretes.inscrever(this.navegador.dados(inscricao)));
      } catch (erro) {
        await inscricao.unsubscribe().catch(() => false);
        this.navegador.desmarcar();
        this.aviso.mostrar(
          mensagemDoErro(erro, 'Não foi possível ativar as notificações neste aparelho. Tente de novo.'),
        );
        return;
      }
      const usuario = this.auth.usuario();
      if (usuario) this.navegador.marcar(usuario.id);
      this.estadoInterno.set('ativado');
      this.aviso.mostrar('Notificações ativadas neste aparelho.');
    } finally {
      this.enviandoInterno.set(false);
    }
  }

  async desativar(): Promise<void> {
    if (this.enviando()) return;
    this.enviandoInterno.set(true);
    try {
      const registro = await this.navegador.registroAtual();
      const inscricao = registro ? await this.navegador.inscricao(registro) : null;
      if (inscricao) await firstValueFrom(this.lembretes.remover(inscricao.endpoint));
      await inscricao?.unsubscribe().catch(() => false);
      this.navegador.desmarcar();
      this.estadoInterno.set('desativado');
      this.aviso.mostrar('Notificações desativadas neste aparelho.');
    } catch (erro) {
      this.aviso.mostrar(mensagemDoErro(erro, 'Não foi possível desativar as notificações. Tente de novo.'));
    } finally {
      this.enviandoInterno.set(false);
    }
  }

  async testar(): Promise<void> {
    if (this.enviando()) return;
    this.enviandoInterno.set(true);
    try {
      const registro = await this.navegador.registroAtual();
      const inscricao = registro ? await this.navegador.inscricao(registro) : null;
      if (!inscricao) return;
      const resposta = await firstValueFrom(this.lembretes.testar(inscricao.endpoint));
      this.aviso.mostrar(
        resposta.enviado
          ? 'Notificação de teste enviada.'
          : 'O teste não chegou ao serviço de notificações. Tente de novo.',
      );
    } catch (erro) {
      this.aviso.mostrar(mensagemDoErro(erro, 'Não foi possível concluir. Tente novamente.'));
    } finally {
      this.enviandoInterno.set(false);
    }
  }

  async sincronizar(): Promise<void> {
    if (this.enviando() || this.navegador.suporte() !== 'ok' || this.navegador.permissao() !== 'granted') {
      return;
    }
    this.enviandoInterno.set(true);
    try {
      const configuracao = this.lembretes.configuracao() ?? (await this.lembretes.carregar());
      if (!configuracao?.chavePublica) {
        this.estadoInterno.set('servidor-sem-chave');
        return;
      }
      const registro = await this.navegador.pronto();
      const inscricao = registro ? await this.navegador.inscricao(registro) : null;
      if (!inscricao) return;
      const resposta = await firstValueFrom(this.lembretes.conferir(this.navegador.dados(inscricao)));
      if (resposta.inscrito) return;
      const usuario = this.auth.usuario();
      if (
        usuario &&
        this.navegador.marca() === String(usuario.id) &&
        mesmosBytes(inscricao.options.applicationServerKey, deBase64Url(configuracao.chavePublica))
      ) {
        await firstValueFrom(this.lembretes.inscrever(this.navegador.dados(inscricao)));
        this.navegador.marcar(usuario.id);
        return;
      }
      await this.cancelar(inscricao);
    } catch {
      return;
    }
    finally {
      this.enviandoInterno.set(false);
    }
  }

  async trocada(enderecoAntigo: string | null): Promise<void> {
    const configuracao = this.lembretes.configuracao();
    const usuario = this.auth.usuario();
    if (this.enviando() || !configuracao?.chavePublica || !usuario) return;
    this.enviandoInterno.set(true);
    try {
      const registro = await this.navegador.registroAtual();
      const inscricao = registro ? await this.navegador.inscricao(registro) : null;
      if (inscricao) {
        await firstValueFrom(
          this.lembretes.inscrever({ ...this.navegador.dados(inscricao), substitui: enderecoAntigo }),
        );
        this.navegador.marcar(usuario.id);
      } else {
        if (enderecoAntigo) await firstValueFrom(this.lembretes.remover(enderecoAntigo)).catch(() => undefined);
        this.navegador.desmarcar();
      }
    } catch {
      return;
    }
    finally {
      this.enviandoInterno.set(false);
    }
  }

  async antesDeSair(): Promise<void> {
    try {
      const registro = await this.navegador.registroAtual();
      const inscricao = registro ? await this.navegador.inscricao(registro) : null;
      if (inscricao) {
        await firstValueFrom(this.lembretes.remover(inscricao.endpoint)).catch(() => undefined);
        await inscricao.unsubscribe().catch(() => false);
      }
    } catch {
      return;
    }
    finally {
      this.navegador.desmarcar();
    }
  }

  private async cancelar(inscricao: PushSubscription): Promise<void> {
    await inscricao.unsubscribe().catch(() => false);
    this.navegador.desmarcar();
  }
}
