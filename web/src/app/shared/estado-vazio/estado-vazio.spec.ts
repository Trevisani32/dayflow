import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EstadoVazio } from './estado-vazio';

@Component({
  imports: [EstadoVazio],
  template:
    '<app-estado-vazio icone="hoje" titulo="Nada para hoje"><a href="/configuracao">Configurar</a></app-estado-vazio>',
})
class HospedeiroDoEstadoVazio {}

describe('EstadoVazio', () => {
  it('renderiza título, ícone e o conteúdo projetado', () => {
    TestBed.configureTestingModule({ imports: [HospedeiroDoEstadoVazio] });
    const fixture = TestBed.createComponent(HospedeiroDoEstadoVazio);
    fixture.detectChanges();

    const estado = fixture.nativeElement.querySelector('.vazio') as HTMLElement;
    expect(estado.querySelector('h3')?.textContent).toBe('Nada para hoje');
    expect(estado.querySelector('svg')).not.toBeNull();
    expect(estado.querySelector('a')?.textContent).toBe('Configurar');
  });
});
