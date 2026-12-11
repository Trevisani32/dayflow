import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { IC } from './icones';
import { Icone } from './icone';

describe('Icone', () => {
  it('desenha o traço do ícone escolhido', () => {
    TestBed.configureTestingModule({ imports: [Icone] });
    const fixture = TestBed.createComponent(Icone);
    fixture.componentRef.setInput('nome', 'busca');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('path')?.getAttribute('d')).toBe(IC.busca);
  });

  it('marca o SVG decorativo como oculto para leitores de tela', () => {
    TestBed.configureTestingModule({ imports: [Icone] });
    const fixture = TestBed.createComponent(Icone);
    fixture.componentRef.setInput('nome', 'hoje');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
