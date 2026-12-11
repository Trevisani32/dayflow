import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemDaBusca } from '../../core/busca/busca';
import { BuscaRapidaService } from '../../core/busca/busca-rapida.service';
import { Paleta } from './paleta';

describe('Paleta', () => {
  const executar = vi.fn();
  const itens = signal<readonly ItemDaBusca[]>([
    { id: 'a', titulo: 'Aparência', grupo: 'telas' as const, icone: 'busca' as const, executar },
    { id: 'b', titulo: 'Configuração', grupo: 'telas' as const, icone: 'busca' as const, executar },
  ]);
  const busca = { itens, termo: signal(''), definirTermo: vi.fn(), executar: vi.fn() };
  const referencia = { close: vi.fn() };
  let fixture: ComponentFixture<Paleta>;

  beforeEach(() => {
    itens.set([
      { id: 'a', titulo: 'Aparência', grupo: 'telas', icone: 'busca', executar },
      { id: 'b', titulo: 'Configuração', grupo: 'telas', icone: 'busca', executar },
    ]);
    TestBed.configureTestingModule({
      imports: [Paleta],
      providers: [
        { provide: BuscaRapidaService, useValue: busca },
        { provide: MatDialogRef, useValue: referencia },
      ],
    });
    fixture = TestBed.createComponent(Paleta);
    fixture.detectChanges();
    vi.clearAllMocks();
  });

  it('muda aria-activedescendant com seta para baixo e para cima', () => {
    const host = fixture.nativeElement as HTMLElement;
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    const campo = host.querySelector('[role="combobox"]') as HTMLInputElement;
    expect(campo.getAttribute('aria-activedescendant')).toBe('resultado-1');

    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    fixture.detectChanges();
    expect(campo.getAttribute('aria-activedescendant')).toBe('resultado-0');
  });

  it('executa o item ativo com Enter', () => {
    (fixture.nativeElement as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    expect(busca.executar).toHaveBeenCalledWith(itens()[0]);
    expect(referencia.close).toHaveBeenCalledOnce();
  });

  it('mostra mensagem quando a busca não tem resultado', () => {
    itens.set([]);
    busca.termo.set('inexistente');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nada encontrado para “inexistente”.');
  });

  it('mantém o ponto de cor junto do título do resultado', () => {
    itens.set([
      {
        id: 'trabalho',
        titulo: 'Mercado',
        detalhe: 'Trabalho',
        cor: '#0f9b8e',
        grupo: 'encontrados',
        icone: 'busca',
        executar,
      },
    ]);
    fixture.detectChanges();

    const resultado = fixture.nativeElement.querySelector('[role="option"]') as HTMLElement;
    expect(resultado.querySelector('.resultado > .bolinha')).not.toBeNull();
    expect(resultado.querySelector('.resultado > .resultado-texto')?.textContent).toContain(
      'Mercado',
    );
  });
  it('preserva a acao ativa quando chegam resultados que a incluem', () => {
    const acao: ItemDaBusca = {
      id: 'nova',
      titulo: 'Nova atividade',
      grupo: 'acoes',
      icone: 'add',
      executar,
    };
    itens.set([
      acao,
      { id: 'tela', titulo: 'Atividades', grupo: 'telas', icone: 'quadro', executar },
    ]);
    fixture.detectChanges();
    busca.definirTermo.mockImplementation((termo: string) => {
      busca.termo.set(termo);
      itens.set([
        acao,
        { id: 'tela', titulo: 'Atividades', grupo: 'telas', icone: 'quadro', executar },
      ]);
    });
    fixture.componentInstance.buscar('nova ativ');
    fixture.detectChanges();
    itens.set([
      {
        id: 'atividade',
        titulo: 'Revisar contrato',
        grupo: 'encontrados',
        icone: 'quadro',
        executar,
      },
      acao,
      { id: 'tela', titulo: 'Atividades', grupo: 'telas', icone: 'quadro', executar },
    ]);
    fixture.detectChanges();

    const selecionado = fixture.nativeElement.querySelector(
      '[aria-selected="true"]',
    ) as HTMLElement;
    expect(selecionado.textContent).toContain('Nova atividade');
    selecionado.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(busca.executar).toHaveBeenCalledWith(acao);
  });

  it('seleciona o primeiro resultado ao buscar outro termo', () => {
    const acao: ItemDaBusca = {
      id: 'nova',
      titulo: 'Nova atividade',
      grupo: 'acoes',
      icone: 'add',
      executar,
    };
    itens.set([
      acao,
      { id: 'tela', titulo: 'Atividades', grupo: 'telas', icone: 'quadro', executar },
    ]);
    fixture.detectChanges();
    busca.definirTermo.mockImplementation((termo: string) => busca.termo.set(termo));
    fixture.componentInstance.buscar('trabalho');
    fixture.detectChanges();
    itens.set([
      {
        id: 'trabalho',
        titulo: 'Planejar trabalho',
        grupo: 'encontrados',
        icone: 'quadro',
        executar,
      },
      acao,
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[aria-selected="true"]')?.textContent).toContain(
      'Planejar trabalho',
    );
  });
});
