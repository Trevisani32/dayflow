import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AtividadesService } from '../../core/atividades/atividades.service';
import { Atividade } from '../../core/atividades/atividade';
import { AuthService } from '../../core/auth/auth.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { Relogio } from '../../core/tempo/relogio';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Confete } from '../../shared/confete/confete';
import { PaineisDeAtividade } from '../atividades/paineis-de-atividade';
import { Hoje } from './hoje';

function atividade(parcial: Partial<Atividade> = {}): Atividade {
  return {
    id: 1,
    espacoId: 1,
    titulo: 'Pagar luz',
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

describe('Hoje', () => {
  function criar(
    lista: readonly Atividade[] = [],
    instante = new Date('2026-12-10T15:00:00Z'),
  ): {
    fixture: ComponentFixture<Hoje>;
    mover: ReturnType<typeof vi.fn>;
    nova: ReturnType<typeof vi.fn>;
    agora: ReturnType<typeof signal<Date>>;
    confete: { soltar: ReturnType<typeof vi.fn> };
    aviso: { mostrar: ReturnType<typeof vi.fn> };
  } {
    const atividades = signal(lista);
    const estado = signal<'pronto'>('pronto');
    const agora = signal(instante);
    const mover = vi
      .fn()
      .mockResolvedValue(atividade({ coluna: 'FEITO', concluidaEm: '2026-12-10T15:00:00Z' }));
    const nova = vi.fn();
    const confete = { soltar: vi.fn() };
    const aviso = { mostrar: vi.fn() };
    TestBed.configureTestingModule({
      imports: [Hoje],
      providers: [
        { provide: AuthService, useValue: { usuario: signal({ nome: 'Dono da Casa' }) } },
        { provide: SelecaoDeEspaco, useValue: { idsSelecionados: signal([1]) } },
        {
          provide: EspacosService,
          useValue: {
            espacos: signal([
              { id: 1, tipo: 'PESSOAL', nome: 'Pessoal', cor: '#7c5cff', arquivado: false },
            ]),
          },
        },
        {
          provide: AtividadesService,
          useValue: {
            atividades,
            estado,
            carregar: vi.fn(),
            mover,
            porId: (id: number) => atividades().find((item) => item.id === id) ?? null,
          },
        },
        { provide: Relogio, useValue: { agora } },
        { provide: PaineisDeAtividade, useValue: { abrirNova: nova, abrir: vi.fn() } },
        { provide: Confete, useValue: confete },
        { provide: AvisoRapido, useValue: aviso },
      ],
    });
    const fixture = TestBed.createComponent(Hoje);
    fixture.detectChanges();
    return { fixture, mover, nova, agora, confete, aviso };
  }

  it.each([
    ['2026-12-10T12:00:00Z', 'Bom dia'],
    ['2026-12-10T17:00:00Z', 'Boa tarde'],
    ['2026-12-10T23:00:00Z', 'Boa noite'],
  ])('mostra %s no horário de São Paulo', (instant, esperado) => {
    const { fixture } = criar([], new Date(instant));
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain(esperado);
  });
  it('resume nenhuma pendente', () =>
    expect(criar().fixture.nativeElement.querySelector('.res').textContent).toContain(
      'Nenhuma atividade pendente',
    ));
  it('resume uma pendente', () =>
    expect(criar([atividade()]).fixture.nativeElement.querySelector('.res').textContent).toContain(
      '1 atividade pede',
    ));
  it('resume duas pendentes', () =>
    expect(
      criar([
        atividade(),
        atividade({ id: 2, titulo: 'Banco', prazo: '2026-12-09' }),
      ]).fixture.nativeElement.querySelector('.res').textContent,
    ).toContain('2 atividades pedem'));
  it('lista apenas a regra de para hoje com títulos distintos na ordem', () => {
    const { fixture } = criar([
      atividade({ id: 3, titulo: 'Hoje sem hora' }),
      atividade({ id: 1, titulo: 'Atrasada', prazo: '2026-12-09' }),
      atividade({ id: 2, titulo: 'Hoje com hora', prazoHora: '09:00' }),
      atividade({ id: 4, titulo: 'Futura', prazo: '2026-12-11' }),
    ]);
    expect(
      [...fixture.nativeElement.querySelectorAll('.linha b')].map((elemento: Element) =>
        elemento.textContent?.trim(),
      ),
    ).toEqual(['Atrasada', 'Hoje com hora', 'Hoje sem hora']);
  });
  it('mostra o anel com feitas, percentual, texto e uma casa decimal no traço', () => {
    const { fixture } = criar([
      atividade({ id: 1, coluna: 'FEITO', concluidaEm: '2026-12-10T12:00:00Z' }),
      atividade({ id: 2 }),
      atividade({ id: 3, prazo: '2026-12-09' }),
    ]);
    expect(fixture.nativeElement.querySelector('.anel').getAttribute('aria-label')).toBe(
      '33% concluído',
    );
    expect(fixture.nativeElement.querySelector('.anel b')?.textContent).toBe('1/3');
    expect(
      fixture.nativeElement.querySelector('circle.prog')?.getAttribute('stroke-dasharray'),
    ).toBe('33.0 100');
  });
  it('marca pelo Hoje, solta confete e avisa', async () => {
    const { fixture, mover, confete, aviso } = criar([atividade()]);
    const origem = document.createElement('button');
    await fixture.componentInstance.alternar(atividade(), {
      currentTarget: origem,
    } as unknown as Event);
    expect(mover).toHaveBeenCalledWith(1, 'FEITO', null);
    expect(confete.soltar).toHaveBeenCalledWith(origem);
    expect(aviso.mostrar).toHaveBeenCalledWith('Atividade concluída.');
  });
  it('desmarca para A fazer', async () => {
    const feita = atividade({ coluna: 'FEITO', concluidaEm: '2026-12-10T12:00:00Z' });
    const { fixture, mover } = criar([feita]);
    await fixture.componentInstance.alternar(feita, new Event('click'));
    expect(mover).toHaveBeenCalledWith(1, 'A_FAZER', null);
  });
  it('mostra vazio pronto', () =>
    expect(criar().fixture.nativeElement.textContent).toContain('Nada com prazo para hoje.'));
  it('abre nova atividade', () => {
    const { fixture, nova } = criar();
    fixture.nativeElement.querySelector('.hero-a button').click();
    expect(nova).toHaveBeenCalledOnce();
  });
  it('mostra atraso de dois dias e checklist na linha', () => {
    const { fixture } = criar([
      atividade({
        prazo: '2026-12-08',
        itens: [
          { id: 8, texto: 'Ler', feito: true },
          { id: 9, texto: 'Enviar', feito: false },
        ],
      }),
    ]);
    expect(fixture.nativeElement.querySelector('.linha .meta').textContent).toContain('1/2 itens');
    expect(fixture.nativeElement.querySelector('.linha .atraso')?.textContent).toContain(
      'Atrasada 2 dias',
    );
  });
  it('acompanha o relógio', () => {
    const { fixture, agora } = criar([atividade()]);
    const antes = fixture.nativeElement.querySelector('.hero-d').textContent;
    agora.set(new Date('2026-12-11T15:00:00Z'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.hero-d').textContent).not.toBe(antes);
  });
});
