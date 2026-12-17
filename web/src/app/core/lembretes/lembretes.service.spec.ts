import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import type { ConfiguracaoDosLembretes, PreferenciasDeLembrete } from './lembretes';
import { PREFERENCIAS_PADRAO } from './lembretes';
import { LembretesService } from './lembretes.service';

function configuracao(parcial: Partial<ConfiguracaoDosLembretes> = {}): ConfiguracaoDosLembretes {
  return {
    chavePublica: 'B'.repeat(87),
    preferencias: { ...PREFERENCIAS_PADRAO },
    aparelhos: 2,
    ...parcial,
  };
}

describe('LembretesService', () => {
  const aviso = { mostrar: vi.fn() };
  let http: HttpTestingController;
  let service: LembretesService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AvisoRapido, useValue: aviso },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(LembretesService);
    aviso.mostrar.mockReset();
  });

  afterEach(() => {
    http.match(() => true).forEach((pedido) => pedido.flush({}));
    http.verify();
    TestBed.resetTestingModule();
  });

  async function carregar(valor = configuracao()): Promise<void> {
    const pedido = service.carregar();
    http.expectOne('/api/lembretes').flush(valor);
    await pedido;
  }

  it('guarda a configuração recebida', async () => {
    const esperado = configuracao({ aparelhos: 4 });
    await carregar(esperado);

    expect(service.configuracao()).toEqual(esperado);
    expect(service.erro()).toBe(false);
  });

  it('descarta uma resposta antiga do L1', async () => {
    const primeira = service.carregar();
    const antiga = http.expectOne('/api/lembretes');
    const segunda = service.carregar();
    const nova = http.expectOne('/api/lembretes');
    nova.flush(configuracao({ aparelhos: 7 }));
    antiga.flush(configuracao({ aparelhos: 1 }));
    await Promise.all([primeira, segunda]);

    expect(service.configuracao()?.aparelhos).toBe(7);
  });

  it('marca erro quando o L1 falha', async () => {
    const pedido = service.carregar();
    http.expectOne('/api/lembretes').flush(null, { status: 500, statusText: 'erro' });
    await pedido;

    expect(service.erro()).toBe(true);
    expect(service.configuracao()).toBeNull();
  });

  it('aplica a preferência imediatamente e envia o objeto inteiro', async () => {
    await carregar();
    service.mudar({ eventos: false });

    expect(service.configuracao()?.preferencias.eventos).toBe(false);
    const pedido = http.expectOne('/api/lembretes/preferencias');
    expect(pedido.request.body).toEqual({ ...PREFERENCIAS_PADRAO, eventos: false });
    pedido.flush({ ...PREFERENCIAS_PADRAO, eventos: false });
  });

  it('serializa mudanças durante um PUT em uma única gravação final', async () => {
    await carregar();
    service.mudar({ eventos: false });
    const primeiro = http.expectOne('/api/lembretes/preferencias');
    service.mudar({ contas: false });
    service.mudar({ resumo: false });
    http.expectNone('/api/lembretes/preferencias');
    primeiro.flush({ ...PREFERENCIAS_PADRAO, eventos: false });
    const final = http.expectOne('/api/lembretes/preferencias');

    expect(final.request.body).toEqual({
      ...PREFERENCIAS_PADRAO,
      eventos: false,
      contas: false,
      resumo: false,
    });
    final.flush(final.request.body as PreferenciasDeLembrete);
  });

  it('volta ao confirmado e avisa se o PUT falha', async () => {
    await carregar();
    service.mudar({ eventos: false });
    http
      .expectOne('/api/lembretes/preferencias')
      .flush({ detail: 'indisponível' }, { status: 500, statusText: 'erro' });

    expect(service.configuracao()?.preferencias).toEqual(PREFERENCIAS_PADRAO);
    expect(aviso.mostrar).toHaveBeenCalledWith('Não foi possível salvar as notificações. Tente de novo.');
  });

  it('libera uma nova gravação depois que o PUT falha', async () => {
    await carregar();
    service.mudar({ eventos: false });
    http
      .expectOne('/api/lembretes/preferencias')
      .flush(null, { status: 500, statusText: 'erro' });

    expect(service.salvando()).toBe(false);
    service.mudar({ contas: false });
    const proximo = http.expectOne('/api/lembretes/preferencias');
    expect(proximo.request.body).toEqual({ ...PREFERENCIAS_PADRAO, contas: false });
    proximo.flush(proximo.request.body as PreferenciasDeLembrete);
  });

  it('descarta a mudança pendente e volta ao confirmado quando o PUT falha', async () => {
    await carregar();
    service.mudar({ eventos: false });
    const pedido = http.expectOne('/api/lembretes/preferencias');
    service.mudar({ contas: false });
    pedido.flush(null, { status: 500, statusText: 'erro' });

    expect(service.configuracao()?.preferencias).toEqual(PREFERENCIAS_PADRAO);
    expect(service.salvando()).toBe(false);
    http.expectNone('/api/lembretes/preferencias');
  });

  it('relê o L1 após inscrever e atualiza somente o contador', async () => {
    await carregar();
    service.mudar({ eventos: false });
    const put = http.expectOne('/api/lembretes/preferencias');
    service.inscrever({ endpoint: 'https://push/1', p256dh: 'p', auth: 'a' }).subscribe();
    http.expectOne('/api/lembretes/aparelhos').flush(null);
    const leitura = http.expectOne('/api/lembretes');
    leitura.flush(configuracao({ aparelhos: 5, preferencias: PREFERENCIAS_PADRAO }));
    expect(service.configuracao()).toMatchObject({ aparelhos: 5, preferencias: { eventos: false } });
    put.flush({ ...PREFERENCIAS_PADRAO, eventos: false });

    expect(service.configuracao()).toMatchObject({ aparelhos: 5, preferencias: { eventos: false } });
  });

  it('não subtrai localmente ao remover um aparelho desconhecido', async () => {
    await carregar(configuracao({ aparelhos: 3 }));
    service.remover('https://push/desconhecido').subscribe();
    const remover = http.expectOne('/api/lembretes/aparelhos/remover');
    expect(remover.request.body).toEqual({ endpoint: 'https://push/desconhecido' });
    remover.flush(null);
    http.expectOne('/api/lembretes').flush(configuracao({ aparelhos: 3 }));

    expect(service.configuracao()?.aparelhos).toBe(3);
  });

  it('não relê o L1 fora da tela, sem configuração carregada', () => {
    service.inscrever({ endpoint: 'https://push/1', p256dh: 'p', auth: 'a' }).subscribe();
    http.expectOne('/api/lembretes/aparelhos').flush(null);
    service.remover('https://push/1').subscribe();
    http.expectOne('/api/lembretes/aparelhos/remover').flush(null);

    http.expectNone('/api/lembretes');
    expect(service.configuracao()).toBeNull();
  });

  it('manda o endpoint no corpo do L4, nunca na URL', () => {
    service.conferir({ endpoint: 'https://push/1', p256dh: 'p', auth: 'a' }).subscribe();
    const pedido = http.expectOne('/api/lembretes/aparelhos/conferir');

    expect(pedido.request.body).toEqual({ endpoint: 'https://push/1', p256dh: 'p', auth: 'a' });
    pedido.flush({ inscrito: true });
  });

  it('manda o endpoint no corpo do L6, nunca na URL', () => {
    service.testar('https://push/1').subscribe();
    const pedido = http.expectOne('/api/lembretes/aparelhos/teste');

    expect(pedido.request.body).toEqual({ endpoint: 'https://push/1' });
    pedido.flush({ enviado: true });
  });

  it('preserva as preferências quando a releitura do contador falha', async () => {
    await carregar();
    service.inscrever({ endpoint: 'https://push/1', p256dh: 'p', auth: 'a' }).subscribe();
    http.expectOne('/api/lembretes/aparelhos').flush(null);
    http.expectOne('/api/lembretes').flush(null, { status: 503, statusText: 'fora' });

    expect(service.configuracao()?.preferencias).toEqual(PREFERENCIAS_PADRAO);
  });
});
