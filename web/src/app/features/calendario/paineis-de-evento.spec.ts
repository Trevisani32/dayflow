import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { PainelLateral } from '../../shared/painel/painel';
import { EventoPainel } from './paineis/evento/evento';
import { PaineisDeEvento } from './paineis-de-evento';

describe('PaineisDeEvento', () => {
  const abrir = vi.fn();
  let fechados: Subject<void>;
  let paineis: PaineisDeEvento;
  beforeEach(() => {
    fechados = new Subject<void>();
    abrir.mockReset();
    TestBed.configureTestingModule({ providers: [PaineisDeEvento, { provide: MatDialog, useValue: { afterAllClosed: fechados } }, { provide: PainelLateral, useValue: { abrir } }, { provide: AvisoRapido, useValue: { mostrar: vi.fn() } }] });
    paineis = TestBed.inject(PaineisDeEvento);
  });
  async function liberar(): Promise<void> { await Promise.resolve(); fechados.next(); await vi.waitFor(() => expect(abrir).toHaveBeenCalled()); }
  it('abre novo evento sem dados', async () => { paineis.abrirNovo(); await liberar(); expect(abrir).toHaveBeenCalledWith(EventoPainel, {}); });
  it('abre novo evento com a data pedida', async () => { paineis.abrirNovo('2030-01-31'); await liberar(); expect(abrir).toHaveBeenCalledWith(EventoPainel, { data: '2030-01-31' }); });
  it('abre evento salvo pelo identificador', async () => { paineis.abrir(5); await liberar(); expect(abrir).toHaveBeenCalledWith(EventoPainel, { id: 5 }); });
});
