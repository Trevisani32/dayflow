import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaineisDeTempo } from '../../features/tempo/paineis-de-tempo';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AtividadesService } from '../atividades/atividades.service';
import { AuthService } from '../auth/auth.service';
import { EspacosService } from '../espacos/espacos.service';
import { TempoService } from './tempo.service';
import { CronometroService } from './cronometro.service';

describe('CronometroService', () => {
  const usuario = signal<{ id: number } | null>({ id: 1 });
  const escritas = signal(0);
  const aviso = { mostrar: vi.fn() };
  const paineis = { abrirCorrecao: vi.fn() };
  const tempo = { avisarMudanca: vi.fn(), versao: signal(0) };
  let http: HttpTestingController;
  let service: CronometroService;
  const estado = (cronometro: unknown) => ({ cronometro, agora: '2026-12-16T12:00:10.000Z' });
  const ligado = { espacoId: 1, atividadeId: 4, atividadeTitulo: 'Relatório', iniciadoEm: '2026-12-16T12:00:00.000Z' };
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { usuario } }, { provide: EspacosService, useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#000' }]) } }, { provide: AvisoRapido, useValue: aviso }, { provide: TempoService, useValue: tempo }, { provide: PaineisDeTempo, useValue: paineis }, { provide: AtividadesService, useValue: { escritas } }] });
    http = TestBed.inject(HttpTestingController); service = TestBed.inject(CronometroService);
  });
  afterEach(() => { try { http.verify(); } finally { TestBed.resetTestingModule(); usuario.set({ id: 1 }); escritas.set(0); aviso.mostrar.mockReset(); paineis.abrirCorrecao.mockReset(); tempo.avisarMudanca.mockReset(); } });

  it('carrega estado e a diferença do servidor', async () => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-16T12:00:00Z')); const pedido = service.carregar(); http.expectOne('/api/tempo/cronometro').flush(estado(ligado)); await pedido; expect(service.cronometro()).toEqual(ligado); expect(service.diferenca()).toBe(10_000); vi.useRealTimers(); });
  it('calcula o decorrido com a diferença', () => { service.cronometro.set(ligado); service.diferenca.set(5_000); expect(service.decorrido(Date.parse('2026-12-16T12:01:00Z'))).toBe(65_000); });
  it('descarta resposta antiga de carregar', async () => { const primeiro = service.carregar(); const req1 = http.expectOne('/api/tempo/cronometro'); const segundo = service.carregar(); const req2 = http.expectOne('/api/tempo/cronometro'); req2.flush(estado(ligado)); req1.flush(estado(null)); await Promise.all([primeiro, segundo]); expect(service.cronometro()).toEqual(ligado); });
  it('inicia com o corpo e avisa o espaço', async () => { const pedido = service.iniciar(1, null); const req = http.expectOne('/api/tempo/cronometro'); expect(req.request.body).toEqual({ espacoId: 1, atividadeId: null }); req.flush(estado({ ...ligado, atividadeId: null })); await pedido; expect(aviso.mostrar).toHaveBeenCalledWith('Cronômetro ligado em Pessoal.'); expect(tempo.avisarMudanca).toHaveBeenCalledOnce(); });
  it('trava dois iniciar simultâneos em um POST', async () => {
    const primeiro = service.iniciar(1, null);
    const segundo = service.iniciar(1, null);
    const pedido = http.expectOne('/api/tempo/cronometro');

    http.expectNone('/api/tempo/cronometro');
    pedido.flush(estado({ ...ligado, atividadeId: null }));
    await Promise.all([primeiro, segundo]);
  });
  it('abre correção quando iniciar recebe cronômetro longo', async () => { const pedido = service.iniciar(1, null); http.expectOne('/api/tempo/cronometro').flush({ codigo: 'CRONOMETRO_LONGO', iniciadoEm: ligado.iniciadoEm }, { status: 422, statusText: 'Inválido' }); await pedido; expect(paineis.abrirCorrecao).toHaveBeenCalledOnce(); });
  it('para com iniciadoEm, limpa e avisa', async () => { service.cronometro.set(ligado); const pedido = service.parar(); const req = http.expectOne('/api/tempo/cronometro/parar'); expect(req.request.body).toEqual({ iniciadoEm: ligado.iniciadoEm }); req.flush({ id: 1, espacoId: 1, minutos: 61 }); await pedido; expect(service.cronometro()).toBeNull(); expect(aviso.mostrar).toHaveBeenCalledWith('Tempo registrado: 1 h 1 min em Pessoal.'); });
  it('abre correção quando parar recebe cronômetro longo', async () => { service.cronometro.set(ligado); const pedido = service.parar(); http.expectOne('/api/tempo/cronometro/parar').flush({ codigo: 'CRONOMETRO_LONGO' }, { status: 422, statusText: 'Inválido' }); await pedido; expect(paineis.abrirCorrecao).toHaveBeenCalledOnce(); });
  it('recarrega quando parar encontra SEM_CRONOMETRO', async () => { service.cronometro.set(ligado); const pedido = service.parar(); http.expectOne('/api/tempo/cronometro/parar').flush({ codigo: 'SEM_CRONOMETRO' }, { status: 422, statusText: 'Inválido' }); await Promise.resolve(); const recarga = http.expectOne('/api/tempo/cronometro'); recarga.flush(estado(null)); await pedido; expect(aviso.mostrar).toHaveBeenCalledWith('O cronômetro já foi parado.'); });
  it('trava dois parar simultâneos em um POST', async () => { service.cronometro.set(ligado); const primeiro = service.parar(); const segundo = service.parar(); const req = http.expectOne('/api/tempo/cronometro/parar'); http.expectNone('/api/tempo/cronometro/parar'); req.flush({ id: 1, espacoId: 1, minutos: 1 }); await Promise.all([primeiro, segundo]); });
  it('não pede cronômetro em visibilidade sem pessoa', () => { usuario.set(null); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); http.expectNone('/api/tempo/cronometro'); });
  it('não chama carregar pelos ouvintes depois do logout', () => { const carregar = vi.spyOn(service, 'carregar').mockResolvedValue(undefined); usuario.set(null); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); expect(carregar).not.toHaveBeenCalled(); });
  it('limpa o estado no logout', () => { service.cronometro.set(ligado); usuario.set(null); TestBed.tick(); expect(service.cronometro()).toBeNull(); });
  it('descarta com iniciadoEm como parâmetro', async () => { const pedido = service.descartar(ligado.iniciadoEm); const req = http.expectOne((item) => item.url === '/api/tempo/cronometro'); expect(req.request.params.get('iniciadoEm')).toBe(ligado.iniciadoEm); req.flush(null); await pedido; expect(tempo.avisarMudanca).toHaveBeenCalledOnce(); });
  it('recarrega quando uma escrita muda e há atividade cronometrada', async () => { TestBed.tick(); service.cronometro.set(ligado); TestBed.tick(); escritas.set(1); TestBed.tick(); await Promise.resolve(); const req = http.expectOne('/api/tempo/cronometro'); req.flush(estado(ligado)); });
  it('não recarrega escrita sem cronômetro ou sem atividade', () => { service.cronometro.set(null); escritas.set(1); TestBed.tick(); http.expectNone('/api/tempo/cronometro'); service.cronometro.set({ ...ligado, atividadeId: null }); escritas.set(2); TestBed.tick(); http.expectNone('/api/tempo/cronometro'); });
  it('avisa falha genérica ao iniciar', async () => { const pedido = service.iniciar(1, null); http.expectOne('/api/tempo/cronometro').flush({ detail: 'Falhou ao ligar' }, { status: 500, statusText: 'Erro' }); await pedido; expect(aviso.mostrar).toHaveBeenCalledWith('Falhou ao ligar'); });
  it('avisa falha genérica ao parar', async () => { service.cronometro.set(ligado); const pedido = service.parar(); http.expectOne('/api/tempo/cronometro/parar').flush({ detail: 'Falhou ao parar' }, { status: 500, statusText: 'Erro' }); await pedido; expect(aviso.mostrar).toHaveBeenCalledWith('Falhou ao parar'); });
  it('para corrigido limpa o estado e avisa mudança', async () => { service.cronometro.set(ligado); const pedido = service.pararCorrigido({ iniciadoEm: ligado.iniciadoEm, minutos: 20 }); const req = http.expectOne('/api/tempo/cronometro/parar'); expect(req.request.body).toEqual({ iniciadoEm: ligado.iniciadoEm, minutos: 20 }); req.flush({ id: 1 }); await pedido; expect(service.cronometro()).toBeNull(); expect(tempo.avisarMudanca).toHaveBeenCalledOnce(); });
  it('não aplica resposta de carregar depois do logout', async () => { const pedido = service.carregar(); const req = http.expectOne('/api/tempo/cronometro'); usuario.set(null); req.flush(estado(ligado)); await pedido; expect(service.cronometro()).toBeNull(); });
  it('recarrega ao voltar à aba visível', async () => { document.dispatchEvent(new Event('visibilitychange')); const req = http.expectOne('/api/tempo/cronometro'); req.flush(estado(null)); await Promise.resolve(); });
  it('recarrega ao receber foco com pessoa logada', async () => { window.dispatchEvent(new Event('focus')); const req = http.expectOne('/api/tempo/cronometro'); req.flush(estado(null)); await Promise.resolve(); });
  it('não recarrega por escrita de atividade sem pessoa', () => { usuario.set(null); service.cronometro.set(ligado); escritas.set(1); TestBed.tick(); http.expectNone('/api/tempo/cronometro'); });
});
