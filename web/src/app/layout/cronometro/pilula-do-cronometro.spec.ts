import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EspacosService } from '../../core/espacos/espacos.service';
import { CronometroService } from '../../core/tempo/cronometro.service';
import { PilulaDoCronometro } from './pilula-do-cronometro';

describe('PilulaDoCronometro', () => {
  const cronometro = signal<{ espacoId: number; atividadeId: number | null; atividadeTitulo: string | null; iniciadoEm: string } | null>(null);
  const ocupado = signal(false);
  const carregar = vi.fn().mockResolvedValue(undefined);
  const parar = vi.fn();
  const decorrido = vi.fn(() => 65_000);
  let fixture: ComponentFixture<PilulaDoCronometro>;
  function criar(): void { TestBed.configureTestingModule({ imports: [PilulaDoCronometro], providers: [{ provide: CronometroService, useValue: { cronometro, ocupado, carregar, parar, decorrido } }, { provide: EspacosService, useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123456' }]) } }] }); fixture = TestBed.createComponent(PilulaDoCronometro); fixture.detectChanges(); }
  beforeEach(() => { vi.useFakeTimers(); carregar.mockReset(); parar.mockReset(); decorrido.mockReset(); decorrido.mockReturnValue(65_000); cronometro.set(null); ocupado.set(false); criar(); });
  afterEach(() => { fixture.destroy(); TestBed.resetTestingModule(); vi.useRealTimers(); });
  it('some sem cronômetro', () => expect(fixture.nativeElement.querySelector('.cron')).toBeNull());
  it('mostra o nome da atividade', () => { cronometro.set({ espacoId: 1, atividadeId: 2, atividadeTitulo: 'Relatório', iniciadoEm: '2026-12-16T12:00:00Z' }); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.cron')?.textContent).toContain('Relatório'); });
  it('usa o nome do espaço quando não há atividade', () => { cronometro.set({ espacoId: 1, atividadeId: null, atividadeTitulo: null, iniciadoEm: '2026-12-16T12:00:00Z' }); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.cron')?.textContent).toContain('Pessoal'); });
  it('aplica a cor do espaço', () => { cronometro.set({ espacoId: 1, atividadeId: null, atividadeTitulo: null, iniciadoEm: '2026-12-16T12:00:00Z' }); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.cron')?.style.getPropertyValue('--c')).toBe('#123456'); });
  it('avança o relógio enquanto há cronômetro', () => { decorrido.mockReturnValueOnce(5_000).mockReturnValueOnce(6_000); cronometro.set({ espacoId: 1, atividadeId: null, atividadeTitulo: null, iniciadoEm: '2026-12-16T12:00:00Z' }); fixture.detectChanges(); vi.advanceTimersByTime(1_000); fixture.detectChanges(); expect(decorrido).toHaveBeenCalledTimes(2); });
  it('desabilita Parar ocupado e limpa o intervalo quando some', () => { cronometro.set({ espacoId: 1, atividadeId: null, atividadeTitulo: null, iniciadoEm: '2026-12-16T12:00:00Z' }); ocupado.set(true); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('button')?.disabled).toBe(true); cronometro.set(null); fixture.detectChanges(); vi.advanceTimersByTime(2_000); expect(fixture.nativeElement.querySelector('.cron')).toBeNull(); });
});
