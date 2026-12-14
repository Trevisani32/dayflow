import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AvisoRapido } from '../aviso-rapido/aviso-rapido';
import { PainelLateral } from './painel';
import { AberturaDePainel } from './abertura-de-painel';

describe('AberturaDePainel', () => {
  const abrir = vi.fn();
  const avisar = vi.fn();
  let fechados: Subject<void>;
  let abertura: AberturaDePainel;
  class PainelUm {}
  class PainelDois {}

  beforeEach(() => {
    fechados = new Subject<void>();
    abrir.mockReset();
    avisar.mockReset();
    TestBed.configureTestingModule({ providers: [AberturaDePainel, { provide: MatDialog, useValue: { afterAllClosed: fechados } }, { provide: PainelLateral, useValue: { abrir } }, { provide: AvisoRapido, useValue: { mostrar: avisar } }] });
    abertura = TestBed.inject(AberturaDePainel);
  });
  async function liberar(): Promise<void> {
    await Promise.resolve();
    fechados.next();
    await vi.waitFor(() => expect(abrir).toHaveBeenCalled());
  }

  it('espera todos os diálogos fecharem antes de abrir', async () => {
    void abertura.abrir(async () => PainelUm, {});
    await Promise.resolve();
    expect(abrir).not.toHaveBeenCalled();
    await liberar();
  });
  it('passa componente e dados ao painel', async () => {
    void abertura.abrir(async () => PainelUm, { id: 8 });
    await liberar();
    expect(abrir).toHaveBeenCalledWith(PainelUm, { id: 8 });
  });
  it('abre uma vez para duas chamadas pendentes', async () => {
    void abertura.abrir(async () => PainelUm, {});
    void abertura.abrir(async () => PainelUm, {});
    await liberar();
    expect(abrir).toHaveBeenCalledOnce();
  });
  it('compartilha a flag entre cargas distintas', async () => {
    void abertura.abrir(async () => PainelUm, {});
    void abertura.abrir(async () => PainelDois, {});
    await liberar();
    expect(abrir).toHaveBeenCalledWith(PainelUm, {});
    expect(abrir).toHaveBeenCalledOnce();
  });
  it('avisa e libera a flag se a carga falha', async () => {
    void abertura.abrir(async () => { throw new Error('falhou'); }, {});
    fechados.next();
    await vi.waitFor(() => expect(avisar).toHaveBeenCalledOnce());
    void abertura.abrir(async () => PainelUm, {});
    await liberar();
    expect(abrir).toHaveBeenCalledOnce();
  });
  it('aceita outra abertura depois da anterior', async () => {
    void abertura.abrir(async () => PainelUm, {});
    await liberar();
    void abertura.abrir(async () => PainelDois, {});
    await liberar();
    expect(abrir).toHaveBeenLastCalledWith(PainelDois, {});
  });
});
