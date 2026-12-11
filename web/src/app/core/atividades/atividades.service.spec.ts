import { HttpParams, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import { Relogio } from '../tempo/relogio';
import { Atividade } from './atividade';
import { AtividadesService } from './atividades.service';

function atividade(parcial: Partial<Atividade> = {}): Atividade {
  return {
    id: 1,
    espacoId: 1,
    titulo: 'A',
    descricao: null,
    prazo: null,
    prazoHora: null,
    prioridade: 'MEDIA',
    coluna: 'A_FAZER',
    etiquetas: [],
    itens: [],
    iniciadaEm: null,
    concluidaEm: null,
    criadoEm: '2026-12-01T00:00:00Z',
    atualizadoEm: '2026-12-01T00:00:00Z',
    ...parcial,
  };
}

describe('AtividadesService', () => {
  const usuario = signal<{ id: number; nome: string } | null>({ id: 1, nome: 'Ana' });
  const aviso = { mostrar: vi.fn() };
  let httpAtual: HttpTestingController | null = null;
  function criar(): { service: AtividadesService; http: HttpTestingController } {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { usuario } },
        {
          provide: SelecaoDeEspaco,
          useValue: {
            paramsDoFiltro: (ids: readonly number[]) =>
              ids.reduce((p, id) => p.append('espacos', id), new HttpParams()),
          },
        },
        { provide: Relogio, useValue: { agora: signal(new Date('2026-12-10T12:00:00Z')) } },
        { provide: AvisoRapido, useValue: aviso },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    httpAtual = http;
    return { service: TestBed.inject(AtividadesService), http };
  }
  async function carregar(
    service: AtividadesService,
    http: HttpTestingController,
    lista: readonly Atividade[] = [atividade()],
  ): Promise<void> {
    const pedido = service.carregar([1, 2]);
    await Promise.resolve();
    const req = http.expectOne((r) => r.url === '/api/atividades');
    req.flush(lista);
    await pedido;
  }
  afterEach(() => {
    try {
      httpAtual?.verify();
    } finally {
      httpAtual = null;
      TestBed.resetTestingModule();
      usuario.set({ id: 1, nome: 'Ana' });
      aviso.mostrar.mockReset();
    }
  });

  it('carrega com cada espaço no filtro e fica pronto', async () => {
    const { service, http } = criar();
    const pedido = service.carregar([1, 2]);
    const req = http.expectOne('/api/atividades?espacos=1&espacos=2');
    req.flush([atividade()]);
    await pedido;
    expect(service.estado()).toBe('pronto');
  });
  it('ignora resposta depois da troca de pessoa', async () => {
    const { service, http } = criar();
    const pedido = service.carregar([1]);
    const req = http.expectOne('/api/atividades?espacos=1');
    usuario.set({ id: 2, nome: 'Bia' });
    req.flush([atividade()]);
    await pedido;
    expect(service.atividades()).toEqual([]);
  });
  it('move otimisticamente e envia coluna e referência', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    const pedido = service.mover(1, 'FAZENDO', null);
    expect(service.porId(1)?.coluna).toBe('FAZENDO');
    const req = http.expectOne('/api/atividades/1/mover');
    expect(req.request.body).toEqual({ coluna: 'FAZENDO', antesDe: null });
    req.flush(atividade({ coluna: 'FAZENDO', iniciadaEm: '2026-12-10T12:00:00Z' }));
    await pedido;
  });
  it('serializa a segunda escrita depois da primeira', async () => {
    const { service, http } = criar();
    await carregar(service, http, [atividade(), atividade({ id: 2, titulo: 'B' })]);
    const uma = service.mover(1, 'FAZENDO', null);
    const primeira = http.expectOne('/api/atividades/1/mover');
    const duas = service.mover(2, 'FAZENDO', null);
    http.expectNone('/api/atividades/2/mover');
    primeira.flush(atividade({ coluna: 'FAZENDO' }));
    await uma;
    await Promise.resolve();
    http
      .expectOne('/api/atividades/2/mover')
      .flush(atividade({ id: 2, titulo: 'B', coluna: 'FAZENDO' }));
    await duas;
  });
  it('mostra detalhe e recarrega ao falhar movimento', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    const pedido = service.mover(1, 'FEITO', null);
    http
      .expectOne('/api/atividades/1/mover')
      .flush({ detail: 'Quadro mudou' }, { status: 422, statusText: 'Inválido' });
    await pedido;
    await Promise.resolve();
    http.expectOne('/api/atividades?espacos=1&espacos=2').flush([atividade()]);
    expect(aviso.mostrar).toHaveBeenCalledWith('Quadro mudou');
  });
  it('trata quadro desatualizado recarregando o quadro', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    const pedido = service.mover(1, 'FEITO', null);
    http
      .expectOne('/api/atividades/1/mover')
      .flush(
        { detail: 'Atualizamos para você.', codigo: 'QUADRO_DESATUALIZADO' },
        { status: 422, statusText: 'Inválido' },
      );
    await pedido;
    await Promise.resolve();
    http
      .expectOne('/api/atividades?espacos=1&espacos=2')
      .flush([atividade({ titulo: 'Verdade do servidor' })]);
    await Promise.resolve();
    expect(service.porId(1)?.titulo).toBe('Verdade do servidor');
  });
  it('marca item otimisticamente e reverte no erro', async () => {
    const { service, http } = criar();
    await carregar(service, http, [atividade({ itens: [{ id: 7, texto: 'Ler', feito: false }] })]);
    const pedido = service.marcarItem(1, 7, true);
    expect(service.porId(1)?.itens[0].feito).toBe(true);
    http
      .expectOne('/api/atividades/1/itens/7')
      .flush({ detail: 'Falhou' }, { status: 500, statusText: 'Erro' });
    await pedido;
    await Promise.resolve();
    http
      .expectOne('/api/atividades?espacos=1&espacos=2')
      .flush([atividade({ itens: [{ id: 7, texto: 'Ler', feito: false }] })]);
    expect(service.porId(1)?.itens[0].feito).toBe(false);
  });
  it('inclui criação no fim de A fazer carregado', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    const pedido = service.criar({
      espacoId: 1,
      titulo: 'B',
      prazo: null,
      prazoHora: null,
      prioridade: 'MEDIA',
    });
    await Promise.resolve();
    http.expectOne('/api/atividades').flush(atividade({ id: 2, titulo: 'B' }));
    await pedido;
    expect(service.atividades().map((item) => item.id)).toEqual([1, 2]);
  });
  it('não inclui criação de espaço fora do filtro carregado', async () => {
    const { service, http } = criar();
    const carga = service.carregar([1]);
    http.expectOne('/api/atividades?espacos=1').flush([atividade()]);
    await carga;
    const pedido = service.criar({
      espacoId: 2,
      titulo: 'B',
      prazo: null,
      prazoHora: null,
      prioridade: 'MEDIA',
    });
    await Promise.resolve();
    http.expectOne('/api/atividades').flush(atividade({ id: 2, espacoId: 2, titulo: 'B' }));
    await pedido;
    expect(service.porId(2)).toBeNull();
  });
  it('tira ao trocar para espaço fora do filtro', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    const pedido = service.trocarEspaco(1, 3);
    http.expectOne('/api/atividades/1/espaco').flush(atividade({ espacoId: 3 }));
    await pedido;
    expect(service.porId(1)).toBeNull();
  });
  it('só tira ao excluir depois do 204', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    const pedido = service.excluir(1);
    expect(service.porId(1)).not.toBeNull();
    http.expectOne('/api/atividades/1').flush(null, { status: 204, statusText: 'No Content' });
    await pedido;
    expect(service.porId(1)).toBeNull();
  });
  it('recarrega ao voltar a ficar visível', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    document.dispatchEvent(new Event('visibilitychange'));
    const req = http.expectOne('/api/atividades?espacos=1&espacos=2');
    req.flush([atividade({ titulo: 'Atualizada' })]);
    await Promise.resolve();
    expect(service.porId(1)?.titulo).toBe('Atualizada');
  });
  it('limpa estado quando a pessoa sai', async () => {
    const { service, http } = criar();
    TestBed.tick();
    await carregar(service, http);
    usuario.set(null);
    TestBed.tick();
    expect(service.atividades()).toEqual([]);
    expect(service.estado()).toBe('vazio');
  });
  it('não acrescenta Feito fora da janela', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    const pedido = service.criar({
      espacoId: 1,
      titulo: 'Antiga',
      prazo: null,
      prazoHora: null,
      prioridade: 'MEDIA',
    });
    http
      .expectOne('/api/atividades')
      .flush(atividade({ id: 9, coluna: 'FEITO', concluidaEm: '2026-10-01T12:00:00Z' }));
    await pedido;
    expect(service.porId(9)).toBeNull();
  });
  it('recoloca no quadro uma atividade aberta a partir de uma resposta de mover', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    const pedido = service.mover(9, 'A_FAZER', null);
    http
      .expectOne('/api/atividades/9/mover')
      .flush(atividade({ id: 9, titulo: 'Reaberta', coluna: 'A_FAZER', concluidaEm: null }));
    await pedido;
    expect(service.porId(9)).toMatchObject({ titulo: 'Reaberta', coluna: 'A_FAZER' });
  });
  it('descarta uma carga antiga e a refaz depois de uma escrita local', async () => {
    const { service, http } = criar();
    const carga = service.carregar([1]);
    const primeira = http.expectOne('/api/atividades?espacos=1');
    const mover = service.mover(1, 'FAZENDO', null);
    primeira.flush([atividade()]);
    await carga;
    await Promise.resolve();
    http.expectOne('/api/atividades/1/mover').flush(atividade({ coluna: 'FAZENDO' }));
    await mover;
    await Promise.resolve();
    http
      .expectOne('/api/atividades?espacos=1')
      .flush([atividade({ titulo: 'Carga refeita', coluna: 'FAZENDO' })]);
    await Promise.resolve();
    expect(service.porId(1)?.titulo).toBe('Carga refeita');
  });
  it('mantém uma criação posterior quando o rollback do mover falha', async () => {
    const { service, http } = criar();
    await carregar(service, http);
    const mover = service.mover(1, 'FEITO', null);
    const criarDepois = service.criar({
      espacoId: 1,
      titulo: 'Criada depois',
      prazo: null,
      prazoHora: null,
      prioridade: 'MEDIA',
    });
    http
      .expectOne('/api/atividades/1/mover')
      .flush({ detail: 'Falhou' }, { status: 500, statusText: 'Erro' });
    await mover;
    await Promise.resolve();
    http.expectOne('/api/atividades').flush(atividade({ id: 2, titulo: 'Criada depois' }));
    await criarDepois;
    expect(service.porId(2)?.titulo).toBe('Criada depois');
    await Promise.resolve();
    http
      .expectOne('/api/atividades?espacos=1&espacos=2')
      .flush([atividade(), atividade({ id: 2, titulo: 'Criada depois' })]);
  });
});
