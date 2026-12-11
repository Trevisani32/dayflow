import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Espaco } from '../../core/espacos/espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { SeletorDeEspaco } from './seletor-de-espaco';

describe('SeletorDeEspaco', () => {
  const espacos = signal<readonly Espaco[]>([]);
  const estado = signal<'pronto' | 'carregando'>('pronto');
  const atual = signal<{ tipo: 'tudo' | 'pessoal' | 'trabalhos' | 'trabalho'; id?: number }>({
    tipo: 'tudo',
  });
  const selecionar = vi.fn((selecao) => atual.set(selecao));
  let fixture: ComponentFixture<SeletorDeEspaco>;

  beforeEach(() => {
    espacos.set([
      { id: 1, tipo: 'PESSOAL', nome: 'Pessoal', cor: '#7c5cff', arquivado: false },
      { id: 2, tipo: 'TRABALHO', nome: 'Loja', cor: '#0f9b8e', arquivado: false },
    ]);
    estado.set('pronto');
    atual.set({ tipo: 'pessoal' });
    selecionar.mockClear();
    TestBed.configureTestingModule({
      imports: [SeletorDeEspaco],
      providers: [
        {
          provide: EspacosService,
          useValue: {
            estado,
            pessoal: computed(
              () => espacos().find((item) => item.tipo === 'PESSOAL' && !item.arquivado) ?? null,
            ),
            trabalhosAtivos: computed(() =>
              espacos().filter((item) => item.tipo === 'TRABALHO' && !item.arquivado),
            ),
          },
        },
        { provide: SelecaoDeEspaco, useValue: { selecao: atual, selecionar } },
      ],
    });
    fixture = TestBed.createComponent(SeletorDeEspaco);
  });

  it('marca a aba selecionada com aria-pressed', () => {
    fixture.detectChanges();
    const pessoal = [...fixture.nativeElement.querySelectorAll('button')].find(
      (botao: HTMLButtonElement) => botao.textContent?.trim() === 'Pessoal',
    ) as HTMLButtonElement;
    expect(pessoal.getAttribute('aria-pressed')).toBe('true');
  });

  it('esconde Trabalho quando não há trabalho ativo', () => {
    espacos.set([{ id: 1, tipo: 'PESSOAL', nome: 'Pessoal', cor: '#7c5cff', arquivado: false }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Trabalho');
  });

  it('mostra a segunda linha ao selecionar todos os trabalhos', () => {
    atual.set({ tipo: 'trabalhos' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-label="Qual trabalho"]')).not.toBeNull();
  });

  it('mostra a segunda linha ao selecionar um trabalho', () => {
    atual.set({ tipo: 'trabalho', id: 2 });
    fixture.detectChanges();
    const grupo = fixture.nativeElement.querySelector(
      '[aria-label="Qual trabalho"]',
    ) as HTMLElement;
    expect(grupo.textContent).toContain('Loja');
  });

  it('não mostra o grupo Espaço enquanto a carga não está pronta', () => {
    estado.set('carregando');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-label="Espaço"]')).toBeNull();
  });
});
