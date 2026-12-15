import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Checklist } from './checklist';

afterEach(() => TestBed.resetTestingModule());

describe('Checklist', () => {
  function criar(itens = [{ id: 1, texto: 'Ler', feito: false }]) {
    TestBed.configureTestingModule({ imports: [Checklist] });
    const fixture = TestBed.createComponent(Checklist);
    fixture.componentRef.setInput('itens', itens);
    fixture.componentRef.setInput('cor', '#7c5cff');
    fixture.detectChanges();
    return fixture;
  }

  it('renderiza a marcação de itens feitos e pendentes', () => {
    const fixture = criar([{ id: 1, texto: 'Ler', feito: false }, { id: 2, texto: 'Enviar', feito: true }]);
    const caixas = fixture.nativeElement.querySelectorAll('input[type=checkbox]') as NodeListOf<HTMLInputElement>;
    expect(caixas[0]?.checked).toBe(false);
    expect(caixas[1]?.checked).toBe(true);
  });

  it('emite item e estado na mudança', () => {
    const fixture = criar();
    const emitir = vi.spyOn(fixture.componentInstance.marcar, 'emit');
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.checked = true;
    input.dispatchEvent(new Event('change'));
    expect(emitir).toHaveBeenCalledWith({ item: { id: 1, texto: 'Ler', feito: false }, feito: true });
  });

  it('expõe remoção com rótulo acessível', () => {
    const fixture = criar();
    const emitir = vi.spyOn(fixture.componentInstance.remover, 'emit');
    const botao = fixture.nativeElement.querySelector('button.x') as HTMLButtonElement;
    botao.click();
    expect(botao.getAttribute('aria-label')).toBe('Remover Ler');
    expect(emitir).toHaveBeenCalledWith({ id: 1, texto: 'Ler', feito: false });
  });

  it('adiciona texto aparado e limpa campo', () => {
    const fixture = criar();
    const emitir = vi.spyOn(fixture.componentInstance.adicionar, 'emit');
    const campo = fixture.nativeElement.querySelector('#novo-item') as HTMLInputElement;
    campo.value = '  Enviar  ';
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    expect(emitir).toHaveBeenCalledWith('Enviar');
    expect(campo.value).toBe('');
  });

  it('não emite adição em branco', () => {
    const fixture = criar();
    const emitir = vi.spyOn(fixture.componentInstance.adicionar, 'emit');
    fixture.componentInstance.aoAdicionar('   ');
    expect(emitir).not.toHaveBeenCalled();
  });

  it('aplica cor e contraste no contêiner', () => {
    const fixture = criar();
    const estilo = fixture.nativeElement.querySelector('div').style;
    expect(estilo.getPropertyValue('--c')).toBe('#7c5cff');
    expect(estilo.getPropertyValue('--on')).not.toBe('');
  });

  it('mantém o DOM da atividade sem controles de ordem', () => {
    const fixture = criar();
    expect(fixture.nativeElement.querySelector('[data-item]')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('[data-mover]')).toHaveLength(0);
    expect(fixture.nativeElement.querySelector('#novo-item').labels[0].textContent).toContain('Novo item do checklist');
  });

  it('permite identificar o campo e seu rótulo por lista', () => {
    const fixture = criar();
    fixture.componentRef.setInput('idDoCampo', 'item-lista-8');
    fixture.componentRef.setInput('rotuloDoCampo', 'Novo item em Mercado');
    fixture.detectChanges();
    const campo = fixture.nativeElement.querySelector('#item-lista-8') as HTMLInputElement;
    expect(campo.labels?.[0]?.htmlFor).toBe('item-lista-8');
    expect(campo.labels?.[0]?.textContent).toContain('Novo item em Mercado');
  });

  it('desabilita Subir no primeiro e Descer no último', () => {
    const fixture = criar([{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }]);
    fixture.componentRef.setInput('reordenar', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-mover=subir]').disabled).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('[data-mover=descer]')[1].disabled).toBe(true);
  });

  it('emite o item anterior ao subir com rótulo que identifica o item', () => {
    const fixture = criar([{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }, { id: 3, texto: 'C', feito: false }]);
    fixture.componentRef.setInput('reordenar', true);
    fixture.detectChanges();
    const emitir = vi.spyOn(fixture.componentInstance.mover, 'emit');
    const botao = fixture.nativeElement.querySelectorAll('[data-mover=subir]')[2] as HTMLButtonElement;
    expect(botao.getAttribute('aria-label')).toBe('Subir C');
    botao.click();
    expect(emitir).toHaveBeenCalledWith({ item: { id: 3, texto: 'C', feito: false }, antesDe: 2 });
  });

  it('emite o item seguinte ao descer no meio', () => {
    const fixture = criar([{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }, { id: 3, texto: 'C', feito: false }]);
    fixture.componentRef.setInput('reordenar', true);
    fixture.detectChanges();
    const emitir = vi.spyOn(fixture.componentInstance.mover, 'emit');
    fixture.nativeElement.querySelectorAll('[data-mover=descer]')[0].click();
    expect(emitir).toHaveBeenCalledWith({ item: { id: 1, texto: 'A', feito: false }, antesDe: 3 });
  });

  it('emite null ao descer o penúltimo', () => {
    const fixture = criar([{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }]);
    fixture.componentRef.setInput('reordenar', true);
    fixture.detectChanges();
    const emitir = vi.spyOn(fixture.componentInstance.mover, 'emit');
    fixture.nativeElement.querySelectorAll('[data-mover=descer]')[0].click();
    expect(emitir).toHaveBeenCalledWith({ item: { id: 1, texto: 'A', feito: false }, antesDe: null });
  });

  it('mantém foco no Subir do item movido e troca para Descer na ponta', async () => {
    const itens = [{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }, { id: 3, texto: 'C', feito: false }];
    const fixture = criar(itens);
    fixture.componentRef.setInput('reordenar', true);
    fixture.detectChanges();
    fixture.nativeElement.querySelectorAll('[data-mover=subir]')[2].click();
    fixture.componentRef.setInput('itens', [itens[0]!, itens[2]!, itens[1]!]);
    fixture.detectChanges();
    await new Promise(requestAnimationFrame);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Subir C');
    fixture.nativeElement.querySelectorAll('[data-mover=subir]')[1].click();
    fixture.componentRef.setInput('itens', [itens[2]!, itens[0]!, itens[1]!]);
    fixture.detectChanges();
    await new Promise(requestAnimationFrame);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Descer C');
  });

  it('mantém Novo item quando textoDoCampo não é informado', () => {
    const fixture = criar();
    expect((fixture.nativeElement.querySelector('#novo-item') as HTMLInputElement).placeholder).toBe('Novo item');
  });

  it('usa textoDoCampo como placeholder do item novo', () => {
    const fixture = criar();
    fixture.componentRef.setInput('textoDoCampo', 'Nova etapa');
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('#novo-item') as HTMLInputElement).placeholder).toBe('Nova etapa');
  });
});
