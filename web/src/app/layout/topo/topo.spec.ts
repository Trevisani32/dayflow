import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AparenciaService } from '../../core/aparencia/aparencia.service';
import { Criacao } from '../criar/criacao';
import { Topo } from './topo';

describe('Topo', () => {
  const eventos = new Subject<unknown>();
  const router = { url: '/configuracao', events: eventos };
  const aparencia = { alternarTema: vi.fn() };
  const criacao = { abrir: vi.fn() };
  let fixture: ComponentFixture<Topo>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Topo],
      providers: [
        { provide: Router, useValue: router },
        { provide: AparenciaService, useValue: aparencia },
        { provide: Criacao, useValue: criacao },
      ],
    });
    fixture = TestBed.createComponent(Topo);
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-esc');
    vi.clearAllMocks();
  });

  it('acompanha o tema efetivo no rótulo do botão', async () => {
    document.documentElement.dataset['esc'] = 'dark';
    await Promise.resolve();
    fixture.detectChanges();
    const botao = fixture.nativeElement.querySelectorAll('button.tema')[1] as HTMLButtonElement;
    expect(botao.getAttribute('aria-label')).toBe('Usar o tema claro');

    delete document.documentElement.dataset['esc'];
    await Promise.resolve();
    fixture.detectChanges();
    expect(botao.getAttribute('aria-label')).toBe('Usar o tema escuro');
  });

  it('mostra no h1 o título da rota atual', () => {
    fixture.detectChanges();
    eventos.next(new NavigationEnd(1, '/aparencia', '/aparencia'));
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelector('h1') as HTMLElement).textContent?.trim()).toBe(
      'Aparência',
    );
  });
  it('mostra Atividades como titulo do quadro', () => {
    fixture.detectChanges();
    eventos.next(new NavigationEnd(1, '/atividades', '/atividades'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1')?.textContent?.trim()).toBe('Atividades');
  });

  it('mostra Calendário na rota do calendário', () => {
    fixture.detectChanges();
    eventos.next(new NavigationEnd(1, '/calendario', '/calendario'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1')?.textContent?.trim()).toBe('Calendário');
  });

  it('mostra Metas e sonhos com seletor na rota de metas', () => {
    fixture.detectChanges();
    eventos.next(new NavigationEnd(1, '/metas', '/metas'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent?.trim()).toBe('Metas e sonhos');
    expect(fixture.nativeElement.querySelector('app-seletor-de-espaco')).not.toBeNull();
  });

  it('mostra o seletor de espaço na rota do calendário', () => {
    fixture.detectChanges();
    eventos.next(new NavigationEnd(1, '/calendario', '/calendario'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-seletor-de-espaco')).not.toBeNull();
  });
  it('mostra o seletor de espaço em Finanças', () => {
    fixture.detectChanges();
    eventos.next(new NavigationEnd(1, '/financas', '/financas'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent?.trim()).toBe('Finanças');
    expect(fixture.nativeElement.querySelector('app-seletor-de-espaco')).not.toBeNull();
  });

  it('mantem o seletor em uma atividade aberta pelo parametro', () => {
    fixture.detectChanges();
    eventos.next(new NavigationEnd(1, '/atividades?atividade=1', '/atividades?atividade=1'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-seletor-de-espaco')).not.toBeNull();
  });
  it('mostra Avisos e o seletor', () => { fixture.detectChanges(); eventos.next(new NavigationEnd(1, '/avisos', '/avisos')); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('h1')?.textContent?.trim()).toBe('Avisos'); expect(fixture.nativeElement.querySelector('app-seletor-de-espaco')).not.toBeNull(); });
  it('mostra Checklists e o seletor', () => { fixture.detectChanges(); eventos.next(new NavigationEnd(1, '/checklists', '/checklists')); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('h1')?.textContent?.trim()).toBe('Checklists'); expect(fixture.nativeElement.querySelector('app-seletor-de-espaco')).not.toBeNull(); });
  it('mostra Mais com seletor', () => { fixture.detectChanges(); eventos.next(new NavigationEnd(1, '/mais', '/mais')); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('h1')?.textContent?.trim()).toBe('Mais'); expect(fixture.nativeElement.querySelector('app-seletor-de-espaco')).not.toBeNull(); });

  it('abre Criar pelo botao + Novo', () => {
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.novo') as HTMLButtonElement).click();

    expect(criacao.abrir).toHaveBeenCalledOnce();
  });
});
