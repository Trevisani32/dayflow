import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AparenciaService } from '../aparencia/aparencia.service';
import { AuthService } from '../auth/auth.service';
import { PaineisDeAtividade } from '../../features/atividades/paineis-de-atividade';
import { PaineisDeEvento } from '../../features/calendario/paineis-de-evento';
import { PaineisDeAviso } from '../../features/avisos/paineis-de-aviso';
import { PaineisDeMeta } from '../../features/metas/paineis-de-meta';
import { PaineisDeFinancas } from '../../features/financas/paineis-de-financas';
import { PaineisDeTempo } from '../../features/tempo/paineis-de-tempo';
import { ProvedorDeAcoes } from './provedor-de-acoes';

describe('ProvedorDeAcoes', () => {
  const abrirNova = vi.fn();
  const abrirNovoEvento = vi.fn();
  const abrirNovoAviso = vi.fn();
  const abrirNovaMeta = vi.fn();
  const abrirNovoLancamento = vi.fn();
  const abrirNovaConta = vi.fn();
  const abrirRegistro = vi.fn();
  const iniciarCronometro = vi.fn();
  const navegar = vi.fn();

  beforeEach(() => {
    abrirNova.mockReset();
    abrirNovoEvento.mockReset();
    abrirNovoAviso.mockReset();
    abrirNovaMeta.mockReset();
    abrirNovoLancamento.mockReset();
    abrirNovaConta.mockReset();
    abrirRegistro.mockReset();
    iniciarCronometro.mockReset();
    navegar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        ProvedorDeAcoes,
        { provide: Router, useValue: { navigate: navegar, navigateByUrl: vi.fn() } },
        { provide: AparenciaService, useValue: { alternarTema: vi.fn() } },
        { provide: AuthService, useValue: { sair: vi.fn(() => of(undefined)) } },
        { provide: PaineisDeAtividade, useValue: { abrirNova } },
        { provide: PaineisDeEvento, useValue: { abrirNovo: abrirNovoEvento } },
        { provide: PaineisDeAviso, useValue: { abrirNovo: abrirNovoAviso } },
        { provide: PaineisDeMeta, useValue: { abrirNova: abrirNovaMeta } },
        { provide: PaineisDeFinancas, useValue: { abrirNovoLancamento, abrirNovaConta } },
        { provide: PaineisDeTempo, useValue: { abrirRegistro, iniciarCronometro } },
      ],
    });
  });

  it('oferece Nova atividade como a primeira acao', async () => {
    const itens = await firstValueFrom(TestBed.inject(ProvedorDeAcoes).itens(''));

    expect(itens[0]).toMatchObject({
      id: 'acao:atividade',
      titulo: 'Nova atividade',
      grupo: 'acoes',
    });
  });

  it('abre o painel novo quando executa a acao', async () => {
    const itens = await firstValueFrom(TestBed.inject(ProvedorDeAcoes).itens('nova'));

    itens[0].executar();

    expect(abrirNova).toHaveBeenCalledOnce();
  });

  it('oferece Novo evento logo depois de Nova atividade', async () => {
    const itens = await firstValueFrom(TestBed.inject(ProvedorDeAcoes).itens(''));

    expect(itens.slice(0, 2).map((item) => item.id)).toEqual(['acao:atividade', 'acao:evento']);
  });

  it('abre o painel de evento ao executar a segunda ação', async () => {
    const itens = await firstValueFrom(TestBed.inject(ProvedorDeAcoes).itens('novo evento'));

    itens[0]!.executar();

    expect(abrirNovoEvento).toHaveBeenCalledOnce();
  });
  it('oferece Novo aviso como terceira ação e o executa', async () => { const itens = await firstValueFrom(TestBed.inject(ProvedorDeAcoes).itens('')); expect(itens.slice(0, 3).map((item) => item.id)).toEqual(['acao:atividade', 'acao:evento', 'acao:aviso']); itens[2]!.executar(); expect(abrirNovoAviso).toHaveBeenCalledOnce(); });
  it('oferece as ações de finanças antes da meta', async () => { const itens = await firstValueFrom(TestBed.inject(ProvedorDeAcoes).itens('')); expect(itens.slice(0, 9).map((item) => item.id)).toEqual(['acao:atividade', 'acao:evento', 'acao:aviso', 'acao:lancamento', 'acao:conta', 'acao:meta', 'acao:tempo', 'acao:cronometro', 'acao:categorias']); expect(itens[3]).toMatchObject({ titulo: 'Novo lançamento' }); itens[3]!.executar(); itens[4]!.executar(); itens[5]!.executar(); expect(abrirNovoLancamento).toHaveBeenCalledOnce(); expect(abrirNovaConta).toHaveBeenCalledOnce(); expect(abrirNovaMeta).toHaveBeenCalledOnce(); });
  it('abre o registro de tempo e inicia o cronômetro sem procurar registros', async () => { const itens = await firstValueFrom(TestBed.inject(ProvedorDeAcoes).itens('')); itens.find((item) => item.id === 'acao:tempo')!.executar(); itens.find((item) => item.id === 'acao:cronometro')!.executar(); expect(abrirRegistro).toHaveBeenCalledOnce(); expect(iniciarCronometro).toHaveBeenCalledOnce(); expect(itens.some((item) => item.titulo.includes('registro de tempo'))).toBe(false); });
  it('navega para Categorias das finanças com a seção categorias', async () => {
    const itens = await firstValueFrom(TestBed.inject(ProvedorDeAcoes).itens(''));
    itens.find((item) => item.id === 'acao:categorias')!.executar();
    expect(navegar).toHaveBeenCalledWith(['/configuracao'], { queryParams: { secao: 'categorias' } });
  });
  it('acha Notificações por todos os termos de lembrete', async () => {
    const provedor = TestBed.inject(ProvedorDeAcoes);
    const lembretes = await firstValueFrom(provedor.itens('lembretes'));
    const push = await firstValueFrom(provedor.itens('push'));
    const resumo = await firstValueFrom(provedor.itens('resumo do dia'));
    const avisar = await firstValueFrom(provedor.itens('avisar'));

    expect(lembretes.map((item) => item.id)).toContain('acao:notificacoes');
    expect(push.map((item) => item.id)).toContain('acao:notificacoes');
    expect(resumo.map((item) => item.id)).toContain('acao:notificacoes');
    expect(avisar.map((item) => item.id)).toContain('acao:notificacoes');
  });
  it('navega para Notificações com a seção correta', async () => {
    const itens = await firstValueFrom(TestBed.inject(ProvedorDeAcoes).itens('lembretes'));
    itens.find((item) => item.id === 'acao:notificacoes')!.executar();

    expect(navegar).toHaveBeenCalledWith(['/configuracao'], { queryParams: { secao: 'notificacoes' } });
  });
});
