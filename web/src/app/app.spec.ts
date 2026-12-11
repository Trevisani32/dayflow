import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AtualizacaoDoApp } from './core/pwa/atualizacao-do-app';
import { App } from './app';

describe('App', () => {
  it('inicia o serviço de atualização ao criar a aplicação', () => {
    const atualizacao = { iniciar: vi.fn() };
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: AtualizacaoDoApp, useValue: atualizacao }],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(atualizacao.iniciar).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
  });
});
