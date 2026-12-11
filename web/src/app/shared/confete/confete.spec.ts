import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Confete } from './confete';

describe('Confete', () => {
  let animacoes: { onfinish: (() => void) | null }[];
  let animarOriginal: unknown;
  function preparar(reduzir: boolean) {
    animacoes = [];
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: reduzir })),
    );
    animarOriginal = (HTMLElement.prototype as { animate?: unknown }).animate;
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: () => {
        const animacao = { onfinish: null as (() => void) | null };
        animacoes.push(animacao);
        return animacao;
      },
    });
    TestBed.configureTestingModule({ providers: [Confete] });
    return TestBed.inject(Confete);
  }
  afterEach(() => {
    document.querySelectorAll('.confete').forEach((elemento) => elemento.remove());
    if (animarOriginal === undefined)
      delete (HTMLElement.prototype as { animate?: unknown }).animate;
    else
      Object.defineProperty(HTMLElement.prototype, 'animate', {
        configurable: true,
        value: animarOriginal,
      });
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });
  it('não cria nada com reduzir movimento', () => {
    preparar(true).soltar(null);
    expect(document.querySelectorAll('.confete')).toHaveLength(0);
  });
  it('cria 24 partículas no centro da origem', () => {
    const origem = document.createElement('button');
    vi.spyOn(origem, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      width: 40,
      height: 20,
      bottom: 40,
      right: 50,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    });
    preparar(false).soltar(origem);
    const primeira = document.querySelector<HTMLElement>('.confete')!;
    expect([
      document.querySelectorAll('.confete').length,
      primeira.style.left,
      primeira.style.top,
    ]).toEqual([24, '30px', '30px']);
  });
  it('usa o centro da janela sem origem', () => {
    preparar(false).soltar(null);
    const primeira = document.querySelector<HTMLElement>('.confete')!;
    expect([primeira.style.left, primeira.style.top]).toEqual([
      `${innerWidth / 2}px`,
      `${innerHeight / 2}px`,
    ]);
  });
  it('remove cada partícula ao fim da animação', () => {
    preparar(false).soltar(null);
    animacoes.forEach((animacao) => animacao.onfinish?.());
    expect(document.querySelectorAll('.confete')).toHaveLength(0);
  });
});
