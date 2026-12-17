import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GraficoDeColunas } from './grafico-de-colunas';

class ObservadorFalso {
  static ultimo: ObservadorFalso | null = null;
  constructor(readonly callback: ResizeObserverCallback) { ObservadorFalso.ultimo = this; }
  observe = vi.fn();
  disconnect = vi.fn();
  unobserve = vi.fn();
}

describe('GraficoDeColunas', () => {
  let fixture: ComponentFixture<GraficoDeColunas>;
  let componente: GraficoDeColunas;
  const colunas = [{ curto: 'A', longo: 'Semana A' }, { curto: 'B', longo: 'Semana B' }, { curto: 'C', longo: 'Semana C' }, { curto: 'D', longo: 'Semana D' }];
  function criar(selecionavel = true): void {
    fixture = TestBed.createComponent(GraficoDeColunas);
    componente = fixture.componentInstance;
    fixture.componentRef.setInput('id', 'sem'); fixture.componentRef.setInput('titulo', 'Horas por semana'); fixture.componentRef.setInput('rotuloDaTabela', 'Semana'); fixture.componentRef.setInput('colunas', colunas); fixture.componentRef.setInput('series', [{ nome: 'Horas', cor: '#000', valores: [1, 2, 3, 4] }]); fixture.componentRef.setInput('selecionavel', selecionavel); fixture.componentRef.setInput('indices', [8, 9, 10, 11]); fixture.componentRef.setInput('selecionada', null); fixture.componentRef.setInput('emTabela', false); fixture.detectChanges();
  }
  beforeEach(() => { vi.stubGlobal('ResizeObserver', ObservadorFalso); TestBed.configureTestingModule({ imports: [GraficoDeColunas] }); criar(); });
  afterEach(() => { TestBed.resetTestingModule(); vi.unstubAllGlobals(); });

  it('deixa somente a última coluna no tabindex inicial', () => expect([...fixture.nativeElement.querySelectorAll('.hit')].map((item: Element) => item.getAttribute('tabindex'))).toEqual(['-1', '-1', '-1', '0']));
  it('move o foco com setas', () => { const ultimo = fixture.nativeElement.querySelector('[data-indice="3"]') as HTMLElement; ultimo.focus(); ultimo.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); expect(document.activeElement?.getAttribute('data-indice')).toBe('2'); });
  it('Home vai para a primeira coluna', () => { const ultimo = fixture.nativeElement.querySelector('[data-indice="3"]') as HTMLElement; ultimo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })); expect(document.activeElement?.getAttribute('data-indice')).toBe('0'); });
  it('End vai para a última coluna', () => { const primeira = fixture.nativeElement.querySelector('[data-indice="0"]') as HTMLElement; primeira.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })); expect(document.activeElement?.getAttribute('data-indice')).toBe('3'); });
  it('Enter emite o índice da semana', () => { const emitir = vi.fn(); componente.escolher.subscribe(emitir); (fixture.nativeElement.querySelector('[data-indice="1"]') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); expect(emitir).toHaveBeenCalledWith(9); });
  it('Enter na semana escolhida emite nulo', () => { fixture.componentRef.setInput('selecionada', 9); fixture.detectChanges(); const emitir = vi.fn(); componente.escolher.subscribe(emitir); (fixture.nativeElement.querySelector('[data-indice="1"]') as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true })); expect(emitir).toHaveBeenCalledWith(null); });
  it('não emite Enter quando não é selecionável', () => { criar(false); const emitir = vi.fn(); componente.escolher.subscribe(emitir); (fixture.nativeElement.querySelector('[data-indice="1"]') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); expect(emitir).not.toHaveBeenCalled(); });
  it('expõe aria-pressed para seleção', () => { fixture.componentRef.setInput('selecionada', 9); fixture.detectChanges(); expect((fixture.nativeElement.querySelector('[data-indice="1"]') as HTMLElement).getAttribute('aria-pressed')).toBe('true'); });
  it('mostra dica no foco com total quando há séries', () => { fixture.componentRef.setInput('series', [{ nome: 'A', cor: '#000', valores: [1, 2, 3, 4] }, { nome: 'B', cor: '#111', valores: [1, 1, 1, 1] }]); fixture.detectChanges(); (fixture.nativeElement.querySelector('[data-indice="1"]') as HTMLElement).focus(); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Total'); });
  it('remove a dica no blur', () => { const alvo = fixture.nativeElement.querySelector('[data-indice="1"]') as HTMLElement; alvo.focus(); alvo.dispatchEvent(new FocusEvent('blur', { bubbles: true })); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.dica')).toBeNull(); });
  it('troca para tabela e preserva o cabeçalho Total', () => { const alternar = vi.fn(); componente.alternarTabela.subscribe(alternar); (fixture.nativeElement.querySelector('.lk-t') as HTMLButtonElement).click(); expect(alternar).toHaveBeenCalledOnce(); fixture.componentRef.setInput('emTabela', true); fixture.componentRef.setInput('series', [{ nome: 'A', cor: '#000', valores: [1, 2, 3, 4] }, { nome: 'B', cor: '#111', valores: [1, 1, 1, 1] }]); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('table')?.textContent).toContain('Total'); });
  it('observa de novo a figura atual ao voltar ao gráfico', async () => { fixture.componentRef.setInput('emTabela', true); fixture.detectChanges(); fixture.componentRef.setInput('emTabela', false); fixture.detectChanges(); await Promise.resolve(); expect(ObservadorFalso.ultimo?.observe).toHaveBeenCalled(); });
  it('cria outro ResizeObserver para a nova figura ao voltar ao gráfico', async () => { const inicial = ObservadorFalso.ultimo; fixture.componentRef.setInput('emTabela', true); fixture.detectChanges(); fixture.componentRef.setInput('emTabela', false); fixture.detectChanges(); await Promise.resolve(); expect(ObservadorFalso.ultimo).not.toBe(inicial); });
  it('mostra eixos, faixa de seleção e hit com a altura inteira do gráfico', () => { const grafico = fixture.nativeElement.querySelector('.graf') as HTMLElement; expect(grafico.querySelectorAll('.eixo').length).toBeGreaterThan(4); expect(grafico.querySelector('.base')).not.toBeNull(); expect(grafico.querySelectorAll('.banda')).toHaveLength(4); expect(grafico.querySelector('.hit')?.getAttribute('height')).toBe('220'); });
});
