import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { PainelLateral } from '../../shared/painel/painel';
import { AtividadePainel } from './paineis/atividade/atividade';
import { NovaAtividadePainel } from './paineis/nova-atividade/nova-atividade';
import { PaineisDeAtividade } from './paineis-de-atividade';

describe('PaineisDeAtividade', () => {
  const abrir = vi.fn();
  let fechados: Subject<void>;
  let paineis: PaineisDeAtividade;

  async function liberarAbertura(): Promise<void> {
    await Promise.resolve();
    fechados.next();
    await vi.waitFor(() => expect(abrir).toHaveBeenCalled());
  }

  beforeEach(() => {
    TestBed.resetTestingModule();
    abrir.mockReset();
    fechados = new Subject<void>();
    TestBed.configureTestingModule({
      providers: [
        PaineisDeAtividade,
        { provide: MatDialog, useValue: { afterAllClosed: fechados, openDialogs: [] } },
        { provide: PainelLateral, useValue: { abrir } },
        { provide: AvisoRapido, useValue: { mostrar: vi.fn() } },
      ],
    });
    paineis = TestBed.inject(PaineisDeAtividade);
  });

  it('abre NovaAtividadePainel pelo método público', async () => {
    paineis.abrirNova();
    await liberarAbertura();

    expect(abrir).toHaveBeenCalledWith(NovaAtividadePainel, {});
  });

  it('abre AtividadePainel com o identificador pelo método público', async () => {
    paineis.abrir(5);
    await liberarAbertura();

    expect(abrir).toHaveBeenCalledWith(AtividadePainel, { id: 5 });
  });

  it('espera o diálogo existente fechar antes de abrir outro', async () => {
    paineis.abrirNova();
    await Promise.resolve();

    expect(abrir).not.toHaveBeenCalled();
    fechados.next();
    await vi.waitFor(() => expect(abrir).toHaveBeenCalledOnce());
  });

  it('ignora duas chamadas públicas seguidas enquanto a abertura está pendente', async () => {
    paineis.abrirNova();
    paineis.abrirNova();
    await liberarAbertura();

    expect(abrir).toHaveBeenCalledOnce();
  });

  it('permite outra chamada pública depois que a abertura anterior termina', async () => {
    paineis.abrir(5);
    await liberarAbertura();
    paineis.abrir(6);
    await Promise.resolve();
    fechados.next();
    await vi.waitFor(() => expect(abrir).toHaveBeenCalledTimes(2));

    expect(abrir).toHaveBeenLastCalledWith(AtividadePainel, { id: 6 });
  });
});
