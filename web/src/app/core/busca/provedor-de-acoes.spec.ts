import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AparenciaService } from '../aparencia/aparencia.service';
import { AuthService } from '../auth/auth.service';
import { PaineisDeAtividade } from '../../features/atividades/paineis-de-atividade';
import { ProvedorDeAcoes } from './provedor-de-acoes';

describe('ProvedorDeAcoes', () => {
  const abrirNova = vi.fn();

  beforeEach(() => {
    abrirNova.mockReset();
    TestBed.configureTestingModule({
      providers: [
        ProvedorDeAcoes,
        { provide: Router, useValue: { navigate: vi.fn(), navigateByUrl: vi.fn() } },
        { provide: AparenciaService, useValue: { alternarTema: vi.fn() } },
        { provide: AuthService, useValue: { sair: vi.fn(() => of(undefined)) } },
        { provide: PaineisDeAtividade, useValue: { abrirNova } },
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
});
