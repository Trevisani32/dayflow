import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AtividadesService } from '../../core/atividades/atividades.service';
import { Aviso } from '../../core/avisos/aviso';
import { AvisosService } from '../../core/avisos/avisos.service';
import { EventosService } from '../../core/calendario/eventos.service';
import { Ocorrencia } from '../../core/calendario/evento';
import { Atividade } from '../../core/atividades/atividade';
import { AuthService } from '../../core/auth/auth.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { FinancasService } from '../../core/financas/financas.service';
import { Relogio } from '../../core/tempo/relogio';
import type { Meta } from '../../core/metas/meta';
import { MetasService } from '../../core/metas/metas.service';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Confete } from '../../shared/confete/confete';
import { PaineisDeAtividade } from '../atividades/paineis-de-atividade';
import { PaineisDeEvento } from '../calendario/paineis-de-evento';
import { PaineisDeAviso } from '../avisos/paineis-de-aviso';
import { PaineisDeMeta } from '../metas/paineis-de-meta';
import { PaineisDeFinancas } from '../financas/paineis-de-financas';
import { ConcluidasService } from '../../core/desempenho/concluidas.service';
import type { AtividadeConcluida } from '../../core/desempenho/desempenho';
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

function ocorrencia(parcial: Partial<Ocorrencia> = {}): Ocorrencia {
  return {
    eventoId: 1,
    espacoId: 1,
    titulo: 'Reunião',
    data: '2026-12-10',
    inicio: null,
    fim: null,
    local: null,
    repeticao: null,
    ...parcial,
  };
}

function avisoDoMural(parcial: Partial<Aviso> = {}): Aviso {
  return { id: 1, espacoId: 1, texto: 'Recado fixado', cor: 'AMARELO', fixado: true, validade: null, criadoEm: '2026-12-10T10:00:00Z', atualizadoEm: '2026-12-10T10:00:00Z', ...parcial };
}
function meta(parcial: Partial<Meta> = {}): Meta { return { id: 1, espacoId: 1, sonhoId: null, titulo: 'Ler', prazo: null, medida: 'ETAPAS', situacao: 'ATIVA', unidade: null, alvo: null, valorAtual: null, etapas: [{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }, { id: 3, texto: 'C', feito: true }], criadoEm: '', atualizadoEm: '', ...parcial }; }

describe('Hoje', () => {
  const concluida = (id: number, concluidaEm: string): AtividadeConcluida => ({ id, espacoId: 1, titulo: `Feita ${id}`, prazo: null, etiquetas: [], iniciadaEm: null, concluidaEm, criadoEm: '2026-11-01T12:00:00Z' });
  function criar(
    lista: readonly Atividade[] = [],
    instante = new Date('2026-12-10T15:00:00Z'),
    avisosIniciais: readonly Aviso[] = [],
    concluidasIniciais: readonly AtividadeConcluida[] = [],
  ): {
    fixture: ComponentFixture<Hoje>;
    mover: ReturnType<typeof vi.fn>;
    nova: ReturnType<typeof vi.fn>;
    agora: ReturnType<typeof signal<Date>>;
    ocorrencias: WritableSignal<readonly Ocorrencia[]>;
    janela: WritableSignal<string | null>;
    estadoEventos: WritableSignal<'vazio' | 'carregando' | 'pronto' | 'erro'>;
    carregarEventos: ReturnType<typeof vi.fn>;
    confete: { soltar: ReturnType<typeof vi.fn> };
    aviso: { mostrar: ReturnType<typeof vi.fn> };
    avisos: WritableSignal<readonly Aviso[]>;
    estadoAvisos: WritableSignal<'vazio' | 'carregando' | 'pronto' | 'erro'>;
    idsAvisos: WritableSignal<string | null>;
    carregarAvisos: ReturnType<typeof vi.fn>;
    fixarAviso: ReturnType<typeof vi.fn>;
    paineisDeAviso: { abrir: ReturnType<typeof vi.fn> };
    metas: WritableSignal<readonly Meta[]>;
    estadoMetas: WritableSignal<'vazio' | 'carregando' | 'pronto' | 'erro'>;
    idsMetas: WritableSignal<string | null>;
    carregarMetas: ReturnType<typeof vi.fn>;
    paineisDeMeta: { abrir: ReturnType<typeof vi.fn> };
    idsSelecionados: WritableSignal<readonly number[] | null>;
    atividades: WritableSignal<readonly Atividade[]>;
    carregarConcluidas: ReturnType<typeof vi.fn>;
    financas: {
      contasDaJanela: WritableSignal<readonly unknown[]>;
      movimentoDoMesAtual: WritableSignal<{ mes: string; receitas: number; despesas: number }>;
      pessoalNaSelecao: WritableSignal<boolean>;
      estadoDaJanela: WritableSignal<string>;
      estadoDoResumo: WritableSignal<string>;
      carregarCategorias: ReturnType<typeof vi.fn>;
      carregarContas: ReturnType<typeof vi.fn>;
      carregarResumo: ReturnType<typeof vi.fn>;
    };
  } {
    const atividades = signal(lista);
    const ocorrencias = signal<readonly Ocorrencia[]>([]);
    const estado = signal<'pronto'>('pronto');
    const agora = signal(instante);
    const mover = vi
      .fn()
      .mockResolvedValue(atividade({ coluna: 'FEITO', concluidaEm: '2026-12-10T15:00:00Z' }));
    const nova = vi.fn();
    const confete = { soltar: vi.fn() };
    const aviso = { mostrar: vi.fn() };
    const estadoEventos = signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto');
    const janela = signal<string | null>('1|2026-12-10|2026-12-16');
    const carregarEventos = vi.fn(() => ocorrencias());
    const avisos = signal(avisosIniciais);
    const estadoAvisos = signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto');
    const idsAvisos = signal<string | null>('1');
    const carregarAvisos = vi.fn(() => avisos());
    const fixarAviso = vi.fn();
    const metas = signal<readonly Meta[]>([]);
    const estadoMetas = signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto');
    const idsMetas = signal<string | null>('1');
    const carregarMetas = vi.fn(() => Promise.resolve());
    const paineisDeAviso = { abrir: vi.fn() };
    const paineisDeMeta = { abrir: vi.fn() };
    const carregarConcluidas = vi.fn<() => Promise<readonly AtividadeConcluida[]>>().mockResolvedValue(concluidasIniciais);
    const idsSelecionados = signal<readonly number[] | null>([1]);
    const financas = {
      contasDaJanela: signal<readonly unknown[]>([]),
      movimentoDoMesAtual: signal({ mes: '2026-12', receitas: 0, despesas: 0 }),
      pessoalNaSelecao: signal(true),
      estadoDaJanela: signal('pronto'),
      estadoDoResumo: signal('pronto'),
      carregarCategorias: vi.fn(),
      carregarContas: vi.fn(),
      carregarResumo: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [Hoje],
      providers: [
        { provide: AuthService, useValue: { usuario: signal({ nome: 'Dono da Casa' }) } },
        { provide: SelecaoDeEspaco, useValue: { idsSelecionados } },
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
        {
          provide: EventosService,
          useValue: {
            ocorrencias,
            estado: estadoEventos,
            janelaCarregada: janela,
            carregar: carregarEventos,
            recarregar: vi.fn(),
          },
        },
        { provide: AvisosService, useValue: { avisos, estado: estadoAvisos, idsCarregados: idsAvisos, carregar: carregarAvisos, fixar: fixarAviso } },
        { provide: MetasService, useValue: { metas, estado: estadoMetas, idsCarregados: idsMetas, carregar: carregarMetas } },
        { provide: ConcluidasService, useValue: { doPeriodo: carregarConcluidas } },
        { provide: Relogio, useValue: { agora } },
        { provide: PaineisDeAtividade, useValue: { abrirNova: nova, abrir: vi.fn() } },
        { provide: PaineisDeEvento, useValue: { abrir: vi.fn() } },
        { provide: PaineisDeAviso, useValue: paineisDeAviso },
        { provide: PaineisDeMeta, useValue: paineisDeMeta },
        { provide: FinancasService, useValue: financas },
        { provide: PaineisDeFinancas, useValue: { abrirConta: vi.fn(), abrirPagamento: vi.fn() } },
        provideRouter([]),
        { provide: Confete, useValue: confete },
        { provide: AvisoRapido, useValue: aviso },
      ],
    });
    const fixture = TestBed.createComponent(Hoje);
    fixture.detectChanges();
    return { fixture, mover, nova, agora, ocorrencias, janela, estadoEventos, carregarEventos, confete, aviso, avisos, estadoAvisos, idsAvisos, carregarAvisos, fixarAviso, paineisDeAviso, metas, estadoMetas, idsMetas, carregarMetas, paineisDeMeta, idsSelecionados, atividades, carregarConcluidas, financas };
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
  it('desloca a janela de eventos quando vira o dia', () => {
    const { fixture, agora, carregarEventos } = criar();
    agora.set(new Date('2026-12-11T15:00:00Z'));
    fixture.detectChanges();
    expect(carregarEventos).toHaveBeenLastCalledWith([1], '2026-12-11', '2026-12-17');
  });
  it('não recarrega eventos quando chega uma nova lista', () => {
    const { fixture, ocorrencias, carregarEventos } = criar();
    const chamadas = carregarEventos.mock.calls.length;
    ocorrencias.set([ocorrencia()]);
    fixture.detectChanges();
    expect(carregarEventos).toHaveBeenCalledTimes(chamadas);
  });
  it('só mostra o vazio de eventos com a janela do Hoje', () => {
    const { fixture, janela } = criar();
    janela.set('1|2026-11-29|2027-01-02');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Nenhum evento nos próximos dias.');
    janela.set('1|2026-12-10|2026-12-16');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nenhum evento nos próximos dias.');
  });
  it('resume atividades e eventos da agenda', () => {
    const { fixture, ocorrencias } = criar([atividade(), atividade({ id: 2, titulo: 'Banco' })]);
    ocorrencias.set([ocorrencia(), ocorrencia({ eventoId: 2, titulo: 'Almoço' })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.res')?.textContent).toContain('2 atividades pedem atenção hoje e 2 eventos na agenda.');
  });
  it('resume nenhuma atividade pendente e um evento na agenda', () => {
    const { fixture, ocorrencias } = criar();
    ocorrencias.set([ocorrencia()]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.res')?.textContent).toContain(
      'Nenhuma atividade pendente para hoje e 1 evento na agenda.',
    );
  });
  it('mantém o resumo sem eventos quando a agenda está vazia', () => {
    const { fixture } = criar([atividade()]);
    expect(fixture.nativeElement.querySelector('.res')?.textContent).toContain('1 atividade pede atenção hoje.');
  });
  it('destaca o próximo evento de hoje ainda futuro', () => {
    const { fixture, ocorrencias } = criar();
    ocorrencias.set([ocorrencia({ titulo: 'Reunião', inicio: '15:00' })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.proximo')?.textContent).toContain('Próximo: Reunião às 15:00');
  });
  it('ignora horário passado de hoje e destaca amanhã', () => {
    const { fixture, ocorrencias } = criar();
    ocorrencias.set([ocorrencia({ titulo: 'Passado', inicio: '10:00' }), ocorrencia({ eventoId: 2, titulo: 'Aniversário', data: '2026-12-11' })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.proximo')?.textContent).toContain('Próximo: amanhã, Aniversário');
  });
  it('inclui a hora no próximo evento de amanhã', () => {
    const { fixture, ocorrencias } = criar();
    ocorrencias.set([ocorrencia({ data: '2026-12-11', inicio: '09:00' })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.proximo')?.textContent).toContain('amanhã, Reunião às 09:00');
  });
  it('não renderiza o próximo quando não existe evento futuro', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.querySelector('.proximo')).toBeNull();
  });
  it('mostra sete dias, Hoje no primeiro e até oito pontos', () => {
    const { fixture, ocorrencias } = criar();
    ocorrencias.set(Array.from({ length: 9 }, (_, indice) => ocorrencia({ eventoId: indice + 1 })));
    fixture.detectChanges();
    const dias = fixture.nativeElement.querySelectorAll('.dia-s');
    expect(dias).toHaveLength(7); expect(dias[0].classList.contains('hoje')).toBe(true); expect(dias[0].querySelectorAll('i')).toHaveLength(8); expect(dias[0].getAttribute('aria-label')).toContain('9 itens');
  });
  it('leva o dia da semana para o calendário', async () => {
    const { fixture } = criar();
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockImplementation(() => Promise.resolve(true));
    (fixture.nativeElement.querySelectorAll('.dia-s')[1] as HTMLButtonElement).click();
    expect(navegar).toHaveBeenCalledWith(['/calendario'], { queryParams: { dia: '2026-12-11' } });
  });
  it('agrupa no máximo cinco eventos dos próximos dias', () => {
    const { fixture, ocorrencias } = criar();
    ocorrencias.set([
      ocorrencia({ eventoId: 1, titulo: 'Hoje', data: '2026-12-10' }),
      ocorrencia({ eventoId: 2, titulo: 'Amanhã', data: '2026-12-11' }),
      ocorrencia({ eventoId: 3, titulo: 'Sábado', data: '2026-12-12' }),
      ocorrencia({ eventoId: 4, titulo: 'Extra 1', data: '2026-12-12' }),
      ocorrencia({ eventoId: 5, titulo: 'Extra 2', data: '2026-12-12' }),
      ocorrencia({ eventoId: 6, titulo: 'Fora do limite', data: '2026-12-13' }),
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.bento .ag .ev')).toHaveLength(5);
    expect([...fixture.nativeElement.querySelectorAll('.bento .ag h3')].map((titulo: HTMLElement) => titulo.textContent?.trim())).toEqual(['hoje', 'amanhã', 'sábado, 12 de dezembro']);
  });
  it('carrega a janela de sete dias do Hoje', () => {
    const { carregarEventos } = criar();
    expect(carregarEventos).toHaveBeenCalledWith([1], '2026-12-10', '2026-12-16');
  });
  it('mantém o link Agenda e move os blocos para o layout b-2', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.querySelector('a.btn.vidro')?.getAttribute('href')).toBe('/calendario');
    expect(fixture.nativeElement.querySelectorAll('.bento .b-2')).toHaveLength(3);
  });
  it('carrega metas com os espaços selecionados', () => {
    const { carregarMetas } = criar();
    expect(carregarMetas).toHaveBeenCalledWith([1]);
  });
  it('mostra só metas ativas dos espaços atuais, até quatro', () => {
    const { fixture, metas } = criar();
    metas.set([meta({ titulo: 'A' }), meta({ id: 2, titulo: 'Pausada', situacao: 'PAUSADA' }), meta({ id: 3, titulo: 'Concluída', situacao: 'CONCLUIDA' }), meta({ id: 4, titulo: 'Outro espaço', espacoId: 2 }), meta({ id: 5, titulo: 'B' }), meta({ id: 6, titulo: 'C' }), meta({ id: 7, titulo: 'D' }), meta({ id: 8, titulo: 'E' })]);
    fixture.detectChanges();
    expect(Array.from(fixture.nativeElement.querySelectorAll('.meta-an > span') as NodeListOf<Element>).map((elemento) => elemento.textContent?.trim())).toEqual(['A', 'B', 'C', 'D']);
  });
  it('usa progresso exato no traço e arredondado no texto da meta', () => {
    const { fixture, metas } = criar(); metas.set([meta({ etapas: [{ id: 1, texto: 'A', feito: true }, { id: 2, texto: 'B', feito: false }, { id: 3, texto: 'C', feito: false }] })]); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.meta-an .anel')?.getAttribute('aria-label')).toBe('33% concluído');
    expect(fixture.nativeElement.querySelector('.meta-an circle.prog')?.getAttribute('stroke-dasharray')).toBe('33.3 100');
  });
  it('abre a meta ao clicar no anel', () => { const { fixture, metas, paineisDeMeta } = criar(); metas.set([meta()]); fixture.detectChanges(); (fixture.nativeElement.querySelector('.meta-an') as HTMLButtonElement).click(); expect(paineisDeMeta.abrir).toHaveBeenCalledWith(1); });
  it('mostra contas e o resumo financeiro quando Pessoal está selecionado', () => {
    const { fixture, financas } = criar();
    financas.movimentoDoMesAtual.set({ mes: '2026-12', receitas: 1000, despesas: 250 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Contas a vencer');
    expect(fixture.nativeElement.textContent).toContain('Dez até agora');
    expect(fixture.nativeElement.textContent).toContain('Receitas');
    expect(fixture.nativeElement.textContent).toContain('Despesas');
    expect(fixture.nativeElement.textContent).toContain('Resultado');
  });
  it('nao mostra trilhas vazias no resumo financeiro', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.querySelectorAll('.barras .t')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('.barras .r > span:nth-child(2)')).toHaveLength(3);
  });
  it('pede a janela de hoje menos três a hoje mais sete atravessando o mês', () => {
    const { financas } = criar([], new Date('2026-12-29T15:00:00Z'));
    expect(financas.carregarContas).toHaveBeenCalledWith('2026-12', '2027-01');
  });
  it('calcula o resultado financeiro como receitas menos despesas', () => {
    const { fixture, financas } = criar();
    financas.movimentoDoMesAtual.set({ mes: '2026-12', receitas: 1000, despesas: 250 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('R$ 750,00');
    expect(fixture.nativeElement.textContent).not.toContain('−R$ 750,00');
  });
  it('não mostra os blocos financeiros sem Pessoal', () => {
    const { fixture, financas, idsSelecionados } = criar();
    idsSelecionados.set([2]); financas.pessoalNaSelecao.set(false); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Contas a vencer');
    expect(fixture.nativeElement.textContent).not.toContain('até agora');
  });
  it('mostra o vazio das contas depois da janela pronta', () => {
    const { fixture, financas } = criar();
    financas.estadoDaJanela.set('pronto'); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nada vencendo nos próximos 7 dias.');
  });
  it('espera a resposta das metas antes do vazio', () => { const { fixture, estadoMetas, idsMetas } = criar(); estadoMetas.set('carregando'); fixture.detectChanges(); expect(fixture.nativeElement.textContent).not.toContain('Nenhuma meta neste espaço.'); estadoMetas.set('pronto'); idsMetas.set('1'); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Nenhuma meta neste espaço.'); });
  it('mostra só avisos fixados vigentes selecionados, em mural mini e na ordem', () => {
    const { fixture } = criar([], undefined, [
      avisoDoMural({ id: 1, texto: 'Comum', fixado: false }),
      avisoDoMural({ id: 2, texto: 'Fixado antigo', criadoEm: '2026-12-09T10:00:00Z' }),
      avisoDoMural({ id: 3, texto: 'Fixado novo', criadoEm: '2026-12-10T11:00:00Z' }),
      avisoDoMural({ id: 4, texto: 'Vencido', validade: '2026-12-09' }),
      avisoDoMural({ id: 5, texto: 'Outro espaço', espacoId: 2 }),
    ]);
    const notas = Array.from(fixture.nativeElement.querySelectorAll('.mural.mini app-nota') as NodeListOf<HTMLElement>);
    expect(notas.map((nota) => nota.textContent?.trim())).toEqual([expect.stringContaining('Fixado novo'), expect.stringContaining('Fixado antigo')]);
    expect(notas.every((nota) => nota.classList.contains('nota-mini'))).toBe(true);
  });
  it('só mostra vazio de avisos com resposta pronta da seleção atual', () => {
    const { fixture, idsAvisos, estadoAvisos } = criar();
    idsAvisos.set('2'); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Nenhum aviso fixado.');
    idsAvisos.set('1'); estadoAvisos.set('carregando'); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Nenhum aviso fixado.');
    estadoAvisos.set('pronto'); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nenhum aviso fixado.');
  });
  it('carrega avisos uma vez quando o serviço lê o signal de avisos', () => {
    const { fixture, carregarAvisos, avisos } = criar();
    expect(carregarAvisos).toHaveBeenCalledOnce();
    expect(carregarAvisos).toHaveBeenCalledWith([1]);
    avisos.set([avisoDoMural({ texto: 'Mudou' })]);
    fixture.detectChanges();
    expect(carregarAvisos).toHaveBeenCalledOnce();
  });
  it('desafixa o aviso pelo bloco do Hoje', () => {
    const { fixture, fixarAviso } = criar([], undefined, [avisoDoMural()]);
    (fixture.nativeElement.querySelector('.mural.mini [aria-pressed="true"]') as HTMLButtonElement).click();
    expect(fixarAviso).toHaveBeenCalledWith(1, false);
  });
  it('abre o painel de aviso ao editar uma nota do mural', () => {
    const { fixture, paineisDeAviso } = criar([], undefined, [avisoDoMural()]);
    (fixture.nativeElement.querySelector('.mural.mini [aria-label="Editar o aviso"]') as HTMLButtonElement).click();
    expect(paineisDeAviso.abrir).toHaveBeenCalledWith(1);
  });
  it('mantém o bloco de avisos b-6 com link para todos', () => {
    const { fixture } = criar();
    const blocos = Array.from(fixture.nativeElement.querySelectorAll('.bento .bloco.b-3') as NodeListOf<Element>);
    const bloco = blocos.find((item) => item.textContent?.includes('Avisos fixados'));
    expect(bloco?.querySelector('a')?.getAttribute('href')).toBe('/avisos');
  });
  it('abre o painel da meta pelo id da própria meta', () => { const { fixture, metas, paineisDeMeta } = criar(); metas.set([meta({ id: 7, espacoId: 1 })]); fixture.detectChanges(); (fixture.nativeElement.querySelector('.meta-an') as HTMLButtonElement).click(); expect(paineisDeMeta.abrir).toHaveBeenCalledWith(7); });

  it('mostra seis colunas de Concluidas por semana', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.querySelectorAll('.colunas > div')).toHaveLength(6);
  });

  it('conta a conclusao de 02:30Z no dia de Sao Paulo', async () => {
    const { fixture } = criar([], new Date('2026-12-10T15:00:00Z'), [], [concluida(1, '2026-12-10T02:30:00Z')]);
    await Promise.resolve(); fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.colunas > div:last-child b')?.textContent).toBe('1');
  });

  it('rotula a semana atual como Esta e as anteriores em dd/mm', () => {
    const { fixture } = criar();
    const rotulos = [...fixture.nativeElement.querySelectorAll('.colunas > div span')].map((item: Element) => item.textContent?.trim());

    expect(rotulos).toHaveLength(6);
    expect(rotulos.at(-1)).toBe('Esta');
    expect(rotulos[0]).toMatch(/^\d{2}\/\d{2}$/);
  });

  it('usa altura minima quatro e mantem a proporcao das semanas', async () => {
    const { fixture } = criar([], new Date('2026-12-10T15:00:00Z'), [], [
      concluida(1, '2026-11-05T15:00:00Z'), concluida(2, '2026-12-09T15:00:00Z'), concluida(3, '2026-12-09T16:00:00Z'), concluida(4, '2026-12-09T17:00:00Z'),
    ]);
    await Promise.resolve(); fixture.detectChanges();
    const alturas = [...fixture.nativeElement.querySelectorAll('.colunas > div i')].map((item: HTMLElement) => item.style.height);

    expect(alturas).toContain('4px');
    expect(alturas.at(-1)).toBe('100px');
    expect(alturas).toContain('33.33333333333333px');
  });

  it('recarrega as concluidas ao mudar a selecao, com os parametros da nova selecao', () => {
    const { idsSelecionados, carregarConcluidas } = criar();
    idsSelecionados.set([2]); TestBed.tick();

    expect(carregarConcluidas).toHaveBeenLastCalledWith([2], '2026-10-30', '2026-12-10');
  });

  it('mantém as concluídas da segunda seleção quando a primeira responde por último', async () => {
    const { fixture, idsSelecionados, carregarConcluidas } = criar();
    let resolverDaPrimeira!: (valor: readonly AtividadeConcluida[]) => void;
    let resolverDaSegunda!: (valor: readonly AtividadeConcluida[]) => void;
    carregarConcluidas.mockReset()
      .mockImplementationOnce(() => new Promise((resolve) => { resolverDaPrimeira = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolverDaSegunda = resolve; }));

    idsSelecionados.set([2]); TestBed.tick();
    idsSelecionados.set([3]); TestBed.tick();
    resolverDaSegunda([]);
    await Promise.resolve();
    resolverDaPrimeira([concluida(1, '2026-12-10T15:00:00Z')]);
    await Promise.resolve(); fixture.detectChanges();

    expect(fixture.componentInstance.concluidasPorSemana().at(-1)?.total).toBe(0);
  });

  it('deixa Avisos fixados em b-3 e recarrega quando muda a assinatura das feitas', () => {
    const { fixture, atividades, carregarConcluidas } = criar();
    const bloco = [...fixture.nativeElement.querySelectorAll('.bento .bloco')].find((item: Element) => item.textContent?.includes('Avisos fixados')) as HTMLElement;
    const antes = carregarConcluidas.mock.calls.length;
    atividades.set([atividade({ id: 9, coluna: 'FEITO', concluidaEm: '2026-12-10T15:00:00Z' })]); TestBed.tick();

    expect(bloco.classList).toContain('b-3');
    expect(carregarConcluidas.mock.calls.length).toBeGreaterThan(antes);
  });
});
