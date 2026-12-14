import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaineisDeEvento } from '../../features/calendario/paineis-de-evento';
import { PaineisDeAtividade } from '../../features/atividades/paineis-de-atividade';
import { CriarPainel } from './criar';

describe('CriarPainel', () => {
  const fechar = vi.fn();
  const abrirNova = vi.fn();
  const abrirNovo = vi.fn();
  let fixture: ComponentFixture<CriarPainel>;
  beforeEach(() => {
    fechar.mockReset(); abrirNova.mockReset(); abrirNovo.mockReset();
    TestBed.configureTestingModule({ imports: [CriarPainel], providers: [
      { provide: MatDialogRef, useValue: { close: fechar } },
      { provide: PaineisDeAtividade, useValue: { abrirNova } },
      { provide: PaineisDeEvento, useValue: { abrirNovo } },
    ] });
    fixture = TestBed.createComponent(CriarPainel); fixture.detectChanges();
  });
  it('mostra Criar e os dois tipos', () => { expect(fixture.nativeElement.querySelector('h2')?.textContent?.trim()).toBe('Criar'); expect(fixture.nativeElement.textContent.replace(/\s+/g, ' ')).toContain('Atividade Vai para o quadroEvento Entra no calendário'); });
  it('fecha e abre atividade', () => { fixture.nativeElement.querySelectorAll('.escolha button')[0].click(); expect([fechar, abrirNova].map((fn) => fn.mock.calls.length)).toEqual([1, 1]); });
  it('fecha e abre evento sem data', () => { fixture.nativeElement.querySelectorAll('.escolha button')[1].click(); expect(fechar).toHaveBeenCalledOnce(); expect(abrirNovo).toHaveBeenCalledWith(); });
  it('fecha pelo botão Fechar', () => { (fixture.nativeElement.querySelector('.fechar') as HTMLButtonElement).click(); expect(fechar).toHaveBeenCalledOnce(); });
});
