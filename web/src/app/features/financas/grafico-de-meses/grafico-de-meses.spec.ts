import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import type { MovimentoDoMes } from '../../../core/financas/financas';
import { GraficoDeMeses } from './grafico-de-meses';

class Observador {
  static largura = 640;
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe(): void {
    this.callback(
      [{ contentRect: { width: Observador.largura } } as ResizeObserverEntry],
      this as unknown as ResizeObserver,
    );
  }
  disconnect(): void {
    return;
  }
  unobserve(): void {
    return;
  }
}
const movimento: readonly MovimentoDoMes[] = Array.from({ length: 12 }, (_, indice) => ({
  mes: `2026-${String(indice + 1).padStart(2, '0')}`,
  receitas: 1000 + indice,
  despesas: 500 + indice,
}));

describe('GraficoDeMeses', () => {
  let fixture: ComponentFixture<GraficoDeMeses>;
  async function criar(): Promise<void> {
    globalThis.ResizeObserver = Observador as unknown as typeof ResizeObserver;
    TestBed.configureTestingModule({ imports: [GraficoDeMeses] });
    fixture = TestBed.createComponent(GraficoDeMeses);
    fixture.componentRef.setInput('movimento', movimento);
    fixture.componentRef.setInput('mesAtual', '2026-12');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  afterEach(() => {
    TestBed.resetTestingModule();
    Observador.largura = 640;
    delete (globalThis as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
  });
  it('renderiza as três séries de retângulos', async () => {
    await criar();
    expect(fixture.nativeElement.querySelectorAll('rect.rec')).toHaveLength(12);
    expect(fixture.nativeElement.querySelectorAll('rect.des')).toHaveLength(12);
    expect(fixture.nativeElement.querySelectorAll('rect.hit')).toHaveLength(12);
  });
  it('expõe mês, receitas e despesas no rótulo acessível', async () => {
    await criar();
    expect(fixture.nativeElement.querySelector('rect.hit')?.getAttribute('aria-label')).toContain(
      'receitas R$',
    );
    expect(fixture.nativeElement.querySelector('rect.hit')?.getAttribute('aria-label')).toContain(
      'despesas R$',
    );
  });
  it('deixa somente o último mês na ordem de tabulação', async () => {
    await criar();
    expect(
      Array.from(fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<Element>).filter(
        (item) => item.getAttribute('tabindex') === '0',
      ),
    ).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('rect.hit')[11]?.getAttribute('tabindex')).toBe(
      '0',
    );
  });
  it('move foco e dica para o mês anterior', async () => {
    await criar();
    const hits = fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>;
    hits[11].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
    expect(document.activeElement).toBe(hits[10]);
    expect(fixture.nativeElement.querySelector('.dica.on')?.textContent).toContain(
      'Novembro de 2026',
    );
  });
  it('atende Home e End', async () => {
    await criar();
    const hits = fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>;
    hits[5].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(document.activeElement).toBe(hits[0]);
    hits[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement).toBe(hits[11]);
  });
  it('mantém o foco no último mês com ArrowRight', async () => {
    await criar();
    const hits = fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>;
    hits[11].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.ativo()).toBe(11);
    expect(fixture.nativeElement.querySelector('.dica.on')).not.toBeNull();
  });
  it('mantem a dica do ultimo mes dentro da figura', async () => {
    await criar();
    const hits = fixture.nativeElement.querySelectorAll('rect.hit') as NodeListOf<HTMLElement>;
    hits[11].dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    const esquerda = Number.parseFloat(
      (fixture.nativeElement.querySelector('.dica.on') as HTMLElement).style.left,
    );
    expect(esquerda).toBeLessThanOrEqual(fixture.componentInstance.largura() - 260);
  });
  it('mostra e esconde dica com o ponteiro', async () => {
    await criar();
    const hit = fixture.nativeElement.querySelector('rect.hit') as HTMLElement;
    hit.dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dica.on')?.textContent).toContain(
      'Janeiro de 2026',
    );
    hit.dispatchEvent(new Event('pointerleave'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dica.on')).toBeNull();
  });
  it('alterna para tabela de doze meses', async () => {
    await criar();
    const botao = fixture.nativeElement.querySelector('.lk-t') as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('table.t-des tbody tr')).toHaveLength(12);
    expect(botao.textContent?.trim()).toBe('Ver gráfico');
    expect(botao.getAttribute('aria-pressed')).toBe('true');
  });
  it('mede novamente a figura ao voltar da tabela para o gráfico', async () => {
    await criar();
    (fixture.nativeElement.querySelector('.lk-t') as HTMLButtonElement).click();
    fixture.detectChanges();
    Observador.largura = 320;
    (fixture.nativeElement.querySelector('.lk-t') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.largura()).toBe(320);
    expect(fixture.nativeElement.querySelectorAll('rect.hit')).toHaveLength(12);
    expect(fixture.nativeElement.querySelectorAll('svg text').length).toBeGreaterThan(0);
  });
  it('renderiza o SVG diretamente no template', async () => {
    await criar();
    const retangulo = fixture.nativeElement.querySelector('rect.hit') as Element;
    expect(retangulo.getAttributeNames().some((nome) => nome.startsWith('_ngcontent-'))).toBe(true);
    expect(fixture.nativeElement.querySelector('[innerHTML]')).toBeNull();
  });
});
