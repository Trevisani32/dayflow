import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { NAVEGACAO } from '../navegacao';
import { Lateral } from './lateral';

describe('Lateral', () => {
  let fixture: ComponentFixture<Lateral>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Lateral],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { usuario: signal(null), sair: () => ({ subscribe: vi.fn() }) },
        },
      ],
    });
    fixture = TestBed.createComponent(Lateral);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('mostra as telas principais na navegação', () => {
    const rotulos = [
      ...fixture.nativeElement.querySelectorAll('nav[aria-label="Principal"] a'),
    ].map((element: Element) => element.textContent?.trim());
    expect(rotulos).toEqual(['Hoje', 'Atividades', 'Calendário', 'Metas e sonhos', 'Desempenho', 'Avisos', 'Checklists', 'Finanças', 'Configuração']);
  });

  it('mantém Aparência no rodapé', () => {
    const rodape = fixture.nativeElement.querySelector('.lat-pe') as HTMLElement;
    expect(rodape.textContent).toContain('Aparência');
    expect((rodape.querySelector('a') as HTMLAnchorElement).getAttribute('href')).toBe(
      '/aparencia',
    );
  });

  it('recolhe por clique, atualiza aria-expanded e persiste a escolha', () => {
    const botao = fixture.nativeElement.querySelector('button.recolher') as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();

    expect(botao.getAttribute('aria-expanded')).toBe('false');
    expect(localStorage.getItem('dayflow:lateral')).toBe('recolhida');
  });

  it('posiciona Desempenho depois de Metas e sonhos com o icone grafico', () => {
    const rotulos = NAVEGACAO.filter((item) => item.lugar === 'principal').map((item) => item.rotulo);
    const desempenho = NAVEGACAO.find((item) => item.rota === '/desempenho');

    expect(rotulos.indexOf('Desempenho')).toBe(rotulos.indexOf('Metas e sonhos') + 1);
    expect(desempenho?.icone).toBe('grafico');
  });

  it('mantem Desempenho fora da barra de baixo', () => {
    const itensDaBarra = NAVEGACAO.filter((item) => item.naBarraDeBaixo).map((item) => item.rota);

    expect(itensDaBarra).not.toContain('/desempenho');
    expect(NAVEGACAO.find((item) => item.rota === '/desempenho')?.naBarraDeBaixo).toBe(false);
  });
});
