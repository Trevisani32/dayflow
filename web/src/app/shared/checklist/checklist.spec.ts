import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { Checklist } from './checklist';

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
    const fixture = criar([
      { id: 1, texto: 'Ler', feito: false },
      { id: 2, texto: 'Enviar', feito: true },
    ]);
    const caixas = fixture.nativeElement.querySelectorAll(
      'input[type=checkbox]',
    ) as NodeListOf<HTMLInputElement>;
    expect(caixas[0].checked).toBe(false);
    expect(caixas[1].checked).toBe(true);
  });
  it('emite item e estado na mudança', () => {
    const fixture = criar();
    const emitir = vi.spyOn(fixture.componentInstance.marcar, 'emit');
    const input = fixture.nativeElement.querySelector('input');
    input.checked = true;
    input.dispatchEvent(new Event('change'));
    expect(emitir).toHaveBeenCalledWith({
      item: { id: 1, texto: 'Ler', feito: false },
      feito: true,
    });
  });
  it('expõe remoção com rótulo acessível', () => {
    const fixture = criar();
    const emitir = vi.spyOn(fixture.componentInstance.remover, 'emit');
    const botao = fixture.nativeElement.querySelector('button.x');
    botao.click();
    expect(botao.getAttribute('aria-label')).toBe('Remover Ler');
    expect(emitir).toHaveBeenCalledWith({ id: 1, texto: 'Ler', feito: false });
  });
  it('adiciona texto aparado e limpa campo', () => {
    const fixture = criar();
    const emitir = vi.spyOn(fixture.componentInstance.adicionar, 'emit');
    const campo = fixture.nativeElement.querySelector('#novo-item');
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
});
