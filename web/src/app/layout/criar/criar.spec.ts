import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaineisDeEvento } from '../../features/calendario/paineis-de-evento';
import { PaineisDeAtividade } from '../../features/atividades/paineis-de-atividade';
import { PaineisDeAviso } from '../../features/avisos/paineis-de-aviso';
import { PaineisDeLista } from '../../features/checklists/paineis-de-lista';
import { PaineisDeMeta } from '../../features/metas/paineis-de-meta';
import { PaineisDeFinancas } from '../../features/financas/paineis-de-financas';
import { PaineisDeTempo } from '../../features/tempo/paineis-de-tempo';
import { CriarPainel } from './criar';

describe('CriarPainel', () => {
  const fechar = vi.fn();
  const abrirNova = vi.fn();
  const abrirNovo = vi.fn();
  const abrirNovoAviso = vi.fn();
  const abrirNovaLista = vi.fn();
  const abrirNovaMeta = vi.fn();
  const abrirNovoLancamento = vi.fn();
  const abrirNovaConta = vi.fn();
  const abrirRegistro = vi.fn();
  let fixture: ComponentFixture<CriarPainel>;
  beforeEach(() => {
    fechar.mockReset(); abrirNova.mockReset(); abrirNovo.mockReset(); abrirNovoAviso.mockReset(); abrirNovaLista.mockReset(); abrirNovaMeta.mockReset(); abrirNovoLancamento.mockReset(); abrirNovaConta.mockReset(); abrirRegistro.mockReset();
    TestBed.configureTestingModule({ imports: [CriarPainel], providers: [
      { provide: MatDialogRef, useValue: { close: fechar } },
      { provide: PaineisDeAtividade, useValue: { abrirNova } },
      { provide: PaineisDeEvento, useValue: { abrirNovo } },
      { provide: PaineisDeAviso, useValue: { abrirNovo: abrirNovoAviso } },
      { provide: PaineisDeLista, useValue: { abrirNova: abrirNovaLista } },
      { provide: PaineisDeMeta, useValue: { abrirNova: abrirNovaMeta } },
      { provide: PaineisDeFinancas, useValue: { abrirNovoLancamento, abrirNovaConta } },
      { provide: PaineisDeTempo, useValue: { abrirRegistro } },
    ] });
    fixture = TestBed.createComponent(CriarPainel); fixture.detectChanges();
  });
  it('mostra Criar e os oito tipos', () => { expect(fixture.nativeElement.querySelector('h2')?.textContent?.trim()).toBe('Criar'); expect(Array.from(fixture.nativeElement.querySelectorAll('.escolha button') as NodeListOf<HTMLButtonElement>).map((botao) => botao.textContent?.trim().split(' ')[0])).toEqual(['Atividade', 'Evento', 'Aviso', 'Lançamento', 'Conta', 'Meta', 'Checklist', 'Tempo']); });
  it('fecha e abre atividade', () => { fixture.nativeElement.querySelectorAll('.escolha button')[0].click(); expect([fechar, abrirNova].map((fn) => fn.mock.calls.length)).toEqual([1, 1]); });
  it('fecha e abre evento sem data', () => { fixture.nativeElement.querySelectorAll('.escolha button')[1].click(); expect(fechar).toHaveBeenCalledOnce(); expect(abrirNovo).toHaveBeenCalledWith(); });
  it('fecha e abre aviso', () => { fixture.nativeElement.querySelectorAll('.escolha button')[2].click(); expect([fechar, abrirNovoAviso].map((fn) => fn.mock.calls.length)).toEqual([1, 1]); });
  it('fecha e abre lançamento', () => { fixture.nativeElement.querySelectorAll('.escolha button')[3].click(); expect([fechar, abrirNovoLancamento].map((fn) => fn.mock.calls.length)).toEqual([1, 1]); });
  it('fecha e abre conta fixa', () => { fixture.nativeElement.querySelectorAll('.escolha button')[4].click(); expect([fechar, abrirNovaConta].map((fn) => fn.mock.calls.length)).toEqual([1, 1]); });
  it('fecha e abre meta', () => { fixture.nativeElement.querySelectorAll('.escolha button')[5].click(); expect([fechar, abrirNovaMeta].map((fn) => fn.mock.calls.length)).toEqual([1, 1]); });
  it('fecha e abre checklist', () => { fixture.nativeElement.querySelectorAll('.escolha button')[6].click(); expect([fechar, abrirNovaLista].map((fn) => fn.mock.calls.length)).toEqual([1, 1]); });
  it('fecha e abre o registro de Tempo', () => { fixture.nativeElement.querySelectorAll('.escolha button')[7].click(); expect([fechar, abrirRegistro].map((fn) => fn.mock.calls.length)).toEqual([1, 1]); });
  it('fecha pelo botão Fechar', () => { (fixture.nativeElement.querySelector('.fechar') as HTMLButtonElement).click(); expect(fechar).toHaveBeenCalledOnce(); });
});
