import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Atividade } from '../../core/atividades/atividade';
import { AtividadesService } from '../../core/atividades/atividades.service';
import { Ocorrencia } from '../../core/calendario/evento';
import { EventosService, chaveDaJanela } from '../../core/calendario/eventos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { FinancasService } from '../../core/financas/financas.service';
import { MetasService } from '../../core/metas/metas.service';
import type { Meta } from '../../core/metas/meta';
import { Relogio } from '../../core/tempo/relogio';
import { PaineisDeAtividade } from '../atividades/paineis-de-atividade';
import { PaineisDeMeta } from '../metas/paineis-de-meta';
import { PaineisDeFinancas } from '../financas/paineis-de-financas';
import { PaineisDeEvento } from './paineis-de-evento';
import { CalendarioTela } from './calendario';

function ocorrencia(parcial: Partial<Ocorrencia> = {}): Ocorrencia {
  return { eventoId: 1, espacoId: 1, titulo: 'Reunião', data: '2026-12-10', inicio: null, fim: null, local: null, repeticao: null, ...parcial };
}
function atividade(parcial: Partial<Atividade> = {}): Atividade {
  return { id: 10, espacoId: 1, titulo: 'Prazo', descricao: null, prazo: '2026-12-10', prazoHora: null, prioridade: 'MEDIA', coluna: 'A_FAZER', etiquetas: [], itens: [], iniciadaEm: null, concluidaEm: null, criadoEm: '', atualizadoEm: '', ...parcial };
}

interface Contexto {
  fixture: ComponentFixture<CalendarioTela>;
  ids: WritableSignal<readonly number[] | null>;
  ocorrencias: WritableSignal<readonly Ocorrencia[]>;
  atividades: WritableSignal<readonly Atividade[]>;
  estadoEventos: WritableSignal<'vazio' | 'carregando' | 'pronto' | 'erro'>;
  estadoAtividades: WritableSignal<'vazio' | 'carregando' | 'pronto' | 'erro'>;
  estadoMetas: WritableSignal<'vazio' | 'carregando' | 'pronto' | 'erro'>;
  metas: WritableSignal<readonly Meta[]>;
  idsMetas: WritableSignal<string | null>;
  janela: WritableSignal<string | null>;
  janelaDasContas: WritableSignal<string | null>;
  contasDaJanela: WritableSignal<readonly unknown[]>;
  pessoalNaSelecao: WritableSignal<boolean>;
  carregarContas: ReturnType<typeof vi.fn>;
  abrirConta: ReturnType<typeof vi.fn>;
  carregarEventos: ReturnType<typeof vi.fn>;
  carregarAtividades: ReturnType<typeof vi.fn>;
  carregarMetas: ReturnType<typeof vi.fn>;
  recarregarEventos: ReturnType<typeof vi.fn>;
  abrirEvento: ReturnType<typeof vi.fn>;
  abrirAtividade: ReturnType<typeof vi.fn>;
  abrirMeta: ReturnType<typeof vi.fn>;
  novoEvento: ReturnType<typeof vi.fn>;
  navegar: ReturnType<typeof vi.fn>;
}

async function criar(parametros: Record<string, string> = {}): Promise<Contexto> {
  const ids = signal<readonly number[] | null>([1]);
  const ocorrencias = signal<readonly Ocorrencia[]>([]);
  const atividades = signal<readonly Atividade[]>([]);
  const estadoEventos = signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto');
  const estadoAtividades = signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto');
  const estadoMetas = signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto');
  const idsMetas = signal<string | null>('1');
  const metas = signal<readonly Meta[]>([]);
  const janela = signal<string | null>('1|2026-11-29|2027-01-02');
  const janelaDasContas = signal<string | null>('2026-11|2027-01');
  const contasDaJanela = signal<readonly unknown[]>([]);
  const pessoalNaSelecao = signal(true);
  const carregarContas = vi.fn();
  const carregarEventos = vi.fn(() => ocorrencias());
  const carregarAtividades = vi.fn(() => {
    atividades();
    return Promise.resolve();
  });
  const carregarMetas = vi.fn(() => Promise.resolve());
  const recarregarEventos = vi.fn();
  const abrirEvento = vi.fn();
  const abrirAtividade = vi.fn();
  const abrirMeta = vi.fn();
  const abrirConta = vi.fn();
  const novoEvento = vi.fn();
  const navegar = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    imports: [CalendarioTela],
    providers: [
      { provide: EventosService, useValue: { ocorrencias, estado: estadoEventos, janelaCarregada: janela, carregar: carregarEventos, recarregar: recarregarEventos } },
      { provide: AtividadesService, useValue: { atividades, estado: estadoAtividades, carregar: carregarAtividades, recarregar: vi.fn() } },
      { provide: MetasService, useValue: { metas, estado: estadoMetas, idsCarregados: idsMetas, carregar: carregarMetas, recarregar: vi.fn() } },
      { provide: SelecaoDeEspaco, useValue: { idsSelecionados: ids } },
      { provide: EspacosService, useValue: { espacos: signal([{ id: 1, tipo: 'PESSOAL', nome: 'Pessoal', cor: '#7c5cff', arquivado: false }]) } },
      { provide: FinancasService, useValue: { contasDaJanela, janelaDasContas, pessoalNaSelecao, estadoDaJanela: signal('pronto'), carregarCategorias: vi.fn(), carregarContas, recarregar: vi.fn() } },
      { provide: Relogio, useValue: { agora: signal(new Date('2026-12-10T15:00:00Z')) } },
      { provide: PaineisDeEvento, useValue: { abrir: abrirEvento, abrirNovo: novoEvento } },
      { provide: PaineisDeAtividade, useValue: { abrir: abrirAtividade } },
      { provide: PaineisDeMeta, useValue: { abrir: abrirMeta } },
      { provide: PaineisDeFinancas, useValue: { abrirConta } },
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(parametros)) } },
      { provide: Router, useValue: { navigate: navegar } },
    ],
  });
  const fixture = TestBed.createComponent(CalendarioTela);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, ids, ocorrencias, atividades, metas, estadoEventos, estadoAtividades, estadoMetas, idsMetas, janela, janelaDasContas, contasDaJanela, pessoalNaSelecao, carregarContas, carregarEventos, carregarAtividades, carregarMetas, recarregarEventos, abrirEvento, abrirAtividade, abrirMeta, abrirConta, novoEvento, navegar };
}

describe('CalendarioTela', () => {
  it('mostra sete cabeçalhos e a grade de dezembro com 35 células', async () => {
    const { fixture } = await criar();
    expect(fixture.nativeElement.querySelectorAll('.sem')).toHaveLength(7);
    expect(fixture.nativeElement.querySelectorAll('.cel')).toHaveLength(35);
  });
  it('marca o dia fora do mês e o dia de hoje', async () => {
    const { fixture } = await criar();
    expect(fixture.nativeElement.querySelector('[aria-label^="domingo, 29 de novembro"]')?.classList.contains('fora')).toBe(true);
    expect(fixture.nativeElement.querySelector('[aria-label^="quinta-feira, 10 de dezembro"]')?.classList.contains('hoje')).toBe(true);
  });
  it('expõe a quantidade de itens no rótulo acessível da célula', async () => {
    const contexto = await criar(); contexto.ocorrencias.set([ocorrencia(), ocorrencia({ eventoId: 2, titulo: 'Almoço' })]); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.querySelector('[aria-label^="quinta-feira, 10 de dezembro"]')?.getAttribute('aria-label')).toBe('quinta-feira, 10 de dezembro, 2 itens');
  });
  it('limita os cartões da célula a três e informa os restantes', async () => {
    const contexto = await criar(); contexto.ocorrencias.set(Array.from({ length: 5 }, (_, indice) => ocorrencia({ eventoId: indice + 1, titulo: `Evento ${indice + 1}` }))); contexto.fixture.detectChanges();
    const celula = contexto.fixture.nativeElement.querySelector('[aria-label^="quinta-feira, 10 de dezembro"]');
    expect(celula.querySelectorAll('.ce')).toHaveLength(3); expect(celula.querySelector('.mais-n')?.textContent).toContain('+2');
  });
  it('limita os pontos da célula a quatro', async () => {
    const contexto = await criar(); contexto.ocorrencias.set(Array.from({ length: 5 }, (_, indice) => ocorrencia({ eventoId: indice + 1 }))); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.querySelector('[aria-label^="quinta-feira, 10 de dezembro"] .pontos').querySelectorAll('i')).toHaveLength(4);
  });
  it('seleciona uma célula e troca o título do bloco lateral', async () => {
    const { fixture } = await criar(); (fixture.nativeElement.querySelector('[aria-label^="sexta-feira, 11 de dezembro"]') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-label^="sexta-feira, 11 de dezembro"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.querySelector('.bloco h2')?.textContent).toContain('Sexta-feira, 11 de dezembro');
  });
  it('leva o título do mês ao clicar em uma célula fora dele', async () => {
    const { fixture } = await criar(); (fixture.nativeElement.querySelector('[aria-label^="sábado, 2 de janeiro"]') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cal-topo h2')?.textContent).toContain('janeiro de 2027');
  });
  it('navega para a grade seguinte e carrega seus eventos', async () => {
    const contexto = await criar(); (contexto.fixture.nativeElement.querySelector('[aria-label="Próximo mês"]') as HTMLButtonElement).click(); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.querySelector('.cal-topo h2')?.textContent).toContain('janeiro de 2027');
    expect(contexto.carregarEventos).toHaveBeenLastCalledWith([1], '2026-12-27', '2027-02-06');
  });
  it('preserva o dia ao avançar dois meses e limita fevereiro', async () => {
    const contexto = await criar();
    (contexto.fixture.nativeElement.querySelector('[aria-label="Próximo mês"]') as HTMLButtonElement).click();
    (contexto.fixture.nativeElement.querySelector('[aria-label="Próximo mês"]') as HTMLButtonElement).click(); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.querySelector('.cal-topo h2')?.textContent).toContain('fevereiro de 2027');
    expect(contexto.fixture.nativeElement.querySelector('[aria-label^="quarta-feira, 10 de fevereiro"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(contexto.fixture.nativeElement.querySelector('.bloco h2')?.textContent?.trim()).toBe('Quarta-feira, 10 de fevereiro');
  });
  it('mostra uma ocorrência da nova grade no bloco do dia preservado', async () => {
    const contexto = await criar(); contexto.fixture.componentInstance.andar(2); contexto.ocorrencias.set([ocorrencia({ data: '2027-02-10', titulo: 'Aniversário' })]); contexto.janela.set(chaveDaJanela([1], '2027-01-31', '2027-03-06')); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.querySelector('.bloco')?.textContent).toContain('Aniversário');
  });
  it('usa o dia da URL e arredonda o dia 31 ao mês seguinte', async () => {
    const contexto = await criar({ dia: '2030-01-31' }); contexto.fixture.componentInstance.andar(1); contexto.fixture.detectChanges();
    expect(contexto.fixture.componentInstance.diaSelecionado()).toBe('2030-02-28');
  });
  it('volta ao dia de hoje', async () => {
    const { fixture } = await criar({ dia: '2030-01-31' });
    [...fixture.nativeElement.querySelectorAll('.cal-topo button')].find((botao: HTMLButtonElement) => botao.textContent.trim() === 'Hoje')?.click(); fixture.detectChanges();
    expect(fixture.componentInstance.diaSelecionado()).toBe('2026-12-10');
  });
  it('corta a grade inicial no limite inferior e desabilita o mês anterior', async () => {
    const contexto = await criar({ dia: '2000-01-01' });
    expect(contexto.carregarEventos).toHaveBeenLastCalledWith([1], '2000-01-01', '2000-02-05');
    expect(contexto.fixture.nativeElement.querySelector('[aria-label="Mês anterior"]')?.hasAttribute('disabled')).toBe(true);
    expect(contexto.fixture.nativeElement.querySelector('[aria-label^="domingo, 26 de dezembro"]')?.hasAttribute('disabled')).toBe(true);
  });
  it('corta a grade final no limite superior e desabilita o próximo mês', async () => {
    const contexto = await criar({ dia: '2100-12-31' });
    expect(contexto.carregarEventos).toHaveBeenLastCalledWith([1], '2100-11-28', '2100-12-31');
    const { fixture } = contexto;
    expect(fixture.nativeElement.querySelector('[aria-label="Próximo mês"]')?.hasAttribute('disabled')).toBe(true);
  });
  it('limita a semana que começa antes do início permitido', async () => {
    const { fixture } = await criar({ dia: '2000-01-05' }); fixture.componentInstance.trocarVista('semana'); fixture.componentInstance.andar(-1); fixture.detectChanges();
    expect(fixture.componentInstance.diaSelecionado()).toBe('2000-01-01'); expect(fixture.componentInstance.noInicio()).toBe(true);
  });
  it('não recarrega eventos quando apenas a resposta troca', async () => {
    const contexto = await criar(); const chamadas = contexto.carregarEventos.mock.calls.length; contexto.ocorrencias.set([ocorrencia()]); contexto.fixture.detectChanges(); await contexto.fixture.whenStable();
    expect(contexto.carregarEventos).toHaveBeenCalledTimes(chamadas);
  });
  it('não recarrega atividades quando apenas sua lista troca', async () => {
    const contexto = await criar(); const chamadas = contexto.carregarAtividades.mock.calls.length; contexto.atividades.set([atividade()]); contexto.fixture.detectChanges(); await contexto.fixture.whenStable();
    expect(contexto.carregarAtividades).toHaveBeenCalledTimes(chamadas);
  });
  it('não recarrega atividades ao andar entre meses', async () => {
    const contexto = await criar(); const chamadas = contexto.carregarAtividades.mock.calls.length; contexto.fixture.componentInstance.andar(1); contexto.fixture.detectChanges();
    expect(contexto.carregarAtividades).toHaveBeenCalledTimes(chamadas);
  });
  it('não mostra vazio enquanto a carga de atividades do novo seletor está pendente', async () => {
    let concluir!: () => void; const pendente = new Promise<void>((resolve) => { concluir = resolve; });
    const contexto = await criar(); contexto.carregarAtividades.mockImplementationOnce(() => pendente); contexto.ids.set([1, 2]); contexto.idsMetas.set('1,2'); contexto.janela.set(chaveDaJanela([1, 2], '2026-11-29', '2027-01-02')); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).not.toContain('Nada marcado neste dia.'); concluir(); await contexto.fixture.whenStable(); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).toContain('Nada marcado neste dia.');
  });
  it('mostra a Semana com sete células sem dias fora', async () => {
    const { fixture } = await criar(); fixture.componentInstance.trocarVista('semana'); fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.cel')).toHaveLength(7); expect(fixture.nativeElement.querySelectorAll('.cel.fora')).toHaveLength(0); expect(fixture.nativeElement.querySelector('.cal-topo h2')?.textContent).toContain('6 a 12 de dezembro de 2026');
  });
  it('anda uma semana por vez', async () => {
    const { fixture } = await criar(); fixture.componentInstance.trocarVista('semana'); fixture.componentInstance.andar(1); fixture.detectChanges();
    expect(fixture.componentInstance.diaSelecionado()).toBe('2026-12-17'); expect(fixture.nativeElement.querySelector('.cal-topo h2')?.textContent).toContain('13 a 19 de dezembro');
  });
  it('mostra a Agenda sem setas e com grupos relativos', async () => {
    const contexto = await criar(); contexto.ocorrencias.set([ocorrencia(), ocorrencia({ eventoId: 2, data: '2026-12-11', titulo: 'Amanhã' })]); contexto.fixture.componentInstance.trocarVista('agenda'); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.querySelector('[aria-label="Próximo mês"]')).toBeNull(); expect(contexto.fixture.nativeElement.textContent).toContain('Próximos 14 dias'); expect([...contexto.fixture.nativeElement.querySelectorAll('.ag h3')].map((h: HTMLElement) => h.textContent.trim())).toEqual(['hoje', 'amanhã']);
  });
  it('mostra o vazio da Agenda somente quando a janela dela está pronta', async () => {
    const contexto = await criar(); contexto.fixture.componentInstance.trocarVista('agenda'); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).not.toContain('Nada nos próximos 14 dias.'); contexto.janela.set(chaveDaJanela([1], '2026-12-10', '2026-12-23')); contexto.janelaDasContas.set('2026-12|2026-12'); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).toContain('Nada nos próximos 14 dias.');
  });
  it('pede a janela certa em cada visão', async () => {
    const contexto = await criar(); contexto.fixture.componentInstance.trocarVista('semana'); contexto.fixture.detectChanges(); expect(contexto.carregarEventos).toHaveBeenLastCalledWith([1], '2026-12-06', '2026-12-12'); contexto.fixture.componentInstance.trocarVista('agenda'); contexto.fixture.detectChanges();
    expect(contexto.carregarEventos).toHaveBeenLastCalledWith([1], '2026-12-10', '2026-12-23');
  });
  it('não pede eventos de novo ao selecionar outro dia da semana', async () => {
    const contexto = await criar(); contexto.fixture.componentInstance.trocarVista('semana'); contexto.fixture.detectChanges(); const chamadas = contexto.carregarEventos.mock.calls.length; contexto.fixture.componentInstance.selecionar('2026-12-11'); contexto.fixture.detectChanges();
    expect(contexto.carregarEventos).toHaveBeenCalledTimes(chamadas);
  });
  it('recarrega as três fontes quando os espaços selecionados mudam', async () => {
    const contexto = await criar(); const eventosAntes = contexto.carregarEventos.mock.calls.length; const atividadesAntes = contexto.carregarAtividades.mock.calls.length; const metasAntes = contexto.carregarMetas.mock.calls.length; contexto.ids.set([1, 2]); contexto.idsMetas.set('1,2'); contexto.fixture.detectChanges();
    expect(contexto.carregarEventos.mock.calls.length).toBe(eventosAntes + 1); expect(contexto.carregarAtividades.mock.calls.length).toBe(atividadesAntes + 1); expect(contexto.carregarMetas.mock.calls.length).toBe(metasAntes + 1);
  });
  it('carrega metas com os ids selecionados', async () => { const { carregarMetas } = await criar(); expect(carregarMetas).toHaveBeenCalledWith([1]); });
  it('espera as metas para decidir o vazio do dia', async () => { const contexto = await criar(); contexto.estadoMetas.set('carregando'); contexto.fixture.detectChanges(); expect(contexto.fixture.nativeElement.textContent).not.toContain('Nada marcado neste dia.'); contexto.estadoMetas.set('pronto'); contexto.fixture.detectChanges(); expect(contexto.fixture.nativeElement.textContent).toContain('Nada marcado neste dia.'); });
  it('inclui prazo aberto e não inclui prazo feito', async () => {
    const contexto = await criar(); contexto.atividades.set([atividade({ titulo: 'Aberta' }), atividade({ id: 11, titulo: 'Feita', coluna: 'FEITO' })]); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.querySelector('.bloco')?.textContent).toContain('Aberta'); expect(contexto.fixture.nativeElement.querySelector('.bloco')?.textContent).not.toContain('Feita');
  });
  it('mostra falha dos eventos e tenta novamente', async () => {
    const contexto = await criar(); contexto.estadoEventos.set('erro'); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).toContain('Não foi possível carregar os eventos.'); (contexto.fixture.nativeElement.querySelector('.btn.sec:not(.min)') as HTMLButtonElement).click(); expect(contexto.recarregarEventos).toHaveBeenCalledOnce();
  });
  it('aceita o dia válido da URL e limpa seus parâmetros', async () => {
    const contexto = await criar({ dia: '2030-02-01' });
    expect(contexto.fixture.nativeElement.querySelector('.cal-topo h2')?.textContent).toContain('fevereiro de 2030'); expect(contexto.navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { dia: null, evento: null } }));
  });
  it('ignora uma data inválida da URL', async () => {
    const contexto = await criar({ dia: '2030-02-30' });
    expect(contexto.fixture.componentInstance.diaSelecionado()).toBe('2026-12-10');
    expect(contexto.navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { dia: null, evento: null } }));
  });
  it('abre o evento indicado pela URL e limpa o parâmetro', async () => {
    const contexto = await criar({ evento: '7' });
    expect(contexto.abrirEvento).toHaveBeenCalledWith(7);
    expect(contexto.navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { dia: null, evento: null }, queryParamsHandling: 'merge', replaceUrl: true }));
  });
  it('abre o painel correto conforme o tipo do item', async () => {
    const contexto = await criar(); contexto.fixture.componentInstance.abrirItem({ chave: 'evento:1:2026-12-10', tipo: 'evento', id: 1, espacoId: 1, titulo: 'Evento', data: '2026-12-10', hora: null, fim: null, local: null, repeticao: null }); contexto.fixture.componentInstance.abrirItem({ chave: 'prazo:2', tipo: 'prazo', id: 2, espacoId: 1, titulo: 'Prazo', data: '2026-12-10', hora: null, fim: null, local: null, repeticao: null });
    contexto.fixture.componentInstance.abrirItem({ chave: 'meta:3', tipo: 'meta', id: 3, espacoId: 1, titulo: 'Meta', data: '2026-12-10', hora: null, fim: null, local: null, repeticao: null });
    expect(contexto.abrirEvento).toHaveBeenCalledWith(1); expect(contexto.abrirAtividade).toHaveBeenCalledWith(2); expect(contexto.abrirMeta).toHaveBeenCalledWith(3);
  });
  it('cria evento no dia selecionado', async () => {
    const { fixture } = await criar(); (fixture.nativeElement.querySelector('.bloco .btn') as HTMLButtonElement).click(); expect(fixture.componentInstance.paineisDeEvento.abrirNovo).toHaveBeenCalledWith('2026-12-10');
  });
  it('só mostra o vazio diário depois da janela correspondente', async () => {
    const contexto = await criar(); contexto.fixture.componentInstance.andar(1); contexto.fixture.detectChanges(); expect(contexto.fixture.nativeElement.textContent).not.toContain('Nada marcado neste dia.'); contexto.janela.set(chaveDaJanela([1], '2026-12-27', '2027-02-06')); contexto.janelaDasContas.set('2026-12|2027-02'); contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).toContain('Nada marcado neste dia.');
  });
  it('não recarrega metas quando somente a coleção muda', async () => { const contexto = await criar(); contexto.carregarMetas.mockImplementation(() => { contexto.metas(); return Promise.resolve(); }); contexto.ids.set([1, 2]); contexto.fixture.detectChanges(); await contexto.fixture.whenStable(); const chamadas = contexto.carregarMetas.mock.calls.length; contexto.metas.set([]); contexto.fixture.detectChanges(); await contexto.fixture.whenStable(); expect(contexto.carregarMetas).toHaveBeenCalledTimes(chamadas); });
  it('carrega as contas da janela com Pessoal e não carrega só com Trabalho', async () => {
    const contexto = await criar();
    expect(contexto.carregarContas).toHaveBeenCalledWith('2026-11', '2027-01');
    contexto.pessoalNaSelecao.set(false); contexto.fixture.detectChanges();
    const chamadas = contexto.carregarContas.mock.calls.length;
    contexto.fixture.componentInstance.andar(1); contexto.fixture.detectChanges();
    expect(contexto.carregarContas).toHaveBeenCalledTimes(chamadas);
  });
  it('mostra o valor pago da conta na agenda', async () => {
    const contexto = await criar();
    contexto.contasDaJanela.set([
      {
        id: 7,
        espacoId: 1,
        descricao: 'Aluguel',
        valor: 2100,
        valorVaria: false,
        categoriaId: 1,
        diaVencimento: 10,
        primeiroMes: '2026-01',
        ultimoMes: null,
        pagamentos: [{ mes: '2026-12', lancamentoId: 1, valor: 1990, data: '2026-12-10' }],
        criadoEm: '',
        atualizadoEm: '',
      },
    ]);
    contexto.fixture.componentInstance.trocarVista('agenda');
    contexto.fixture.detectChanges();
    expect(contexto.fixture.nativeElement.textContent).toContain('R$ 1.990,00, paga');
  });
  it('não fica pronto com a janela de contas de outro período', async () => {
    const contexto = await criar();
    contexto.janelaDasContas.set('2026-05|2026-06');
    contexto.fixture.detectChanges();
    expect(contexto.fixture.componentInstance.pronto()).toBe(false);
  });
  it('abre a conta do calendário e descreve as contas na ajuda', async () => {
    const contexto = await criar();
    contexto.fixture.componentInstance.abrirItem({ chave: 'conta:7:2026-12', tipo: 'conta', id: 7, espacoId: 1, titulo: 'Aluguel', data: '2026-12-10', hora: null, fim: null, local: null, repeticao: null, valor: 2100, paga: false });
    expect(contexto.abrirConta).toHaveBeenCalledWith(7);
    expect(contexto.fixture.nativeElement.textContent).toContain('metas e contas');
  });
});
