import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RegistroDaMeta } from '../../../../../core/metas/meta';
import { GraficoDeEvolucao } from './evolucao';

const desconectar = vi.fn();
class ObservadorDeTeste {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe(alvo: Element): void { void alvo; this.callback([{ contentRect: { width: 494 } } as ResizeObserverEntry], this as unknown as ResizeObserver); }
  disconnect(): void { desconectar(); }
  unobserve(): void { return; }
}

function registro(id: number, data: string, valor: number): RegistroDaMeta { return { id, data, valor }; }

describe('GraficoDeEvolucao', () => {
  let fixture: ComponentFixture<GraficoDeEvolucao>;

  async function criar(registros: readonly RegistroDaMeta[]) {
    globalThis.ResizeObserver = ObservadorDeTeste as unknown as typeof ResizeObserver;
    TestBed.configureTestingModule({ imports: [GraficoDeEvolucao] });
    fixture = TestBed.createComponent(GraficoDeEvolucao);
    fixture.componentRef.setInput('registros', registros);
    fixture.componentRef.setInput('alvo', 10);
    fixture.componentRef.setInput('unidade', 'livros');
    fixture.componentRef.setInput('hoje', '2026-12-10');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => { TestBed.resetTestingModule(); delete (globalThis as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver; desconectar.mockClear(); });

  it('não mostra svg sem registros', async () => { await criar([]); expect(fixture.nativeElement.querySelector('svg')).toBeNull(); });
  it('renderiza um alvo e a linha do gráfico', async () => { await criar([registro(1, '2026-12-01', 2)]); expect(fixture.nativeElement.querySelector('line.alvo')).not.toBeNull(); expect(fixture.nativeElement.querySelector('path.lin')).not.toBeNull(); });
  it('deixa somente o último ponto na ordem de tabulação', async () => { await criar([registro(1, '2026-12-01', 2), registro(2, '2026-12-02', 3), registro(3, '2026-12-03', 4)]); expect(Array.from(fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>).map((item) => item.getAttribute('tabindex'))).toEqual(['-1', '-1', '0']); });
  it('move o foco para o anterior com ArrowLeft', async () => { await criar([registro(1, '2026-12-01', 2), registro(2, '2026-12-02', 3)]); const pontos = fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>; pontos[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); expect(document.activeElement).toBe(pontos[0]); });
  it('leva o foco ao primeiro com Home', async () => { await criar([registro(1, '2026-12-01', 2), registro(2, '2026-12-02', 3)]); const pontos = fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>; pontos[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })); expect(document.activeElement).toBe(pontos[0]); });
  it('leva o foco ao último com End', async () => { await criar([registro(1, '2026-12-01', 2), registro(2, '2026-12-02', 3)]); const pontos = fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>; pontos[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })); expect(document.activeElement).toBe(pontos[1]); });
  it('mantém a dica fora da árvore acessível', async () => { await criar([registro(1, '2026-12-01', 2)]); expect(fixture.nativeElement.querySelector('.dica')?.getAttribute('aria-hidden')).toBe('true'); });
  it('mostra a dica ao focar um ponto', async () => { await criar([registro(1, '2026-12-01', 2)]); const ponto = fixture.nativeElement.querySelector('rect.hit') as HTMLElement; ponto.dispatchEvent(new FocusEvent('focus')); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.dica')?.classList.contains('on')).toBe(true); expect(fixture.nativeElement.querySelector('.dica')?.textContent).toContain('1 de dezembro de 2026'); });
  it('expõe o rótulo do ponto, o alvo e o último ponto no x de hoje', async () => { await criar([registro(1, '2026-03-05', 3)]); expect(fixture.nativeElement.querySelector('rect.hit')?.getAttribute('aria-label')).toBe('05/03/2026: 3 livros'); const textos = Array.from(fixture.nativeElement.querySelectorAll('text')) as SVGTextElement[]; const alvo = textos.find((texto) => texto.textContent?.trim() === 'Alvo: 10'); expect(alvo?.getAttribute('x')).toBe('10'); const ponto = fixture.nativeElement.querySelector('.pt') as SVGCircleElement; const fim = textos.find((texto) => texto.textContent?.trim() === 'hoje'); expect(ponto.getAttribute('cx')).toBe(fim?.getAttribute('x')); });
  it('remove a dica no blur', async () => { await criar([registro(1, '2026-12-01', 2)]); const ponto = fixture.nativeElement.querySelector('rect.hit') as HTMLElement; ponto.dispatchEvent(new FocusEvent('focus')); ponto.dispatchEvent(new FocusEvent('blur')); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.dica')?.classList.contains('on')).toBe(false); });
  it('desconecta o observador ao destruir o componente', async () => { await criar([registro(1, '2026-12-01', 2)]); fixture.destroy(); expect(desconectar).toHaveBeenCalledOnce(); });
  it('renderiza a figura vazia sem ResizeObserver', async () => { delete (globalThis as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver; TestBed.configureTestingModule({ imports: [GraficoDeEvolucao] }); fixture = TestBed.createComponent(GraficoDeEvolucao); fixture.componentRef.setInput('registros', [registro(1, '2026-12-01', 2)]); fixture.componentRef.setInput('alvo', 10); fixture.componentRef.setInput('hoje', '2026-12-10'); fixture.detectChanges(); await fixture.whenStable(); expect(fixture.nativeElement.querySelector('div.fig')).not.toBeNull(); expect(fixture.nativeElement.querySelector('svg')).toBeNull(); });
  it('cobre o gráfico com faixas de toque sem buracos', async () => { await criar([registro(1, '2026-12-01', 2), registro(2, '2026-12-02', 3), registro(3, '2026-12-10', 4)]); const faixas = Array.from(fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<SVGRectElement>).map((rect) => ({ x: Number(rect.getAttribute('x')), largura: Number(rect.getAttribute('width')) })); for (let indice = 1; indice < faixas.length; indice += 1) expect(faixas[indice]!.x).toBeCloseTo(faixas[indice - 1]!.x + faixas[indice - 1]!.largura, 5); });
  it('mantém o último ponto selecionado ao avançar para a direita', async () => { await criar([registro(1, '2026-12-01', 2), registro(2, '2026-12-02', 3)]); const pontos = fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>; pontos[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); expect(fixture.componentInstance.ativo()).toBe(1); });
  it('põe a dica à esquerda de pontos na metade direita', async () => { await criar([registro(1, '2026-12-01', 2), registro(2, '2026-12-10', 3)]); expect(fixture.componentInstance.esquerdaDica(1)).toBe(true); expect(fixture.componentInstance.esquerdaDica(0)).toBe(false); });
  it('impede a rolagem da página nas teclas de navegação', async () => { await criar([registro(1, '2026-12-01', 2), registro(2, '2026-12-02', 3)]); const pontos = fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>; const evento = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }); pontos[1].dispatchEvent(evento); expect(evento.defaultPrevented).toBe(true); });
});
