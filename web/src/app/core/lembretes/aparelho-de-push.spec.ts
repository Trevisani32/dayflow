import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AparelhoDePush } from './aparelho-de-push';
import type { ConfiguracaoDosLembretes, InscricaoDoAparelho } from './lembretes';
import { PREFERENCIAS_PADRAO } from './lembretes';
import { LembretesService } from './lembretes.service';
import { NavegadorDePush } from './navegador-de-push';

const chave = 'BA';
const configuracaoPadrao: ConfiguracaoDosLembretes = {
  chavePublica: chave,
  preferencias: PREFERENCIAS_PADRAO,
  aparelhos: 1,
};

function inscricao(endpoint = 'https://push/atual'): PushSubscription {
  return {
    endpoint,
    options: { applicationServerKey: new Uint8Array([4]).buffer },
    unsubscribe: vi.fn().mockResolvedValue(true),
    toJSON: () => ({ keys: { p256dh: 'publica', auth: 'auth' } }),
  } as unknown as PushSubscription;
}

describe('AparelhoDePush', () => {
  const configuracao = signal<ConfiguracaoDosLembretes | null>(configuracaoPadrao);
  const usuario = signal<{ id: number } | null>({ id: 9 });
  const lembretes = {
    configuracao,
    carregar: vi.fn(),
    conferir: vi.fn(),
    remover: vi.fn(),
    inscrever: vi.fn(),
    testar: vi.fn(),
  };
  const navegador = {
    suporte: vi.fn(),
    permissao: vi.fn(),
    pedirPermissao: vi.fn(),
    pronto: vi.fn(),
    registroAtual: vi.fn(),
    inscricao: vi.fn(),
    inscrever: vi.fn(),
    dados: vi.fn(),
    marca: vi.fn(),
    marcar: vi.fn(),
    desmarcar: vi.fn(),
  };
  const aviso = { mostrar: vi.fn() };
  let aparelho: AparelhoDePush;
  let atual: PushSubscription;

  beforeEach(() => {
    atual = inscricao();
    configuracao.set(configuracaoPadrao);
    usuario.set({ id: 9 });
    vi.clearAllMocks();
    navegador.suporte.mockReturnValue('ok');
    navegador.permissao.mockReturnValue('granted');
    navegador.pedirPermissao.mockResolvedValue('granted');
    navegador.pronto.mockResolvedValue({});
    navegador.registroAtual.mockResolvedValue({});
    navegador.inscricao.mockResolvedValue(atual);
    navegador.inscrever.mockResolvedValue(atual);
    navegador.dados.mockImplementation((valor: PushSubscription): InscricaoDoAparelho => ({
      endpoint: valor.endpoint,
      p256dh: 'publica',
      auth: 'auth',
    }));
    navegador.marca.mockReturnValue('9');
    lembretes.carregar.mockResolvedValue(configuracaoPadrao);
    lembretes.conferir.mockReturnValue(of({ inscrito: true }));
    lembretes.remover.mockReturnValue(of(undefined));
    lembretes.inscrever.mockReturnValue(of(undefined));
    lembretes.testar.mockReturnValue(of({ enviado: true }));
    TestBed.configureTestingModule({
      providers: [
        AparelhoDePush,
        { provide: LembretesService, useValue: lembretes },
        { provide: NavegadorDePush, useValue: navegador },
        { provide: AuthService, useValue: { usuario } },
        { provide: AvisoRapido, useValue: aviso },
      ],
    });
    aparelho = TestBed.inject(AparelhoDePush);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('fica carregando sem L1', async () => {
    configuracao.set(null);
    await aparelho.avaliar();
    expect(aparelho.estado()).toBe('carregando');
  });

  it('fica desativado se a permissão está em default e não há inscrição', async () => {
    navegador.permissao.mockReturnValue('default');
    navegador.inscricao.mockResolvedValue(null);

    await aparelho.avaliar();

    expect(aparelho.estado()).toBe('desativado');
  });

  it('prioriza iPhone fora do app antes de verificar a chave', async () => {
    configuracao.set({ ...configuracaoPadrao, chavePublica: null });
    navegador.suporte.mockReturnValue('iphone-fora-do-app');
    await aparelho.avaliar();
    expect(aparelho.estado()).toBe('instalar-no-iphone');
  });

  it('mostra sem suporte antes da configuração do servidor', async () => {
    navegador.suporte.mockReturnValue('sem-suporte');
    await aparelho.avaliar();
    expect(aparelho.estado()).toBe('sem-suporte');
  });

  it('para com servidor sem chave antes da permissão', async () => {
    configuracao.set({ ...configuracaoPadrao, chavePublica: null });
    navegador.permissao.mockReturnValue('denied');
    await aparelho.avaliar();
    expect(aparelho.estado()).toBe('servidor-sem-chave');
  });

  it('mostra negado antes de esperar o worker', async () => {
    navegador.permissao.mockReturnValue('denied');
    await aparelho.avaliar();
    expect(aparelho.estado()).toBe('negado');
    expect(navegador.pronto).not.toHaveBeenCalled();
  });

  it('mostra instalando quando o worker não está ativo', async () => {
    navegador.pronto.mockResolvedValue(null);
    await aparelho.avaliar();
    expect(aparelho.estado()).toBe('instalando');
  });

  it('fica desativado sem assinatura local', async () => {
    navegador.inscricao.mockResolvedValue(null);
    await aparelho.avaliar();
    expect(aparelho.estado()).toBe('desativado');
  });

  it('fica ativado somente quando L4 confirma', async () => {
    await aparelho.avaliar();
    expect(lembretes.conferir).toHaveBeenCalledWith({ endpoint: atual.endpoint, p256dh: 'publica', auth: 'auth' });
    expect(aparelho.estado()).toBe('ativado');
  });

  it('cancela a assinatura local quando L4 responde falso', async () => {
    lembretes.conferir.mockReturnValue(of({ inscrito: false }));
    await aparelho.avaliar();
    expect(atual.unsubscribe).toHaveBeenCalledOnce();
    expect(navegador.desmarcar).toHaveBeenCalledOnce();
    expect(aparelho.estado()).toBe('desativado');
  });

  it('mantém assinatura e marca quando L4 falha', async () => {
    lembretes.conferir.mockReturnValue(throwError(() => new Error('rede')));
    await aparelho.avaliar();
    expect(atual.unsubscribe).not.toHaveBeenCalled();
    expect(navegador.desmarcar).not.toHaveBeenCalled();
    expect(aparelho.estado()).toBe('desativado');
  });

  it('pede permissão antes de qualquer espera de rede', async () => {
    let liberar!: (valor: NotificationPermission) => void;
    navegador.pedirPermissao.mockReturnValue(new Promise((fim) => (liberar = fim)));
    const ativacao = aparelho.ativar();
    expect(navegador.pedirPermissao).toHaveBeenCalledOnce();
    expect(navegador.pronto).not.toHaveBeenCalled();
    liberar('granted');
    await ativacao;
  });

  it('troca a inscrição antiga em ordem antes de L3', async () => {
    const antiga = inscricao('https://push/antiga');
    const nova = inscricao('https://push/nova');
    const ordem: string[] = [];
    navegador.inscricao.mockResolvedValue(antiga);
    navegador.inscrever.mockImplementation(async () => {
      ordem.push('subscribe');
      return nova;
    });
    lembretes.remover.mockImplementation(() => {
      ordem.push('L5');
      return of(undefined);
    });
    vi.mocked(antiga.unsubscribe).mockImplementation(async () => {
      ordem.push('unsubscribe');
      return true;
    });
    lembretes.inscrever.mockImplementation(() => {
      ordem.push('L3');
      return of(undefined);
    });

    await aparelho.ativar();

    expect(ordem).toEqual(['L5', 'unsubscribe', 'subscribe', 'L3']);
    expect(lembretes.remover).toHaveBeenCalledWith('https://push/antiga');
    expect(lembretes.inscrever).toHaveBeenCalledWith({ endpoint: 'https://push/nova', p256dh: 'publica', auth: 'auth' });
    expect(navegador.marcar).toHaveBeenCalledWith(9);
  });

  it('continua a recriação quando o L5 da assinatura antiga falha', async () => {
    lembretes.remover.mockReturnValue(throwError(() => new Error('fora')));
    await aparelho.ativar();
    expect(navegador.inscrever).toHaveBeenCalledOnce();
    expect(lembretes.inscrever).toHaveBeenCalledOnce();
  });

  it('não assina nem avisa se o worker ainda não está pronto', async () => {
    navegador.pronto.mockResolvedValue(null);
    await aparelho.ativar();
    expect(aparelho.estado()).toBe('instalando');
    expect(navegador.inscrever).not.toHaveBeenCalled();
    expect(aviso.mostrar).not.toHaveBeenCalled();
  });

  it('transforma permissão denied em estado negado', async () => {
    navegador.pedirPermissao.mockResolvedValue('denied');
    await aparelho.ativar();
    expect(aparelho.estado()).toBe('negado');
    expect(aviso.mostrar).not.toHaveBeenCalled();
  });

  it('avisa quando a permissão não é concedida', async () => {
    navegador.pedirPermissao.mockResolvedValue('default');
    await aparelho.ativar();
    expect(aviso.mostrar).toHaveBeenCalledWith('A permissão não foi dada.');
  });

  it('avisa se o navegador não consegue fazer subscribe', async () => {
    navegador.inscrever.mockRejectedValue(new Error('push'));
    await aparelho.ativar();
    expect(aviso.mostrar).toHaveBeenCalledWith('Não foi possível ativar as notificações neste aparelho. Tente de novo.');
  });

  it('desfaz a nova inscrição e usa detail se L3 falha', async () => {
    const nova = inscricao('https://push/nova');
    navegador.inscricao.mockResolvedValue(null);
    navegador.inscrever.mockResolvedValue(nova);
    lembretes.inscrever.mockReturnValue(
      throwError(() => new HttpErrorResponse({ error: { detail: 'Serviço recusou' }, status: 422 })),
    );
    await aparelho.ativar();
    expect(nova.unsubscribe).toHaveBeenCalledOnce();
    expect(navegador.desmarcar).toHaveBeenCalledOnce();
    expect(aviso.mostrar).toHaveBeenCalledWith('Serviço recusou');
  });

  it('impede dois cliques de criar duas inscrições', async () => {
    let liberar!: () => void;
    navegador.inscrever.mockReturnValue(new Promise((fim) => (liberar = () => fim(atual))));
    navegador.inscricao.mockResolvedValue(null);
    const primeiro = aparelho.ativar();
    const segundo = aparelho.ativar();
    liberar();
    await Promise.all([primeiro, segundo]);
    expect(navegador.inscrever).toHaveBeenCalledOnce();
  });

  it('libera ativar depois do sucesso e de cada retorno antecipado', async () => {
    await aparelho.ativar();
    expect(aparelho.enviando()).toBe(false);
    expect(aviso.mostrar).toHaveBeenLastCalledWith('Notificações ativadas neste aparelho.');

    navegador.pedirPermissao.mockResolvedValueOnce('denied');
    await aparelho.ativar();
    expect(aparelho.enviando()).toBe(false);

    navegador.pedirPermissao.mockResolvedValueOnce('default');
    await aparelho.ativar();
    expect(aparelho.enviando()).toBe(false);

    configuracao.set(null);
    await aparelho.ativar();
    expect(aparelho.enviando()).toBe(false);

    configuracao.set(configuracaoPadrao);
    navegador.pronto.mockResolvedValueOnce(null);
    await aparelho.ativar();
    expect(aparelho.enviando()).toBe(false);

    navegador.inscrever.mockRejectedValueOnce(new Error('push'));
    await aparelho.ativar();
    expect(aparelho.enviando()).toBe(false);

    lembretes.inscrever.mockReturnValueOnce(throwError(() => new Error('L3')));
    await aparelho.ativar();
    expect(aparelho.enviando()).toBe(false);
  });

  it('desativa com L5, unsubscribe e desmarca', async () => {
    await aparelho.desativar();
    expect(lembretes.remover).toHaveBeenCalledWith(atual.endpoint);
    expect(atual.unsubscribe).toHaveBeenCalledOnce();
    expect(navegador.desmarcar).toHaveBeenCalledOnce();
    expect(aparelho.estado()).toBe('desativado');
    expect(aparelho.enviando()).toBe(false);
  });

  it('mantém a inscrição, a marca e o estado quando L5 da desativação falha', async () => {
    await aparelho.avaliar();
    lembretes.remover.mockReturnValue(
      throwError(() => new HttpErrorResponse({ error: { detail: 'Não foi possível remover' }, status: 500 })),
    );
    vi.clearAllMocks();
    lembretes.remover.mockReturnValue(
      throwError(() => new HttpErrorResponse({ error: { detail: 'Não foi possível remover' }, status: 500 })),
    );

    await aparelho.desativar();

    expect(aviso.mostrar).toHaveBeenCalledWith('Não foi possível remover');
    expect(atual.unsubscribe).not.toHaveBeenCalled();
    expect(navegador.desmarcar).not.toHaveBeenCalled();
    expect(aparelho.estado()).toBe('ativado');
    expect(aparelho.enviando()).toBe(false);
  });

  it('mostra o resultado positivo e negativo do teste', async () => {
    await aparelho.testar();
    expect(aviso.mostrar).toHaveBeenCalledWith('Notificação de teste enviada.');
    lembretes.testar.mockReturnValue(of({ enviado: false }));
    await aparelho.testar();
    expect(aviso.mostrar).toHaveBeenLastCalledWith('O teste não chegou ao serviço de notificações. Tente de novo.');
  });

  it('mostra o detalhe da API quando o teste falha', async () => {
    lembretes.testar.mockReturnValue(
      throwError(() => new HttpErrorResponse({ error: { detail: 'Limite atingido' }, status: 429 })),
    );
    await aparelho.testar();
    expect(aviso.mostrar).toHaveBeenCalledWith('Limite atingido');
    expect(aparelho.enviando()).toBe(false);
  });

  it('libera testar também sem inscrição e depois de uma resposta bem-sucedida', async () => {
    navegador.inscricao.mockResolvedValueOnce(null);
    await aparelho.testar();
    expect(aparelho.enviando()).toBe(false);

    await aparelho.testar();
    expect(aparelho.enviando()).toBe(false);
  });

  it('não sincroniza sem permissão concedida', async () => {
    navegador.permissao.mockReturnValue('default');
    await aparelho.sincronizar();
    expect(navegador.pronto).not.toHaveBeenCalled();
    expect(lembretes.conferir).not.toHaveBeenCalled();
  });

  it('não consulta APIs de push ao sincronizar sem suporte', async () => {
    navegador.suporte.mockReturnValue('sem-suporte');
    await aparelho.sincronizar();
    navegador.suporte.mockReturnValue('iphone-fora-do-app');
    await aparelho.sincronizar();

    expect(navegador.permissao).not.toHaveBeenCalled();
    expect(navegador.pronto).not.toHaveBeenCalled();
    expect(lembretes.conferir).not.toHaveBeenCalled();
  });

  it('carrega L1 antes de sincronizar quando ainda não há configuração', async () => {
    configuracao.set(null);
    lembretes.carregar.mockResolvedValue(configuracaoPadrao);

    await aparelho.sincronizar();

    expect(lembretes.carregar).toHaveBeenCalledOnce();
    expect(lembretes.conferir).toHaveBeenCalledWith({ endpoint: atual.endpoint, p256dh: 'publica', auth: 'auth' });
  });

  it('não muda nada quando L4 confirma a sincronização', async () => {
    await aparelho.sincronizar();
    expect(lembretes.inscrever).not.toHaveBeenCalled();
    expect(atual.unsubscribe).not.toHaveBeenCalled();
  });

  it('reinscreve a própria marca com a mesma chave sem unsubscribe', async () => {
    lembretes.conferir.mockReturnValue(of({ inscrito: false }));
    await aparelho.sincronizar();
    expect(lembretes.inscrever).toHaveBeenCalledWith({ endpoint: atual.endpoint, p256dh: 'publica', auth: 'auth' });
    expect(atual.unsubscribe).not.toHaveBeenCalled();
    expect(navegador.marcar).toHaveBeenCalledWith(9);
  });

  it('cancela inscrição marcada para outra pessoa ou sem marca', async () => {
    lembretes.conferir.mockReturnValue(of({ inscrito: false }));
    navegador.marca.mockReturnValue('11');
    await aparelho.sincronizar();
    expect(atual.unsubscribe).toHaveBeenCalledOnce();
    expect(navegador.desmarcar).toHaveBeenCalledOnce();
  });

  it('cancela inscrição sem marca da pessoa atual', async () => {
    lembretes.conferir.mockReturnValue(of({ inscrito: false }));
    navegador.marca.mockReturnValue(null);
    await aparelho.sincronizar();
    expect(atual.unsubscribe).toHaveBeenCalledOnce();
    expect(navegador.desmarcar).toHaveBeenCalledOnce();
  });

  it('cancela a marca própria se a chave mudou', async () => {
    lembretes.conferir.mockReturnValue(of({ inscrito: false }));
    configuracao.set({ ...configuracaoPadrao, chavePublica: 'BQ' });
    await aparelho.sincronizar();
    expect(atual.unsubscribe).toHaveBeenCalledOnce();
  });

  it('engole erro de L4 na sincronização sem cancelar nem avisar', async () => {
    lembretes.conferir.mockReturnValue(throwError(() => new Error('rede')));
    await aparelho.sincronizar();
    expect(atual.unsubscribe).not.toHaveBeenCalled();
    expect(lembretes.inscrever).not.toHaveBeenCalled();
    expect(aviso.mostrar).not.toHaveBeenCalled();
  });

  it('não consulta L4 nem mexe na inscrição com o push desligado', async () => {
    configuracao.set({ ...configuracaoPadrao, chavePublica: null });
    await aparelho.sincronizar();
    expect(lembretes.conferir).not.toHaveBeenCalled();
    expect(atual.unsubscribe).not.toHaveBeenCalled();
    expect(navegador.desmarcar).not.toHaveBeenCalled();
    expect(aparelho.estado()).toBe('servidor-sem-chave');
  });

  it('envia ao L3 a assinatura atual e o endpoint antigo na troca', async () => {
    const nova = inscricao('https://push/nova');
    navegador.inscricao.mockResolvedValue(nova);
    await aparelho.trocada('http://a/1');
    expect(lembretes.inscrever).toHaveBeenCalledWith({
      endpoint: 'https://push/nova', p256dh: 'publica', auth: 'auth', substitui: 'http://a/1',
    });
    expect(lembretes.remover).not.toHaveBeenCalled();
    expect(nova.unsubscribe).not.toHaveBeenCalled();
    expect(navegador.marcar).toHaveBeenCalledWith(9);
  });

  it('preserva substitui nulo na troca da assinatura atual', async () => {
    await aparelho.trocada(null);
    expect(lembretes.inscrever).toHaveBeenCalledWith({
      endpoint: atual.endpoint, p256dh: 'publica', auth: 'auth', substitui: null,
    });
  });

  it('remove o endpoint antigo quando não há assinatura atual', async () => {
    navegador.inscricao.mockResolvedValue(null);
    await aparelho.trocada('http://a/1');
    expect(lembretes.remover).toHaveBeenCalledWith('http://a/1');
    expect(navegador.desmarcar).toHaveBeenCalledOnce();
  });

  it('não trata troca sem pessoa ou sem chave', async () => {
    usuario.set(null);
    await aparelho.trocada('http://a/1');
    configuracao.set({ ...configuracaoPadrao, chavePublica: null });
    await aparelho.trocada('http://a/2');
    expect(navegador.registroAtual).not.toHaveBeenCalled();
    expect(lembretes.inscrever).not.toHaveBeenCalled();
  });

  it('impede pedidos duplicados de desativar, testar e tratar troca', async () => {
    const desativacao = new Subject<void>();
    lembretes.remover.mockReturnValue(desativacao);
    const primeiraDesativacao = aparelho.desativar();
    const segundaDesativacao = aparelho.desativar();
    await Promise.resolve();
    await Promise.resolve();
    expect(lembretes.remover).toHaveBeenCalledOnce();
    desativacao.next();
    desativacao.complete();
    await Promise.all([primeiraDesativacao, segundaDesativacao]);

    vi.clearAllMocks();
    const teste = new Subject<{ enviado: boolean }>();
    lembretes.testar.mockReturnValue(teste);
    const primeiroTeste = aparelho.testar();
    const segundoTeste = aparelho.testar();
    await Promise.resolve();
    await Promise.resolve();
    expect(lembretes.testar).toHaveBeenCalledOnce();
    teste.next({ enviado: true });
    teste.complete();
    await Promise.all([primeiroTeste, segundoTeste]);

    vi.clearAllMocks();
    const troca = new Subject<void>();
    lembretes.inscrever.mockReturnValue(troca);
    const primeiraTroca = aparelho.trocada('http://a/1');
    const segundaTroca = aparelho.trocada('http://a/1');
    await Promise.resolve();
    await Promise.resolve();
    expect(lembretes.inscrever).toHaveBeenCalledOnce();
    troca.next();
    troca.complete();
    await Promise.all([primeiraTroca, segundaTroca]);
  });

  it('remove a inscrição antes de sair, mesmo se L5 falha', async () => {
    const ordem: string[] = [];
    lembretes.remover.mockReturnValue(throwError(() => new Error('fora')));
    lembretes.remover.mockImplementation(() => {
      ordem.push('L5');
      return throwError(() => new Error('fora'));
    });
    vi.mocked(atual.unsubscribe).mockImplementation(async () => {
      ordem.push('unsubscribe');
      return true;
    });
    await aparelho.antesDeSair();
    expect(lembretes.remover).toHaveBeenCalledWith(atual.endpoint);
    expect(atual.unsubscribe).toHaveBeenCalledOnce();
    expect(navegador.desmarcar).toHaveBeenCalledOnce();
    expect(navegador.registroAtual).toHaveBeenCalledOnce();
    expect(navegador.pronto).not.toHaveBeenCalled();
    expect(ordem).toEqual(['L5', 'unsubscribe']);
  });

  it('apenas desmarca ao sair quando não há inscrição local', async () => {
    navegador.inscricao.mockResolvedValue(null);
    await aparelho.antesDeSair();
    expect(lembretes.remover).not.toHaveBeenCalled();
    expect(navegador.desmarcar).toHaveBeenCalledOnce();
  });
});
