import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Aviso } from '../../core/avisos/aviso';
import { Relogio } from '../../core/tempo/relogio';
import { Nota } from './nota';

function aviso(parcial: Partial<Aviso> = {}): Aviso {
  return { id: 1, espacoId: 1, texto: 'Recado', cor: 'AMARELO', fixado: false, validade: null, criadoEm: '2026-12-10T12:00:00Z', atualizadoEm: '2026-12-10T12:00:00Z', ...parcial };
}

function criar(parcial: Partial<Aviso> = {}, mini = false) {
  TestBed.configureTestingModule({ imports: [Nota], providers: [{ provide: Relogio, useValue: { agora: signal(new Date('2026-12-10T15:00:00Z')) } }] });
  const fixture = TestBed.createComponent(Nota);
  fixture.componentRef.setInput('aviso', aviso(parcial));
  fixture.componentRef.setInput('nomeDoEspaco', 'Pessoal');
  fixture.componentRef.setInput('cor', '#123456');
  fixture.componentRef.setInput('mini', mini);
  fixture.detectChanges();
  return fixture;
}

afterEach(() => TestBed.resetTestingModule());

describe('Nota', () => {
  it('mostra recado, espaço e Hoje', () => {
    const fixture = criar();
    expect(fixture.nativeElement.textContent).toContain('Recado');
    expect(fixture.nativeElement.textContent).toContain('Pessoal');
    expect(fixture.nativeElement.textContent).toContain('Hoje');
  });

  it('aplica classe da cor e rotação do id', () => {
    const artigo = criar({ id: 5, cor: 'ROSA' }).nativeElement.querySelector('article');
    expect(artigo.className).toContain('rosa');
    expect(artigo.style.getPropertyValue('--rot')).toBe('0.5deg');
  });

  it('só mostra alfinete em aviso fixado', () => {
    expect(criar({ fixado: true }).nativeElement.querySelector('.alfinete')).not.toBeNull();
    TestBed.resetTestingModule();
    expect(criar({ fixado: false }).nativeElement.querySelector('.alfinete')).toBeNull();
  });

  it('mostra validade formatada quando existe', () => {
    expect(criar({ validade: '2026-12-05' }).nativeElement.textContent).toContain('até 05/12');
  });

  it('emite true com o texto Fixar no cartão não fixado', () => {
    const fixture = criar();
    const botao = fixture.nativeElement.querySelector('.fixar') as HTMLButtonElement;
    const emitir = vi.spyOn(fixture.componentInstance.fixar, 'emit');
    expect(botao.textContent?.trim()).toBe('Fixar');
    expect(botao.getAttribute('aria-pressed')).toBe('false');
    botao.click();
    expect(emitir).toHaveBeenCalledWith(true);
  });

  it('emite false com o texto Desafixar no cartão fixado', () => {
    const fixture = criar({ fixado: true });
    const botao = fixture.nativeElement.querySelector('.fixar') as HTMLButtonElement;
    const emitir = vi.spyOn(fixture.componentInstance.fixar, 'emit');
    expect(botao.textContent?.trim()).toBe('Desafixar');
    expect(botao.getAttribute('aria-pressed')).toBe('true');
    botao.click();
    expect(emitir).toHaveBeenCalledWith(false);
  });

  it('emite edição pelo nome acessível', () => {
    const fixture = criar();
    const editar = Array.from(fixture.nativeElement.querySelectorAll('.fixar') as NodeListOf<HTMLButtonElement>)
      .find((botao) => botao.getAttribute('aria-label') === 'Editar o aviso');
    const emitir = vi.spyOn(fixture.componentInstance.editar, 'emit');
    expect(editar).toBeDefined();
    editar?.click();
    expect(emitir).toHaveBeenCalledOnce();
  });

  it('marca só o host com nota-mini', () => {
    const fixture = criar({}, true);
    expect(fixture.nativeElement.classList.contains('nota-mini')).toBe(true);
    expect(fixture.nativeElement.classList.contains('mini')).toBe(false);
  });
});
