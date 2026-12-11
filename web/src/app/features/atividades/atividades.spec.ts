import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Atividade } from '../../core/atividades/atividade';
import { AtividadesService } from '../../core/atividades/atividades.service';
import { EspacosService } from '../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { Relogio } from '../../core/tempo/relogio';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Confete } from '../../shared/confete/confete';
import { PaineisDeAtividade } from './paineis-de-atividade';
import { AtividadesTela } from './atividades';

function atividade(parcial: Partial<Atividade> = {}): Atividade {
  return {
    id: 1,
    espacoId: 1,
    titulo: 'Primeira',
    descricao: null,
    prazo: '2026-12-10',
    prazoHora: null,
    prioridade: 'MEDIA',
    coluna: 'A_FAZER',
    etiquetas: [],
    itens: [],
    iniciadaEm: null,
    concluidaEm: null,
    criadoEm: '2026-12-01T12:00:00Z',
    atualizadoEm: '2026-12-01T12:00:00Z',
    ...parcial,
  };
}

describe('AtividadesTela', () => {
  const atividades = signal<readonly Atividade[]>([]);
  const estado = signal<'pronto' | 'erro'>('pronto');
  const parametros = new BehaviorSubject(new URLSearchParams());
  const carregar = vi.fn().mockResolvedValue(undefined);
  const recarregar = vi.fn().mockResolvedValue(undefined);
  const criar = vi.fn().mockResolvedValue(atividade({ id: 20 }));
  const mover = vi
    .fn()
    .mockImplementation(async (id: number, coluna: Atividade['coluna']) =>
      atividade({ id, coluna }),
    );
  const abrir = vi.fn();
  const abrirNova = vi.fn();
  const confete = { soltar: vi.fn() };
  const aviso = { mostrar: vi.fn() };
  let fixture: ComponentFixture<AtividadesTela>;

  function criarTela(lista: readonly Atividade[] = []): ComponentFixture<AtividadesTela> {
    atividades.set(lista);
    TestBed.configureTestingModule({
      imports: [AtividadesTela],
      providers: [
        {
          provide: AtividadesService,
          useValue: {
            atividades,
            estado,
            carregar,
            recarregar,
            criar,
            mover,
            porId: (id: number) => atividades().find((item) => item.id === id) ?? null,
          },
        },
        {
          provide: SelecaoDeEspaco,
          useValue: { idsSelecionados: signal([1]), espacoPadraoParaNovo: signal(1) },
        },
        {
          provide: EspacosService,
          useValue: {
            espacos: signal([
              { id: 1, tipo: 'PESSOAL', nome: 'Pessoal', cor: '#7c5cff', arquivado: false },
            ]),
          },
        },
        { provide: Relogio, useValue: { agora: signal(new Date('2026-12-10T15:00:00Z')) } },
        { provide: PaineisDeAtividade, useValue: { abrir, abrirNova } },
        { provide: Confete, useValue: confete },
        { provide: AvisoRapido, useValue: aviso },
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: true }) } },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: parametros,
            snapshot: { queryParamMap: new URLSearchParams() },
          },
        },
        { provide: Router, useValue: { navigate: vi.fn().mockResolvedValue(true) } },
      ],
    });
    const resultado = TestBed.createComponent(AtividadesTela);
    resultado.detectChanges();
    return resultado;
  }

  function eventoDeTecla(tecla: string, shift = false): KeyboardEvent {
    const evento = new KeyboardEvent('keydown', { key: tecla, shiftKey: shift });
    Object.defineProperty(evento, 'currentTarget', { value: document.createElement('article') });
    return evento;
  }

  beforeEach(() => {
    TestBed.resetTestingModule();
    estado.set('pronto');
    parametros.next(new URLSearchParams());
    criar.mockReset().mockResolvedValue(atividade({ id: 20 }));
    mover
      .mockReset()
      .mockImplementation(async (id: number, coluna: Atividade['coluna']) =>
        atividade({ id, coluna }),
      );
    [carregar, recarregar, abrir, abrirNova, confete.soltar, aviso.mostrar].forEach((fn) =>
      fn.mockClear(),
    );
  });

  it('mostra as tres colunas com suas contagens', () => {
    fixture = criarTela([
      atividade(),
      atividade({ id: 2, coluna: 'FAZENDO' }),
      atividade({ id: 3, coluna: 'FEITO', concluidaEm: '2026-12-10T12:00:00Z' }),
    ]);

    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll('.coluna h2') as NodeListOf<HTMLElement>,
      ).map((titulo) => titulo.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual(['A fazer 1', 'Fazendo 1', 'Feito 1']);
  });

  it('mantem a ordem dos cartoes de cada coluna', () => {
    fixture = criarTela([
      atividade({ id: 2, titulo: 'Depois' }),
      atividade({ id: 1, titulo: 'Antes' }),
    ]);

    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll(
          '[data-coluna="A_FAZER"] .cartao b',
        ) as NodeListOf<HTMLElement>,
      ).map((elemento) => elemento.textContent?.trim()),
    ).toEqual(['Depois', 'Antes']);
  });

  it('mostra metadados do cartao', () => {
    fixture = criarTela([
      atividade({
        prioridade: 'ALTA',
        prazo: '2026-12-09',
        etiquetas: ['casa'],
        itens: [
          { id: 1, texto: 'X', feito: true },
          { id: 2, texto: 'Y', feito: false },
        ],
      }),
      atividade({ id: 2, titulo: 'Feita', coluna: 'FEITO', concluidaEm: '2026-12-10T12:00:00Z' }),
    ]);

    const cartao = fixture.nativeElement.querySelector('[data-id="1"]') as HTMLElement;
    expect(cartao.querySelector('.chip')?.textContent).toContain('Pessoal');
    expect(cartao.querySelector('.alta')?.textContent).toContain('Alta');
    expect(cartao.querySelector('.mini')?.textContent).toContain('1/2');
    expect(cartao.querySelector('.atraso')).not.toBeNull();
    expect(
      Array.from(cartao.querySelectorAll('.tag') as NodeListOf<HTMLElement>).some((tag) =>
        tag.textContent?.includes('casa'),
      ),
    ).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-id="2"] .feito-t')).not.toBeNull();
  });

  it('mostra Hoje em um prazo de hoje', () => {
    fixture = criarTela([atividade({ prazoHora: '18:00' })]);

    expect(fixture.nativeElement.querySelector('.hojec')?.textContent).toContain('Hoje');
  });

  it('mostra o vazio somente quando a carga esta pronta', () => {
    fixture = criarTela();
    expect(fixture.nativeElement.querySelector('[data-coluna="A_FAZER"] .vazio')).not.toBeNull();
    estado.set('erro');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.vazio')).toBeNull();
  });

  function enviarRapida(titulo: string): HTMLInputElement {
    const campo = fixture.nativeElement.querySelector('#nova-rapida') as HTMLInputElement;
    campo.value = titulo;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    fixture.nativeElement
      .querySelector('form.rapido')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    return campo;
  }

  it('enfileira três criações rápidas, limpa o campo e mantém o foco', async () => {
    fixture = criarTela();
    const pendentes: { resolve: (valor: Atividade) => void; reject: (erro: unknown) => void }[] =
      [];
    criar.mockImplementation(
      () =>
        new Promise<Atividade>((resolve, reject) => {
          pendentes.push({ resolve, reject });
        }),
    );
    const campo = fixture.nativeElement.querySelector('#nova-rapida') as HTMLInputElement;
    campo.focus();
    for (const titulo of ['A', 'B', 'C']) {
      enviarRapida(titulo);
      expect(campo.value).toBe('');
      expect(document.activeElement).toBe(campo);
    }

    await Promise.resolve();
    expect(criar).toHaveBeenCalledTimes(1);
    pendentes[0].resolve(atividade({ id: 20, titulo: 'A' }));
    await vi.waitFor(() => expect(criar).toHaveBeenCalledTimes(2));
    pendentes[1].resolve(atividade({ id: 21, titulo: 'B' }));
    await vi.waitFor(() => expect(criar).toHaveBeenCalledTimes(3));
    pendentes[2].resolve(atividade({ id: 22, titulo: 'C' }));
    await Promise.resolve();

    expect(criar.mock.calls.map(([dados]) => dados.titulo)).toEqual(['A', 'B', 'C']);
    expect(fixture.nativeElement.querySelector('label[for="nova-rapida"]')?.textContent).toContain(
      'Nova atividade em Pessoal',
    );
    expect(campo.placeholder).toBe('Nova atividade em Pessoal');
  });

  it('devolve uma criação que falhou sem impedir a próxima', async () => {
    fixture = criarTela();
    const pendentes: { resolve: (valor: Atividade) => void; reject: (erro: unknown) => void }[] =
      [];
    criar.mockImplementation(
      () =>
        new Promise<Atividade>((resolve, reject) => {
          pendentes.push({ resolve, reject });
        }),
    );
    enviarRapida('A');
    enviarRapida('B');
    enviarRapida('C');

    await Promise.resolve();
    pendentes[0].resolve(atividade({ id: 20, titulo: 'A' }));
    await vi.waitFor(() => expect(criar).toHaveBeenCalledTimes(2));
    pendentes[1].reject(new Error('Falhou'));
    await vi.waitFor(() => expect(criar).toHaveBeenCalledTimes(3));

    expect(fixture.componentInstance.novaRapida()).toBe('B');
    expect(aviso.mostrar).toHaveBeenCalledOnce();
    expect(criar.mock.calls.map(([dados]) => dados.titulo)).toEqual(['A', 'B', 'C']);
    pendentes[2].resolve(atividade({ id: 22, titulo: 'C' }));
    await Promise.resolve();
  });

  it('não cria rapidamente com título vazio', () => {
    fixture = criarTela();
    enviarRapida('   ');

    expect(criar).not.toHaveBeenCalled();
  });

  it('solta sobre um cartao com a referencia dele', () => {
    fixture = criarTela([atividade(), atividade({ id: 2, titulo: 'Alvo' })]);
    fixture.componentInstance.arrastando.set(1);
    const alvo = fixture.nativeElement.querySelector('[data-id="2"]') as HTMLElement;

    fixture.componentInstance.soltar(
      { preventDefault: vi.fn(), target: alvo, dataTransfer: null } as unknown as DragEvent,
      'FAZENDO',
    );

    expect(mover).toHaveBeenCalledWith(1, 'FAZENDO', 2);
  });

  it('solta no vazio sem referencia', () => {
    fixture = criarTela([atividade()]);
    fixture.componentInstance.arrastando.set(1);

    fixture.componentInstance.soltar(
      {
        preventDefault: vi.fn(),
        target: fixture.nativeElement.querySelector('[data-coluna="FAZENDO"]'),
        dataTransfer: null,
      } as unknown as DragEvent,
      'FAZENDO',
    );

    expect(mover).toHaveBeenCalledWith(1, 'FAZENDO', null);
  });

  it('nao move quando o destino nao altera a ordem', () => {
    fixture = criarTela([atividade()]);
    fixture.componentInstance.arrastando.set(1);

    fixture.componentInstance.soltar(
      {
        preventDefault: vi.fn(),
        target: fixture.nativeElement.querySelector('[data-id="1"]'),
        dataTransfer: null,
      } as unknown as DragEvent,
      'A_FAZER',
    );

    expect(mover).not.toHaveBeenCalled();
  });

  it('solta confete ao entrar em Feito', async () => {
    fixture = criarTela([atividade()]);
    fixture.componentInstance.arrastando.set(1);

    fixture.componentInstance.soltar(
      {
        preventDefault: vi.fn(),
        target: fixture.nativeElement.querySelector('[data-coluna="FEITO"]'),
        dataTransfer: null,
      } as unknown as DragEvent,
      'FEITO',
    );
    await Promise.resolve();

    expect(confete.soltar).toHaveBeenCalledWith(
      fixture.nativeElement.querySelector('[data-id="1"]'),
    );
  });

  it('move com Shift e seta direita e anuncia a nova posição', async () => {
    mover.mockImplementation(async (id: number, coluna: Atividade['coluna']) => {
      const resposta = atividade({ id, coluna });
      atividades.update((atuais) => atuais.map((atual) => (atual.id === id ? resposta : atual)));
      return resposta;
    });
    fixture = criarTela([atividade(), atividade({ id: 2, titulo: 'Depois' })]);

    fixture.componentInstance.tecla(eventoDeTecla('ArrowRight', true), atividade());
    await Promise.resolve();
    fixture.detectChanges();

    expect(mover).toHaveBeenCalledWith(1, 'FAZENDO', null);
    expect(fixture.componentInstance.anuncio()).toBe('Primeira: Fazendo, posição 1 de 1.');
  });

  it('nao move o primeiro cartao para cima com o teclado', () => {
    fixture = criarTela([atividade()]);

    fixture.componentInstance.tecla(eventoDeTecla('ArrowUp', true), atividade());

    expect(mover).not.toHaveBeenCalled();
  });

  it('abre o painel pelo Enter', () => {
    fixture = criarTela([atividade()]);

    fixture.componentInstance.tecla(eventoDeTecla('Enter'), atividade());

    expect(abrir).toHaveBeenCalledWith(1);
  });

  it('abre pelo parametro atividade e limpa a URL', () => {
    fixture = criarTela([atividade()]);
    parametros.next(new URLSearchParams('atividade=7'));

    expect(abrir).toHaveBeenCalledWith(7);
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { atividade: null } }),
    );
  });

  it('mostra erro e permite carregar novamente', () => {
    estado.set('erro');
    fixture = criarTela();
    const botao = fixture.nativeElement.querySelector('.btn.sec') as HTMLButtonElement;

    botao.click();

    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar as atividades.');
    expect(recarregar).toHaveBeenCalledOnce();
  });
});
