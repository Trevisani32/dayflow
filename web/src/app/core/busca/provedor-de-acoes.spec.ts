import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AparenciaService } from '../aparencia/aparencia.service';
import { AuthService } from '../auth/auth.service';
import { PaineisDeAtividade } from '../../features/atividades/paineis-de-atividade';
import { PaineisDeEvento } from '../../features/calendario/paineis-de-evento';
import { ProvedorDeAcoes } from './provedor-de-acoes';

describe('ProvedorDeAcoes', () => {
  const abrirNova = vi.fn();
  const abrirNovoEvento = vi.fn();

  beforeEach(() => {
    abrirNova.mockReset();
    abrirNovoEvento.mockReset();
    TestBed.configureTestingModule({
      providers: [
        ProvedorDeAcoes,
        { provide: Router, useValue: { navigate: vi.fn(), navigateByUrl: vi.fn() } },
        { provide: AparenciaService, useValue: { alternarTema: vi.fn() } },
        { provide: AuthService, useValue: { sair: vi.fn(() => of(undefined)) } },
        { provide: PaineisDeAtividade, useValue: { abrirNova } },
        { provide: PaineisDeEvento, useValue: { abrirNovo: abrirNovoEvento } },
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
});
