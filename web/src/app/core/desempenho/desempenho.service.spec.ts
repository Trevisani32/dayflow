import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AtividadesService } from '../atividades/atividades.service';
import { AuthService } from '../auth/auth.service';
import { EventosService } from '../calendario/eventos.service';
import { EspacosService } from '../espacos/espacos.service';
import { MetasService } from '../metas/metas.service';
import { Relogio } from '../tempo/relogio';
import { TempoService } from '../tempo/tempo.service';
import type { RegistroDeTempo } from '../tempo/tempo';
import { ConcluidasService } from './concluidas.service';
import { DesempenhoService } from './desempenho.service';
import { signal } from '@angular/core';

describe('DesempenhoService', () => {
  const usuario = signal<{ id: number } | null>({ id: 3 });
  const agora = signal(new Date('2026-12-16T12:00:00Z'));
  const escritasDeAtividades = signal(0);
  const escritasDeEventos = signal(0);
  const escritasDeMetas = signal(0);
  const versaoDoTempo = signal(0);
  const pessoal = signal({ id: 1, tipo: 'PESSOAL' as const, nome: 'Pessoal', cor: '#000', arquivado: false });
  const trabalhos = signal([{ id: 2, tipo: 'TRABALHO' as const, nome: 'Projeto', cor: '#111', arquivado: false }]);
  const espacos = signal([pessoal(), ...trabalhos()]);
  const concluidas = { doPeriodo: vi.fn<() => Promise<readonly never[]>>() };
  const tempo = { doPeriodo: vi.fn<() => Promise<readonly never[]>>(), versao: versaoDoTempo };
  const registros = vi.fn<(id: number) => Promise<readonly { id: number; data: string; valor: number }[]>>();
  const get = vi.fn();
  let service: DesempenhoService;

  const espera = async (): Promise<void> => { for (let indice = 0; indice < 12; indice += 1) await Promise.resolve(); };
  const acompanhar = async (): Promise<void> => { service.acompanhar(); TestBed.tick(); await espera(); };
  const metas = (itens: readonly object[] = []) => of(itens);

  beforeEach(() => {
    concluidas.doPeriodo.mockReset(); concluidas.doPeriodo.mockResolvedValue([]);
    tempo.doPeriodo.mockReset(); tempo.doPeriodo.mockResolvedValue([]);
    registros.mockReset(); registros.mockResolvedValue([]);
    get.mockReset(); get.mockImplementation((url: string) => url === '/api/metas' ? metas() : of([]));
    usuario.set({ id: 3 }); agora.set(new Date('2026-12-16T12:00:00Z'));
    escritasDeAtividades.set(0); escritasDeEventos.set(0); escritasDeMetas.set(0); versaoDoTempo.set(0);
    pessoal.set({ id: 1, tipo: 'PESSOAL', nome: 'Pessoal', cor: '#000', arquivado: false });
    trabalhos.set([{ id: 2, tipo: 'TRABALHO', nome: 'Projeto', cor: '#111', arquivado: false }]);
    espacos.set([pessoal(), ...trabalhos()]);
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    TestBed.configureTestingModule({ providers: [
      DesempenhoService,
      { provide: DOCUMENT, useValue: document },
      { provide: HttpClient, useValue: { get } },
      { provide: AuthService, useValue: { usuario } },
      { provide: Relogio, useValue: { agora } },
      { provide: EspacosService, useValue: { pessoal, trabalhosAtivos: trabalhos, espacos } },
      { provide: ConcluidasService, useValue: concluidas },
      { provide: TempoService, useValue: tempo },
      { provide: MetasService, useValue: { escritas: escritasDeMetas, registros, metas: signal([]), idsCarregados: signal([]) } },
      { provide: AtividadesService, useValue: { escritas: escritasDeAtividades } },
      { provide: EventosService, useValue: { escritas: escritasDeEventos } },
    ] });
    service = TestBed.inject(DesempenhoService);
  });

  afterEach(() => { service.soltar(); TestBed.resetTestingModule(); vi.useRealTimers(); });

  it('pede concluídas e registros desde hoje menos 83 dias', async () => {
    await acompanhar();

    expect(concluidas.doPeriodo).toHaveBeenCalledWith([1, 2], '2026-09-24', '2026-12-16');
    expect(tempo.doPeriodo).toHaveBeenCalledWith([1, 2], '2026-09-24', '2026-12-16');
  });

  it('não faz pedidos quando não há pessoa autenticada', async () => {
    usuario.set(null);

    await acompanhar();

    expect(concluidas.doPeriodo).not.toHaveBeenCalled();
    expect(tempo.doPeriodo).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it('descarta a resposta antiga quando uma carga posterior já venceu', async () => {
    let concluirPrimeira!: (valor: readonly never[]) => void;
    const primeira = new Promise<readonly never[]>((resolver) => { concluirPrimeira = resolver; });
    concluidas.doPeriodo.mockImplementationOnce(() => primeira).mockResolvedValueOnce([{ id: 2 }] as never);

    service.acompanhar(); TestBed.tick();
    await service.carregar();
    concluirPrimeira([{ id: 1 }] as never); await espera();

    expect(service.dados()?.concluidas).toEqual([{ id: 2 }]);
  });

  it('divide eventos de trabalhos ativos em duas janelas de 42 dias', async () => {
    await acompanhar();

    const eventos = get.mock.calls.filter(([url]) => url === '/api/eventos');
    expect(eventos).toHaveLength(2);
    expect(eventos.map(([, opcoes]) => opcoes.params.get('espacos'))).toEqual(['2', '2']);
    expect(eventos.map(([, opcoes]) => [opcoes.params.get('de'), opcoes.params.get('ate')])).toEqual([
      ['2026-09-24', '2026-11-04'], ['2026-11-05', '2026-12-16'],
    ]);
  });

  it('não pede eventos nem quadro quando não há trabalho ativo', async () => {
    trabalhos.set([]); espacos.set([pessoal()]);

    await acompanhar();

    expect(get.mock.calls.map(([url]) => url)).not.toContain('/api/eventos');
    expect(get.mock.calls.map(([url]) => url)).not.toContain('/api/atividades');
  });

  it('busca as metas diretamente só no espaço pessoal', async () => {
    await acompanhar();

    const chamada = get.mock.calls.find(([url]) => url === '/api/metas')!;
    expect(chamada[1].params.getAll('espacos')).toEqual(['1']);
  });

  it('pede registros apenas de metas numéricas, ativas e com prazo', async () => {
    get.mockImplementation((url: string) => url === '/api/metas' ? metas([
      { id: 1, medida: 'NUMERO', situacao: 'ATIVA', prazo: '2026-12-31' },
      { id: 2, medida: 'ETAPAS', situacao: 'ATIVA', prazo: '2026-12-31' },
      { id: 3, medida: 'NUMERO', situacao: 'PAUSADA', prazo: '2026-12-31' },
      { id: 4, medida: 'NUMERO', situacao: 'ATIVA', prazo: null },
    ]) : of([]));

    await acompanhar();

    expect(registros).toHaveBeenCalledTimes(1);
    expect(registros).toHaveBeenCalledWith(1);
  });

  it('mantém os dados ao entrar em erro numa recarga posterior', async () => {
    await acompanhar();
    const antes = service.dados();
    get.mockImplementation(() => throwError(() => new Error('falhou')));

    await service.carregar();

    expect(service.estado()).toBe('erro');
    expect(service.dados()).toBe(antes);
  });

  it('mantém pronto durante uma recarga quando já há dados carregados', async () => {
    await acompanhar();
    let resolver!: (valor: readonly never[]) => void;
    tempo.doPeriodo.mockImplementationOnce(() => new Promise<readonly never[]>((resolve) => { resolver = resolve; }));

    const recarga = service.carregar();

    expect(service.estado()).toBe('pronto');
    resolver([]);
    await recarga;
  });

  it('inclui registro e reunião de hoje menos 27, mas não os de hoje menos 28, em quatro semanas', async () => {
    tempo.doPeriodo.mockResolvedValue([
      { id: 1, espacoId: 2, atividadeId: 9, atividadeTitulo: 'Dentro', origem: 'MANUAL', dia: '2026-11-19', minutos: 60, inicio: null, fim: null, criadoEm: '' },
      { id: 2, espacoId: 2, atividadeId: 10, atividadeTitulo: 'Fora', origem: 'MANUAL', dia: '2026-11-18', minutos: 60, inicio: null, fim: null, criadoEm: '' },
    ] as never);
    get.mockImplementation((url: string) => url === '/api/eventos' ? of([
      { eventoId: 1, espacoId: 2, titulo: 'Dentro', data: '2026-11-19', inicio: '09:00', fim: '10:00', local: null, repeticao: null },
      { eventoId: 2, espacoId: 2, titulo: 'Fora', data: '2026-11-18', inicio: '09:00', fim: '10:00', local: null, repeticao: null },
    ]) : url === '/api/metas' ? metas() : of([]));

    await acompanhar();

    expect(service.tempoPorAtividade(2, 4).map((linha) => [linha.nome, linha.horas])).toEqual([['Dentro', 1], ['Reuniões', 1]]);
  });

  it('inclui registro e reunião de hoje menos 83, mas não os de hoje menos 84, em doze semanas', async () => {
    tempo.doPeriodo.mockResolvedValue([
      { id: 1, espacoId: 2, atividadeId: 9, atividadeTitulo: 'Dentro', origem: 'MANUAL', dia: '2026-09-24', minutos: 60, inicio: null, fim: null, criadoEm: '' },
      { id: 2, espacoId: 2, atividadeId: 10, atividadeTitulo: 'Fora', origem: 'MANUAL', dia: '2026-09-23', minutos: 60, inicio: null, fim: null, criadoEm: '' },
    ] as never);
    get.mockImplementation((url: string) => url === '/api/eventos' ? of([
      { eventoId: 1, espacoId: 2, titulo: 'Dentro', data: '2026-09-24', inicio: '09:00', fim: '10:00', local: null, repeticao: null },
      { eventoId: 2, espacoId: 2, titulo: 'Fora', data: '2026-09-23', inicio: '09:00', fim: '10:00', local: null, repeticao: null },
    ]) : url === '/api/metas' ? metas() : of([]));

    await acompanhar();

    expect(service.tempoPorAtividade(2, 12).map((linha) => [linha.nome, linha.horas])).toEqual([['Dentro', 1], ['Reuniões', 1]]);
  });

  it('recarrega quando a versão do tempo muda', async () => {
    vi.useFakeTimers(); await acompanhar();
    tempo.doPeriodo.mockClear(); versaoDoTempo.set(1); TestBed.tick(); await espera();
    vi.advanceTimersByTime(400); await espera();

    expect(tempo.doPeriodo).toHaveBeenCalledOnce();
  });

  it('recarrega quando escritas de atividade, evento ou meta mudam', async () => {
    vi.useFakeTimers(); await acompanhar(); tempo.doPeriodo.mockClear();
    escritasDeAtividades.set(1); TestBed.tick(); await espera(); vi.advanceTimersByTime(400); await espera();
    escritasDeEventos.set(1); TestBed.tick(); await espera(); vi.advanceTimersByTime(400); await espera();
    escritasDeMetas.set(1); TestBed.tick(); await espera(); vi.advanceTimersByTime(400); await espera();

    expect(tempo.doPeriodo).toHaveBeenCalledTimes(3);
  });

  it('recarrega quando o dia civil muda', async () => {
    vi.useFakeTimers(); await acompanhar(); tempo.doPeriodo.mockClear();
    agora.set(new Date('2026-12-17T12:00:00Z')); TestBed.tick(); await espera(); vi.advanceTimersByTime(400); await espera();

    expect(tempo.doPeriodo).toHaveBeenCalledOnce();
  });

  it('recarrega pelo gatilho de retorno à aba enquanto acompanha', async () => {
    vi.useFakeTimers(); await acompanhar(); tempo.doPeriodo.mockClear();
    service.pedirRecarga(); vi.advanceTimersByTime(400); await espera();

    expect(tempo.doPeriodo).toHaveBeenCalledOnce();
  });

  it('concentra mudanças no mesmo ciclo numa recarga', async () => {
    vi.useFakeTimers(); await acompanhar(); tempo.doPeriodo.mockClear();
    versaoDoTempo.set(1); escritasDeAtividades.set(1); TestBed.tick(); await espera(); vi.advanceTimersByTime(400); await espera();

    expect(tempo.doPeriodo).toHaveBeenCalledOnce();
  });

  it('debounce escritas por 400 milissegundos desde a última', async () => {
    vi.useFakeTimers(); await acompanhar(); tempo.doPeriodo.mockClear();
    for (let indice = 1; indice <= 5; indice += 1) { escritasDeAtividades.set(indice); TestBed.tick(); vi.advanceTimersByTime(100); }
    await espera(); expect(tempo.doPeriodo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400); await espera(); expect(tempo.doPeriodo).toHaveBeenCalledOnce();
  });

  it('soltar durante a espera cancela a recarga', async () => {
    vi.useFakeTimers(); await acompanhar(); tempo.doPeriodo.mockClear();
    escritasDeAtividades.set(1); TestBed.tick(); service.soltar(); vi.advanceTimersByTime(400); await espera();

    expect(tempo.doPeriodo).not.toHaveBeenCalled();
  });

  it('agenda uma única recarga depois de uma recarga em voo', async () => {
    vi.useFakeTimers(); const resposta = new Subject<readonly never[]>();
    tempo.doPeriodo.mockImplementationOnce(() => new Promise((resolve) => resposta.subscribe(resolve)));
    await acompanhar();
    versaoDoTempo.set(1); TestBed.tick(); versaoDoTempo.set(2); TestBed.tick();
    resposta.next([]); resposta.complete(); await espera(); vi.advanceTimersByTime(400); await espera();

    expect(tempo.doPeriodo).toHaveBeenCalledTimes(2);
  });

  it('não agenda nada depois de soltar', async () => {
    vi.useFakeTimers(); await acompanhar(); service.soltar(); tempo.doPeriodo.mockClear();
    versaoDoTempo.set(1); escritasDeAtividades.set(1); TestBed.tick(); vi.advanceTimersByTime(500); await espera();

    expect(tempo.doPeriodo).not.toHaveBeenCalled();
  });

  it('ignora trabalhos arquivados ao pedir eventos e quadro', async () => {
    trabalhos.set([{ id: 2, tipo: 'TRABALHO', nome: 'Projeto', cor: '#111', arquivado: false }]);
    espacos.set([pessoal(), ...trabalhos(), { id: 9, tipo: 'TRABALHO', nome: 'Antigo', cor: '#999', arquivado: true }]);
    await acompanhar();

    const ids = get.mock.calls.filter(([url]) => url === '/api/eventos' || url === '/api/atividades').flatMap(([, opcoes]) => opcoes.params.getAll('espacos'));
    expect(ids).toEqual(['2', '2', '2']);
  });

  it('recalcula reuniões com o relógio sem pedido novo', async () => {
    const ocorrencia = { id: 1, espacoId: 2, data: '2026-12-16', inicio: '09:00', fim: '10:00', titulo: 'Daily' };
    get.mockImplementation((url: string) => url === '/api/eventos' ? of([ocorrencia]) : url === '/api/metas' ? metas() : of([]));
    await acompanhar(); await service.carregar(); get.mockClear();
    agora.set(new Date('2026-12-16T13:00:00Z')); TestBed.tick();

    expect(service.reunioes().get(2)?.get('2026-12-16')).toBe(60);
    expect(get).not.toHaveBeenCalled();
  });

  it('ordena, filtra o período e limita os registros recentes a dez', async () => {
    const registrosDoPeriodo: RegistroDeTempo[] = Array.from({ length: 12 }, (_, indice) => ({
      id: indice + 1, espacoId: indice === 11 ? 2 : 1, atividadeId: null, atividadeTitulo: null,
      origem: 'MANUAL', dia: `2026-12-${String(indice + 1).padStart(2, '0')}`, minutos: 30, inicio: null, fim: null, criadoEm: '2026-12-01T12:00:00Z',
    }));
    tempo.doPeriodo.mockResolvedValue(registrosDoPeriodo as never);

    await acompanhar();

    expect(service.registrosRecentes(1, 4).map((registro) => registro.id)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  });
});
