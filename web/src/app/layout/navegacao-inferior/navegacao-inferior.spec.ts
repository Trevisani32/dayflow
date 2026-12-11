import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { NavegacaoInferior } from './navegacao-inferior';

describe('NavegacaoInferior', () => {
  let fixture: ComponentFixture<NavegacaoInferior>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NavegacaoInferior],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(NavegacaoInferior);
    fixture.detectChanges();
  });

  it('mostra os quatro destinos da navegacao inferior', () => {
    expect(
      Array.from(fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>).map(
        (link) => link.textContent?.trim(),
      ),
    ).toEqual(['Hoje', 'Quadro', 'Configuração', 'Aparência']);
  });

  it('expoe quatro itens para a grade da navegacao', () => {
    expect(
      (fixture.nativeElement.querySelector('nav') as HTMLElement).style.getPropertyValue('--itens'),
    ).toBe('4');
  });
});
