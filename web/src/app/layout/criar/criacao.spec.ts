import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { PainelLateral } from '../../shared/painel/painel';
import { Criacao } from './criacao';
import { CriarPainel } from './criar';

describe('Criacao', () => {
  it('abre CriarPainel sem dados', async () => {
    const fechados = new Subject<void>();
    const abrir = vi.fn();
    TestBed.configureTestingModule({ providers: [Criacao, { provide: MatDialog, useValue: { afterAllClosed: fechados } }, { provide: PainelLateral, useValue: { abrir } }, { provide: AvisoRapido, useValue: { mostrar: vi.fn() } }] });
    TestBed.inject(Criacao).abrir();
    await Promise.resolve();
    fechados.next();
    await vi.waitFor(() => expect(abrir).toHaveBeenCalledWith(CriarPainel, {}));
  });
});
