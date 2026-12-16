import { Directive, input, output, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Atividade } from '../../../core/atividades/atividade';
import type { ResumoDoItem } from '../../../core/desempenho/desempenho';
import { DesempenhoService } from '../../../core/desempenho/desempenho.service';
import { EspacosService } from '../../../core/espacos/espacos.service';
import type { RegistroDeTempo } from '../../../core/tempo/tempo';
import { Relogio } from '../../../core/tempo/relogio';
import { PaineisDeAtividade } from '../../atividades/paineis-de-atividade';
import { PaineisDeMeta } from '../../metas/paineis-de-meta';
import { PaineisDeTempo } from '../../tempo/paineis-de-tempo';
import { GraficoDeColunas } from '../grafico-de-colunas/grafico-de-colunas';
import { MapaDeAtividade } from '../mapa-de-atividade/mapa-de-atividade';
import { PainelDoItem } from './painel-do-item';

@Directive({ selector: 'section[appGraficoDeColunas]', standalone: true })
class GraficoDeTeste {
  readonly id = input('');
  readonly titulo = input('');
  readonly rotuloDaTabela = input('');
  readonly colunas = input<readonly unknown[]>([]);
  readonly series = input<readonly unknown[]>([]);
  readonly inteiro = input(false);
  readonly selecionavel = input(false);
  readonly indices = input<readonly number[]>([]);
  readonly selecionada = input<number | null>(null);
  readonly formatar = input<(valor: number) => string>(() => '');
  readonly rotular = input<((indice: number) => boolean) | undefined>(undefined);
  readonly emTabela = input(false);
  readonly escolher = output<number | null>();
  readonly alternarTabela = output<void>();
}

@Directive({ selector: 'section[appMapaDeAtividade]', standalone: true })
class MapaDeTeste {
  readonly dias = input<readonly unknown[]>([]);
  readonly inicioDoPeriodo = input('');
  readonly hoje = input('');
  readonly pessoal = input(false);
  readonly janela = input<unknown>(null);
}

const pessoal = { id: 1, tipo: 'PESSOAL' as const, nome: 'Pessoal', cor: '#7c5cff', arquivado: false };
const projeto = { id: 2, tipo: 'TRABALHO' as const, nome: 'Projeto', cor: '#0f9b8e', arquivado: false };
const suporte = { id: 3, tipo: 'TRABALHO' as const, nome: 'Suporte', cor: '#2f80ed', arquivado: false };

function resumo(horas = 8, concluidas = 3): ResumoDoItem {
  const agregado = { horas, concluidas, noPrazo: Math.max(0, concluidas - 1), diasParaConcluir: 2.5, diasComHoras: 4, entregas: [] };
  return {
    periodo: agregado,
    anterior: { ...agregado, horas: 4, concluidas: 2, noPrazo: 1 },
    semanas: [8, 9, 10, 11].map((indice) => ({ ...agregado, indice })),
    porDia: [1, 2, 3, 4, 5, 6, 0].map((dia) => ({ dia, minutos: 60, ocorrencias: 1 })),
    sequencia: 3,
    fimDeSemana: 1,
  };
}

function aberta(id: number, titulo: string, parcial: Partial<Atividade> = {}): Atividade {
  return {
    id, espacoId: 2, titulo, descricao: null, prazo: null, prazoHora: null, prioridade: 'MEDIA', coluna: 'A_FAZER',
    etiquetas: [], itens: [], iniciadaEm: null, concluidaEm: null, criadoEm: '2026-12-01T12:00:00Z', atualizadoEm: '2026-12-01T12:00:00Z', ...parcial,
  };
}

function registro(id: number, titulo: string | null): RegistroDeTempo {
  return { id, espacoId: 2, atividadeId: titulo ? id : null, atividadeTitulo: titulo, origem: 'MANUAL', dia: `2026-12-${String(20 - id).padStart(2, '0')}`, minutos: 30, inicio: null, fim: null, criadoEm: '2026-12-10T12:00:00Z' };
}

describe('PainelDoItem', () => {
  let fixture: ComponentFixture<PainelDoItem>;
  const dados = signal<{ abertas: readonly Atividade[] } | null>({ abertas: [] });
  const registros = signal<readonly RegistroDeTempo[]>([]);
  const metas = signal<readonly { readonly meta: { readonly id: number; readonly titulo: string; readonly prazo?: string | null }; readonly progresso: number; readonly esperado: number | null; readonly ok: boolean }[]>([]);
  const abrirRegistro = vi.fn();
  const abrirEdicao = vi.fn();
  const abrirAtividade = vi.fn();
  const abrirMeta = vi.fn();

  function criar(opcoes: { pessoal?: boolean; semana?: number | null; trabalhoSemDados?: boolean; pessoalSemDados?: boolean; trabalhos?: readonly typeof projeto[] } = {}): PainelDoItem {
    const trabalhos = signal<readonly typeof projeto[]>(opcoes.trabalhos ?? [projeto, suporte]);
    const resumoPorEspaco = (id: number) => (opcoes.trabalhoSemDados && id === 2) || (opcoes.pessoalSemDados && id === 1) ? { ...resumo(0, 0), anterior: { ...resumo(0, 0).periodo } } : id === 3 ? resumo(4, 1) : resumo();
    TestBed.configureTestingModule({
      imports: [PainelDoItem],
      providers: [
        provideRouter([]),
        { provide: DesempenhoService, useValue: { dados, hoje: () => '2026-12-16', resumo: resumoPorEspaco, dias: () => [], tempoPorAtividade: () => [{ chave: 'a:1', nome: 'Planejar', horas: 2 }], registrosRecentes: () => registros(), metasNoRitmo: () => metas() } },
        { provide: EspacosService, useValue: { trabalhosAtivos: trabalhos } },
        { provide: PaineisDeTempo, useValue: { abrirRegistro, abrirEdicao } },
        { provide: PaineisDeAtividade, useValue: { abrir: abrirAtividade } },
        { provide: PaineisDeMeta, useValue: { abrir: abrirMeta } },
        { provide: Relogio, useValue: { agora: () => new Date('2026-12-16T12:00:00Z') } },
      ],
    }).overrideComponent(PainelDoItem, { remove: { imports: [GraficoDeColunas, MapaDeAtividade] }, add: { imports: [GraficoDeTeste, MapaDeTeste] } });
    fixture = TestBed.createComponent(PainelDoItem);
    fixture.componentRef.setInput('espaco', opcoes.pessoal ? pessoal : projeto);
    fixture.componentRef.setInput('pessoal', opcoes.pessoal ?? false);
    fixture.componentRef.setInput('periodo', 4);
    fixture.componentRef.setInput('semana', opcoes.semana ?? null);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  afterEach(() => {
    TestBed.resetTestingModule();
    dados.set({ abertas: [] }); registros.set([]); metas.set([]);
    abrirRegistro.mockReset(); abrirEdicao.mockReset(); abrirAtividade.mockReset(); abrirMeta.mockReset();
  });

  it('mostra os seis KPIs do Pessoal com textos e deltas', () => {
    criar({ pessoal: true });
    const cartoes = [...fixture.nativeElement.querySelectorAll('.kpis .num')].map((item: Element) => item.textContent?.replace(/\s+/g, ' ').trim());

    expect(cartoes).toHaveLength(6);
    expect(cartoes[0]).toContain('Atividades concluídas');
    expect(cartoes[0]).toContain('vs 4 semanas antes');
    expect(cartoes[3]).toContain('Tempo registrado');
  });

  it('mostra os seis KPIs do trabalho com textos e deltas', () => {
    criar();
    const cartoes = [...fixture.nativeElement.querySelectorAll('.kpis .num')].map((item: Element) => item.textContent?.replace(/\s+/g, ' ').trim());

    expect(cartoes).toHaveLength(6);
    expect(cartoes[0]).toContain('Horas');
    expect(cartoes[1]).toContain('Média por dia trabalhado');
    expect(cartoes[5]).toContain('Em aberto');
  });

  it('mostra Em aberto com e sem atrasadas', () => {
    criar();
    dados.set({ abertas: [aberta(1, 'Atrasada', { prazo: '2026-12-15', coluna: 'FAZENDO' }), aberta(2, 'Em andamento', { coluna: 'FAZENDO' })] });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.kpis .num:last-child')?.textContent).toContain('! 1 atrasada, 2 em andamento');

    dados.set({ abertas: [aberta(2, 'Em andamento', { coluna: 'FAZENDO' })] });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.kpis .num:last-child')?.textContent).toContain('1 em andamento');
  });

  it('so mostra o vazio para trabalho sem dados', () => {
    criar({ trabalhoSemDados: true });
    expect(fixture.nativeElement.textContent).toContain('Ainda não há nada para medir');

    TestBed.resetTestingModule();
    criar({ pessoal: true, pessoalSemDados: true });
    expect(fixture.nativeElement.textContent).not.toContain('Ainda não há nada para medir');
  });

  it('abre Registrar tempo e oferece Ver o quadro no vazio', () => {
    const componente = criar({ trabalhoSemDados: true });
    const botao = [...fixture.nativeElement.querySelectorAll('button')].find((item: HTMLButtonElement) => item.textContent?.includes('Registrar tempo')) as HTMLButtonElement;
    botao.click();

    expect(abrirRegistro).toHaveBeenCalledWith({ espacoId: 2 });
    expect((fixture.nativeElement.querySelector('a.btn.sec') as HTMLAnchorElement).getAttribute('href')).toBe('/atividades');
    expect(componente.vazio()).toBe(true);
  });

  it('mantem a ordem dos blocos do Pessoal e do trabalho', () => {
    criar({ pessoal: true });
    const pessoalBlocos = [...fixture.nativeElement.querySelectorAll('.bento > section')].map((item: HTMLElement) => item.id || item.querySelector('h2')?.textContent?.trim() || item.getAttribute('appMapaDeAtividade') || 'gráfico');
    expect(pessoalBlocos).toEqual(['gráfico', 'gráfico', 'gráfico', 'Por área concluídas no período', 'Onde foi o tempo 8 h no período', 'Destaques', 'Metas no ritmo ver metas', 'Registros recentes no período']);

    TestBed.resetTestingModule();
    criar();
    const trabalhoBlocos = [...fixture.nativeElement.querySelectorAll('.bento > section')].map((item: HTMLElement) => item.id || item.querySelector('h2')?.textContent?.trim() || item.getAttribute('appMapaDeAtividade'));
    const titulos = fixture.debugElement.queryAllNodes((node) => Boolean(node.injector.get(GraficoDeTeste, null))).map((node) => node.injector.get(GraficoDeTeste).titulo());
    expect(titulos).toContain('Entregas por semana');
    expect(trabalhoBlocos.indexOf('Onde foi o tempo')).toBeLessThan(trabalhoBlocos.indexOf('Em aberto agora quadro'));
  });

  it('so mostra Entre os trabalhos com pelo menos dois trabalhos', () => {
    criar();
    expect(fixture.nativeElement.textContent).toContain('Entre os trabalhos');

    TestBed.resetTestingModule();
    criar({ trabalhos: [projeto] });
    expect(fixture.nativeElement.textContent).not.toContain('Entre os trabalhos');
  });

  it('troca o titulo do grafico de dias com a semana', () => {
    criar();
    const titulosSemSelecao = fixture.debugElement.queryAllNodes((node) => Boolean(node.injector.get(GraficoDeTeste, null))).map((node) => node.injector.get(GraficoDeTeste).titulo());
    expect(titulosSemSelecao).toContain('Média por dia da semana');

    fixture.componentRef.setInput('semana', 11); fixture.detectChanges();
    const titulosComSelecao = fixture.debugElement.queryAllNodes((node) => Boolean(node.injector.get(GraficoDeTeste, null))).map((node) => node.injector.get(GraficoDeTeste).titulo());
    expect(titulosComSelecao.some((titulo) => titulo.startsWith('Dias de '))).toBe(true);
  });

  it('Voltar para a media do periodo emite null', () => {
    const componente = criar({ semana: 11 });
    const emitir = vi.fn(); componente.escolherSemana.subscribe(emitir);
    const botao = [...fixture.nativeElement.querySelectorAll('button')].find((item: HTMLButtonElement) => item.textContent?.includes('Voltar para')) as HTMLButtonElement;
    botao.click();

    expect(emitir).toHaveBeenCalledWith(null);
  });

  it('mostra sel-info com e sem semana', () => {
    criar();
    expect(fixture.nativeElement.querySelector('.sel-info')?.classList).toContain('apagado');

    fixture.componentRef.setInput('semana', 11); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.sel-info')?.textContent).toContain('Limpar a sele');
  });

  it('ordena Em aberto, limita a seis e abre a atividade', () => {
    criar();
    dados.set({ abertas: [
      aberta(1, 'Z fazer'), aberta(2, 'Fazendo', { coluna: 'FAZENDO' }), aberta(3, 'Atrasada', { prazo: '2026-12-15' }),
      aberta(4, 'Outra'), aberta(5, 'Mais uma'), aberta(6, 'Sexta'), aberta(7, 'Setima'),
    ] });
    fixture.detectChanges();
    const linhas = [...fixture.nativeElement.querySelectorAll('.linha b')].map((item: Element) => item.textContent?.trim());
    expect(linhas).toEqual(['Atrasada', 'Fazendo', 'Mais uma', 'Outra', 'Setima', 'Sexta']);
    (fixture.nativeElement.querySelector('.linha button') as HTMLButtonElement).click();
    expect(abrirAtividade).toHaveBeenCalledWith(3);
  });

  it('mostra em Em aberto os dias de atraso e os itens feitos do checklist', () => {
    criar();
    dados.set({ abertas: [
      aberta(1, 'Um dia', { prazo: '2026-12-15' }),
      aberta(2, 'Tres dias', { prazo: '2026-12-13' }),
      aberta(3, 'Com itens', { itens: [{ id: 1, texto: 'a', feito: true }, { id: 2, texto: 'b', feito: false }, { id: 3, texto: 'c', feito: true }] }),
    ] });
    fixture.detectChanges();
    const metasDasLinhas = [...fixture.nativeElement.querySelectorAll('.linha .meta')].map((item: Element) => item.textContent?.replace(/\s+/g, ' ').trim());
    expect(metasDasLinhas.some((texto) => texto?.includes('Atrasada 1 dia') && !texto.includes('dias'))).toBe(true);
    expect(metasDasLinhas.some((texto) => texto?.includes('Atrasada 3 dias'))).toBe(true);
    expect(metasDasLinhas.some((texto) => texto?.includes('2/3 itens'))).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('.linha .meta .atraso').length).toBe(2);
  });

  it('mostra o estado e o marcador das metas no ritmo', () => {
    metas.set([{ meta: { id: 9, titulo: 'Ler' }, progresso: .4, esperado: .6, ok: false }]);
    criar({ pessoal: true });
    const ritmo = fixture.nativeElement.querySelector('.ritmo .r') as HTMLElement;

    expect(ritmo.querySelector('.st.ruim')?.textContent).toContain('Abaixo do ritmo');
    expect(ritmo.querySelector('u')?.getAttribute('style')).toContain('60%');
    (ritmo.querySelector('button') as HTMLButtonElement).click();
    expect(abrirMeta).toHaveBeenCalledWith(9);
  });

  it('mostra prazo neutro e o rótulo acessível completo da meta', () => {
    metas.set([{ meta: { id: 9, titulo: 'Ler', prazo: '2026-12-30' }, progresso: .67, esperado: null, ok: false }]);
    criar({ pessoal: true });
    const ritmo = fixture.nativeElement.querySelector('.ritmo .r') as HTMLElement;

    expect(ritmo.querySelector('.st.neutro')?.textContent).toContain('Até 30/12');
    expect(ritmo.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('67% feito');
  });

  it('mostra somente dez Registros recentes, na ordem, Sem atividade e abre editar', () => {
    registros.set([registro(1, 'Registro 1'), registro(2, null), ...Array.from({ length: 9 }, (_, indice) => registro(indice + 3, `Registro ${indice + 3}`))]);
    criar();
    const tabela = fixture.nativeElement.querySelectorAll('.bento > section table')[1] as HTMLTableElement;
    const linhas = [...tabela.querySelectorAll('tbody tr')];
    expect(linhas).toHaveLength(10);
    expect(linhas[0]?.textContent).toContain('Registro 1');
    expect(linhas[1]?.textContent).toContain('Sem atividade');
    (linhas[0]?.querySelector('button') as HTMLButtonElement).click();
    expect(abrirEdicao).toHaveBeenCalledWith(registro(1, 'Registro 1'));
  });

  it('mostra vazio dos Registros recentes sem esconder os demais blocos', () => {
    criar();
    expect(fixture.nativeElement.textContent).toContain('Nenhum tempo registrado no per');
    expect(fixture.nativeElement.textContent).toContain('Onde foi o tempo');
  });

  it('emite o trabalho escolhido na comparacao', () => {
    const componente = criar();
    const emitir = vi.fn(); componente.abrirItem.subscribe(emitir);
    const botao = [...fixture.nativeElement.querySelectorAll('.mini-c button')].find((item: HTMLButtonElement) => item.textContent?.includes('Suporte')) as HTMLButtonElement;
    botao.click();

    expect(emitir).toHaveBeenCalledWith(3);
  });

  it('alterna a tabela do grafico sem perder os demais graficos', () => {
    const componente = criar();
    componente.alternarTabela('sem');

    expect(componente.emTabela('sem')).toBe(true);
    expect(componente.emTabela('dow')).toBe(false);
  });
});
