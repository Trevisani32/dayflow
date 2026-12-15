import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { NavegacaoInferior } from './navegacao-inferior';

@Component({ template: '' })
class TelaDeTeste {}

describe('NavegacaoInferior', () => {
  let fixture: ComponentFixture<NavegacaoInferior>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NavegacaoInferior, TelaDeTeste],
      providers: [provideRouter([{ path: 'avisos', component: TelaDeTeste }, { path: 'atividades', component: TelaDeTeste }])],
    });
    fixture = TestBed.createComponent(NavegacaoInferior);
    fixture.detectChanges();
  });

  it('mostra os cinco destinos da navegacao inferior', () => {
    expect(
      Array.from(fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>).map(
        (link) => link.textContent?.trim(),
      ),
    ).toEqual(['Hoje', 'Quadro', 'Agenda', 'Metas', 'Mais']);
  });

  it('expoe cinco itens para a grade da navegacao', () => {
    expect(
      (fixture.nativeElement.querySelector('nav') as HTMLElement).style.getPropertyValue('--itens'),
    ).toBe('5');
  });

  it('usa o ícone grosso no destino Mais', () => {
    expect(fixture.nativeElement.querySelector('a:last-child app-icone')?.classList.contains('grossa')).toBe(true);
  });

  it('aponta Metas para a rota de metas', () => {
    const link = Array.from(fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>).find((item) => item.textContent?.trim() === 'Metas');
    expect(link?.getAttribute('href')).toBe('/metas');
  });

  it('marca Mais como ativo ao abrir Avisos', async () => {
    await TestBed.inject(Router).navigateByUrl('/avisos');
    fixture.detectChanges();
    const links = Array.from(fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>);
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent?.trim())).toEqual(['Mais']);
  });

  it('não marca Mais como ativo em Atividades', async () => {
    await TestBed.inject(Router).navigateByUrl('/atividades');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a:last-child')?.getAttribute('aria-current')).toBeNull();
  });
});
