import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APARENCIA_PADRAO } from '../../core/aparencia/aparencia';
import { AparenciaService } from '../../core/aparencia/aparencia.service';
import { EspacosService } from '../../core/espacos/espacos.service';
import { AparenciaTela } from './aparencia';

describe('AparenciaTela', () => {
  const estado = signal(APARENCIA_PADRAO);
  const aparencia = {
    aparencia: estado,
    enviandoImagem: signal(false),
    alterar: vi.fn(),
    restaurarPadrao: vi.fn(),
    enviarImagem: vi.fn(),
    removerImagem: vi.fn(),
  };
  let fixture: ComponentFixture<AparenciaTela>;

  beforeEach(() => {
    estado.set(APARENCIA_PADRAO);
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [AparenciaTela],
      providers: [
        { provide: AparenciaService, useValue: aparencia },
        {
          provide: EspacosService,
          useValue: { pessoal: computed(() => null), trabalhosAtivos: computed(() => []) },
        },
      ],
    });
    fixture = TestBed.createComponent(AparenciaTela);
  });

  function botoes() {
    fixture.detectChanges();
    return [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
  }

  it('marca o tema atual com aria-pressed', () => {
    estado.set({ ...APARENCIA_PADRAO, tema: 'escuro' });
    const escuro = botoes().find(
      (botao) => botao.textContent?.trim() === 'Escuro',
    ) as HTMLButtonElement;
    expect(escuro.getAttribute('aria-pressed')).toBe('true');
  });

  it('marca os cantos atuais com aria-pressed', () => {
    estado.set({ ...APARENCIA_PADRAO, cantos: 'redondos' });
    const redondos = botoes().find(
      (botao) => botao.textContent?.trim() === 'Redondos',
    ) as HTMLButtonElement;
    expect(redondos.getAttribute('aria-pressed')).toBe('true');
  });

  it('marca a fonte atual com aria-pressed', () => {
    estado.set({ ...APARENCIA_PADRAO, fonte: 'outfit' });
    const outfit = botoes().find((botao) =>
      botao.textContent?.includes('Outfit'),
    ) as HTMLButtonElement;
    expect(outfit.getAttribute('aria-pressed')).toBe('true');
  });

  it('marca o fundo atual com aria-pressed', () => {
    estado.set({ ...APARENCIA_PADRAO, fundo: 'pontilhado' });
    const pontilhado = botoes().find(
      (botao) => botao.textContent?.trim() === 'Pontilhado',
    ) as HTMLButtonElement;
    expect(pontilhado.getAttribute('aria-pressed')).toBe('true');
  });

  it('mostra o véu somente quando há imagem', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[type="range"]')).toBeNull();
    estado.set({ ...APARENCIA_PADRAO, imagem: { chave: 'fundo', largura: 1200, altura: 800 } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[type="range"]')).not.toBeNull();
  });

  it('chama o serviço ao clicar em Restaurar o padrão', () => {
    const botao = botoes().find(
      (item) => item.textContent?.trim() === 'Restaurar o padrão',
    ) as HTMLButtonElement;
    botao.click();
    expect(aparencia.restaurarPadrao).toHaveBeenCalledOnce();
  });
});
