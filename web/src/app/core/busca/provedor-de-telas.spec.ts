import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProvedorDeTelas } from './provedor-de-telas';

describe('ProvedorDeTelas', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ProvedorDeTelas, { provide: Router, useValue: { navigateByUrl: vi.fn() } }],
    });
  });

  it('acha Configuração por ajustes', async () => {
    const itens = await firstValueFrom(TestBed.inject(ProvedorDeTelas).itens('ajustes'));
    expect(itens.map((item) => item.titulo)).toContain('Ir para Configuração');
  });

  it('acha Calendário por agenda', async () => {
    const itens = await firstValueFrom(TestBed.inject(ProvedorDeTelas).itens('agenda'));
    expect(itens.map((item) => item.titulo)).toContain('Ir para Calendário');
  });
  it('acha Avisos por mural', async () => { const itens = await firstValueFrom(TestBed.inject(ProvedorDeTelas).itens('mural')); expect(itens.map((item) => item.titulo)).toContain('Ir para Avisos'); });
  it('acha Checklists por compras', async () => { const itens = await firstValueFrom(TestBed.inject(ProvedorDeTelas).itens('compras')); expect(itens.map((item) => item.titulo)).toContain('Ir para Checklists'); });
});
