import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Alerta } from './alerta';

@Component({ imports: [Alerta], template: '<app-alerta [mensagem]="mensagem()" />' })
class HospedeiroDoAlerta {
  readonly mensagem = signal<string | null>(null);
}

describe('Alerta', () => {
  let fixture: ComponentFixture<HospedeiroDoAlerta>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HospedeiroDoAlerta] });
    fixture = TestBed.createComponent(HospedeiroDoAlerta);
  });

  it('não renderiza alerta sem mensagem', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('renderiza o texto com semântica de alerta', () => {
    fixture.componentInstance.mensagem.set('Não foi possível salvar.');
    fixture.detectChanges();
    const alerta = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alerta.textContent).toBe('Não foi possível salvar.');
  });

  it('atualiza o conteúdo quando a mensagem muda', () => {
    fixture.componentInstance.mensagem.set('Primeiro erro');
    fixture.detectChanges();
    fixture.componentInstance.mensagem.set('Segundo erro');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alerta')?.textContent).toBe('Segundo erro');
  });

  it('remove o alerta quando a mensagem é limpa', () => {
    fixture.componentInstance.mensagem.set('Erro transitório');
    fixture.detectChanges();
    fixture.componentInstance.mensagem.set(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alerta')).toBeNull();
  });
});
