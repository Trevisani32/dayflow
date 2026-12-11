import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AGORA } from './agora';
import { Relogio } from './relogio';

describe('Relogio', () => {
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });
  it('começa no AGORA fornecido', () => {
    const agora = new Date('2026-12-10T12:00:00Z');
    TestBed.configureTestingModule({ providers: [{ provide: AGORA, useValue: agora }] });
    expect(TestBed.inject(Relogio).agora()).toBe(agora);
  });
  it('avança a cada minuto', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
    TestBed.configureTestingModule({
      providers: [{ provide: AGORA, useValue: new Date('2026-12-10T11:59:00Z') }],
    });
    const relogio = TestBed.inject(Relogio);
    vi.advanceTimersByTime(60_000);
    expect(relogio.agora().toISOString()).toBe('2026-12-10T12:01:00.000Z');
  });
  it('atualiza ao voltar para a aba', () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [{ provide: AGORA, useValue: new Date('2026-12-10T11:00:00Z') }],
    });
    const relogio = TestBed.inject(Relogio);
    vi.setSystemTime(new Date('2026-12-10T13:00:00Z'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(relogio.agora().toISOString()).toBe('2026-12-10T13:00:00.000Z');
  });
});
