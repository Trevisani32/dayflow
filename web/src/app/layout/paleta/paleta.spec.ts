import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef, MatDialogState } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemDaBusca, PROVEDORES_DA_BUSCA, ProvedorDaBusca } from '../../core/busca/busca';
import { BuscaRapidaService } from '../../core/busca/busca-rapida.service';
import { Paleta } from './paleta';

describe('Paleta', () => {
  const executar = vi.fn();
  const itens = signal<readonly ItemDaBusca[]>([
    { id: 'a', titulo: 'Aparência', grupo: 'telas' as const, icone: 'busca' as const, executar },
    { id: 'b', titulo: 'Configuração', grupo: 'telas' as const, icone: 'busca' as const, executar },
  ]);
  const busca = {
    itens,
    termo: signal(''),
    pronto: signal(true),
    definirTermo: vi.fn(),
    executar: vi.fn(),
  };
  const estadoDoDialogo = signal(MatDialogState.OPEN);
  const referencia = { close: vi.fn(), getState: () => estadoDoDialogo() };
  let fixture: ComponentFixture<Paleta>;

  beforeEach(() => {
    itens.set([
      { id: 'a', titulo: 'Aparência', grupo: 'telas', icone: 'busca', executar },
      { id: 'b', titulo: 'Configuração', grupo: 'telas', icone: 'busca', executar },
    ]);
    busca.pronto.set(true);
    estadoDoDialogo.set(MatDialogState.OPEN);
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

  describe('Enter antes da primeira emissão', () => {
    function pressionarEnter(): void { (fixture.nativeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }

    it('executa uma vez quando os resultados chegam', () => {
      itens.set([]); busca.pronto.set(false); fixture.detectChanges();
      pressionarEnter();
      expect(busca.executar).not.toHaveBeenCalled();
      itens.set([{ id: 'rel', titulo: 'Relatório', grupo: 'encontrados', icone: 'busca', executar }]); busca.pronto.set(true); fixture.detectChanges();
      expect(busca.executar).toHaveBeenCalledOnce(); expect(referencia.close).toHaveBeenCalledOnce();
    });

    it('cancela o Enter pendente ao digitar outro termo', () => {
      itens.set([]); busca.pronto.set(false); fixture.detectChanges();
      pressionarEnter(); fixture.componentInstance.buscar('x');
      itens.set([{ id: 'x', titulo: 'X', grupo: 'encontrados', icone: 'busca', executar }]); busca.pronto.set(true); fixture.detectChanges();
      expect(busca.executar).not.toHaveBeenCalled();
    });

    it('mantém a paleta aberta quando a primeira resposta é vazia', () => {
      itens.set([]); busca.pronto.set(false); fixture.detectChanges();
      pressionarEnter(); busca.pronto.set(true); fixture.detectChanges();
      expect(busca.executar).not.toHaveBeenCalled(); expect(referencia.close).not.toHaveBeenCalled();
    });

    it('cancela no Escape antes da resposta', () => {
      itens.set([]); busca.pronto.set(false); fixture.detectChanges();
      pressionarEnter(); (fixture.nativeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      itens.set([{ id: 'x', titulo: 'X', grupo: 'encontrados', icone: 'busca', executar }]); busca.pronto.set(true); fixture.detectChanges();
      expect(busca.executar).not.toHaveBeenCalled();
    });

    it('não executa depois que o diálogo começou a fechar', () => {
      itens.set([]); busca.pronto.set(false); fixture.detectChanges();
      pressionarEnter(); estadoDoDialogo.set(MatDialogState.CLOSING);
      itens.set([{ id: 'x', titulo: 'X', grupo: 'encontrados', icone: 'busca', executar }]); busca.pronto.set(true); fixture.detectChanges();
      expect(busca.executar).not.toHaveBeenCalled();
    });
  });
});

describe('Paleta com BuscaRapidaService real', () => {
  let fixture: ComponentFixture<Paleta>;
  let buscaReal: BuscaRapidaService;
  let respostas: Subject<readonly ItemDaBusca[]>;
  const executar = vi.fn();
  const estado = signal(MatDialogState.OPEN);
  const referencia = { close: vi.fn(), getState: vi.fn(() => estado()) };
  const provedor: ProvedorDaBusca = { itens: () => respostas };

  function criar(): void {
    respostas = new Subject<readonly ItemDaBusca[]>();
    TestBed.configureTestingModule({ imports: [Paleta], providers: [
      { provide: PROVEDORES_DA_BUSCA, useValue: provedor, multi: true },
      { provide: MatDialogRef, useValue: referencia },
    ] });
    buscaReal = TestBed.inject(BuscaRapidaService);
    buscaReal.abrir();
    fixture = TestBed.createComponent(Paleta);
    fixture.detectChanges();
    executar.mockReset(); referencia.close.mockReset(); estado.set(MatDialogState.OPEN); referencia.getState.mockClear();
  }
  function enter(): void { (fixture.nativeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
  function emitir(id = 'rel'): void { respostas.next([{ id, titulo: 'Relatório', grupo: 'encontrados', icone: 'busca', executar }]); fixture.detectChanges(); }

  it('executa o Enter pendente quando a primeira emissão chega', () => { criar(); fixture.componentInstance.buscar('rel'); fixture.detectChanges(); enter(); expect(executar).not.toHaveBeenCalled(); emitir(); expect(executar).toHaveBeenCalledOnce(); expect(referencia.close).toHaveBeenCalledOnce(); });
  it('cancela o Enter pendente ao digitar outro termo', () => { criar(); fixture.componentInstance.buscar('rel'); enter(); fixture.componentInstance.buscar('x'); emitir('x'); expect(executar).not.toHaveBeenCalled(); });
  it('mantém a paleta aberta se a primeira emissão está vazia', () => { criar(); fixture.componentInstance.buscar('rel'); enter(); respostas.next([]); fixture.detectChanges(); expect(executar).not.toHaveBeenCalled(); expect(referencia.close).not.toHaveBeenCalled(); });
  it('cancela Enter pendente com Escape', () => { criar(); fixture.componentInstance.buscar('rel'); enter(); (fixture.nativeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); emitir(); expect(executar).not.toHaveBeenCalled(); });
  it('não executa quando o diálogo já está fechando', () => { criar(); fixture.componentInstance.buscar('rel'); enter(); estado.set(MatDialogState.CLOSING); emitir(); expect(executar).not.toHaveBeenCalled(); expect(referencia.getState).toHaveBeenCalled(); });
});
