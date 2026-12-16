import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BarrasComTabela, LinhaDeBarra } from './barras-com-tabela';

const despesas: readonly LinhaDeBarra[] = [
  { id: 1, nome: 'Moradia', valor: 300, largura: 100 },
  { id: 2, nome: 'Lazer', valor: 150, largura: 50 },
  { id: 3, nome: 'Mercado', valor: 150, largura: 50 },
];

describe('BarrasComTabela', () => {
  let fixture: ComponentFixture<BarrasComTabela>;
  function criar(
    linhas: readonly LinhaDeBarra[] = despesas,
    tipo: 'despesas' | 'orcamento' = 'despesas',
  ): void {
    fixture = TestBed.createComponent(BarrasComTabela);
    fixture.componentRef.setInput(
      'titulo',
      tipo === 'despesas' ? 'Despesas por categoria' : 'Orçamento',
    );
    fixture.componentRef.setInput('tipo', tipo);
    fixture.componentRef.setInput('linhas', linhas);
    fixture.componentRef.setInput('vazio', 'Nenhum limite definido.');
    fixture.detectChanges();
  }
  beforeEach(() => TestBed.configureTestingModule({ imports: [BarrasComTabela] }));
  it('omits the separator when no projected action exists', () => {
    criar();
    expect(
      (fixture.nativeElement.querySelector('h2 small') as HTMLElement).textContent
        ?.replace(/\s+/gu, ' ')
        .trim(),
    ).toBe('Ver tabela');
  });
  it('resets the active row when the lines change', () => {
    criar();
    (fixture.nativeElement.querySelectorAll('div.r')[2] as HTMLElement).dispatchEvent(
      new Event('focus'),
    );
    fixture.componentRef.setInput('linhas', [despesas[0]!]);
    fixture.detectChanges();
    expect(fixture.componentInstance.ativa()).toBe(0);
    expect(fixture.nativeElement.querySelector('div.r')?.getAttribute('tabindex')).toBe('0');
  });
  it('keeps the budget chip inside the value element', () => {
    criar([{ id: 1, nome: 'Lazer', valor: 68, limite: 100, largura: 68 }], 'orcamento');
    expect(fixture.nativeElement.querySelector('div.r > b .chip')).not.toBeNull();
  });
  it('cria uma linha acessível por barra e inicia na primeira', () => {
    criar();
    const linhas = fixture.nativeElement.querySelectorAll(
      'div.r[role="listitem"]',
    ) as NodeListOf<Element>;
    expect(linhas).toHaveLength(3);
    expect(linhas[0].querySelector('span.t')?.getAttribute('aria-hidden')).toBe('true');
    expect(Array.from(linhas).map((linha: Element) => linha.getAttribute('tabindex'))).toEqual([
      '0',
      '-1',
      '-1',
    ]);
  });
  it('mostra a dica associada à linha que recebe foco', async () => {
    criar();
    (fixture.nativeElement.querySelectorAll('div.r')[1] as HTMLElement).focus();
    await Promise.resolve();
    fixture.detectChanges();
    const dica = fixture.nativeElement.querySelector('.dica.on') as HTMLElement;
    expect(dica.textContent).toContain('Lazer');
    expect(dica.textContent).toContain('R$ 150,00');
    expect(dica.textContent).toContain('25% das despesas do mês');
    expect(
      fixture.nativeElement.querySelectorAll('div.r')[1].getAttribute('aria-describedby'),
    ).toBe(dica.id);
  });
  it('move foco e dica pelas setas sem sair da última linha', () => {
    criar();
    const linhas = fixture.nativeElement.querySelectorAll('div.r') as NodeListOf<HTMLElement>;
    linhas[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.ativa()).toBe(2);
    linhas[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(fixture.componentInstance.ativa()).toBe(2);
    linhas[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(fixture.componentInstance.ativa()).toBe(1);
  });
  it('atende Home e End', () => {
    criar();
    const linha = fixture.nativeElement.querySelectorAll('div.r')[1] as HTMLElement;
    linha.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(fixture.componentInstance.ativa()).toBe(2);
    linha.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(fixture.componentInstance.ativa()).toBe(0);
  });
  it('mantém a primeira barra no ArrowUp e move o foco com ArrowDown', () => {
    criar();
    const linhas = fixture.nativeElement.querySelectorAll('div.r') as NodeListOf<HTMLElement>;
    linhas[0].focus();
    linhas[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(fixture.componentInstance.ativa()).toBe(0);
    linhas[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(linhas[1]);
  });
  it('mostra e esconde dica com ponteiro e perda de foco', async () => {
    criar();
    const linha = fixture.nativeElement.querySelector('div.r') as HTMLElement;
    linha.dispatchEvent(new Event('pointerenter'));
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dica.on')).not.toBeNull();
    linha.dispatchEvent(new Event('pointerleave'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dica.on')).toBeNull();
    linha.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    linha.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dica.on')).toBeNull();
  });
  it('alterna entre barras e tabela', () => {
    criar();
    const botao = fixture.nativeElement.querySelector('.lk-t') as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('table.t-des tbody tr')).toHaveLength(3);
    expect(botao.textContent?.trim()).toBe('Ver gráfico');
    expect(botao.getAttribute('aria-pressed')).toBe('true');
    botao.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('div.r')).toHaveLength(3);
  });
  it('mostra o limite, não o gasto, na última coluna da tabela do orçamento', () => {
    criar(
      [{ id: 1, nome: 'Lazer', valor: 150, limite: 100, largura: 100, acima: true }],
      'orcamento',
    );
    (fixture.nativeElement.querySelector('.lk-t') as HTMLButtonElement).click();
    fixture.detectChanges();
    const colunas = fixture.nativeElement.querySelectorAll('tbody td');
    expect(colunas[2]?.textContent?.trim()).toBe('R$ 100,00');
  });
  it('mostra estouro com a classe acima, dica e coluna destacada', async () => {
    criar(
      [{ id: 1, nome: 'Lazer', valor: 150, limite: 100, largura: 100, acima: true }],
      'orcamento',
    );
    const linha = fixture.nativeElement.querySelector('div.r') as HTMLElement;
    expect(lineHasClass(linha, 'acima')).toBe(true);
    expect(fixture.nativeElement.querySelector('.estouro')).toBeNull();
    linha.dispatchEvent(new Event('focus'));
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dica')?.textContent).toContain(
      'R$ 50,00 acima do limite',
    );
    (fixture.nativeElement.querySelector('.lk-t') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('td.v.acima')).not.toBeNull();
  });
  it('descreve orçamento dentro do limite', async () => {
    criar([{ id: 1, nome: 'Lazer', valor: 68, limite: 100, largura: 68 }], 'orcamento');
    (fixture.nativeElement.querySelector('div.r') as HTMLElement).dispatchEvent(new Event('focus'));
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dica')?.textContent).toContain('68% do limite');
  });
  it('não oferece tabela quando não há linhas', () => {
    criar([], 'orcamento');
    expect(fixture.nativeElement.querySelector('.lk-t')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Nenhum limite definido.');
  });
  it('posiciona a dica dentro do corpo e limita a lateral', async () => {
    criar([{ ...despesas[1]!, largura: 100 }]);
    const corpo = fixture.nativeElement.querySelector('.corpo') as HTMLElement;
    const linha = fixture.nativeElement.querySelector('div.r') as HTMLElement;
    const barra = linha.querySelector('.t') as HTMLElement;
    fixture.componentInstance.mostrar(0);
    fixture.detectChanges();
    const dica = fixture.nativeElement.querySelector('.dica') as HTMLElement;
    vi.spyOn(corpo, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      left: 0,
      width: 400,
      height: 200,
    } as DOMRect);
    vi.spyOn(linha, 'getBoundingClientRect').mockReturnValue({
      top: 4,
      left: 0,
      width: 400,
      height: 24,
      bottom: 28,
    } as DOMRect);
    vi.spyOn(barra, 'getBoundingClientRect').mockReturnValue({
      top: 4,
      left: 120,
      width: 200,
      height: 12,
    } as DOMRect);
    vi.spyOn(dica, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      left: 0,
      width: 160,
      height: 48,
    } as DOMRect);
    fixture.componentInstance.mostrar(0);
    await Promise.resolve();
    fixture.detectChanges();
    expect(dica.style.top).toBe('34px');
    expect(dica.style.left).toBe('240px');
    expect(dica.parentElement).toBe(corpo);
  });
  it('mantém tooltip fora da lista de barras', async () => {
    criar();
    (fixture.nativeElement.querySelector('div.r') as HTMLElement).dispatchEvent(new Event('focus'));
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.barras [role="tooltip"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.corpo > .dica')).not.toBeNull();
  });
  it('positions the tooltip on its first display', async () => {
    criar([{ ...despesas[1]!, largura: 100 }]);
    const corpo = fixture.nativeElement.querySelector('.corpo') as HTMLElement;
    const linha = fixture.nativeElement.querySelector('div.r') as HTMLElement;
    const barra = linha.querySelector('.t') as HTMLElement;
    vi.spyOn(corpo, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      left: 0,
      width: 400,
      height: 200,
    } as DOMRect);
    vi.spyOn(linha, 'getBoundingClientRect').mockReturnValue({
      top: 4,
      left: 0,
      width: 400,
      height: 24,
      bottom: 28,
    } as DOMRect);
    vi.spyOn(barra, 'getBoundingClientRect').mockReturnValue({
      top: 4,
      left: 120,
      width: 200,
      height: 12,
    } as DOMRect);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      left: 0,
      width: 160,
      height: 48,
    } as DOMRect);
    linha.dispatchEvent(new Event('focus'));
    await Promise.resolve();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('.dica') as HTMLElement).style.top).toBe('34px');
  });
});

function lineHasClass(linha: Element, classe: string): boolean {
  return linha.classList.contains(classe);
}
