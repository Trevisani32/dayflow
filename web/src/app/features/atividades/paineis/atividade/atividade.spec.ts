import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatDialogRef } from '@angular/material/dialog';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Atividade } from '../../../../core/atividades/atividade';
import { AtividadesService } from '../../../../core/atividades/atividades.service';
import { CronometroService } from '../../../../core/tempo/cronometro.service';
import { TempoService } from '../../../../core/tempo/tempo.service';
import type { Cronometro, RegistroDeTempo } from '../../../../core/tempo/tempo';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Confete } from '../../../../shared/confete/confete';
import { Checklist } from '../../../../shared/checklist/checklist';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { AtividadePainel } from './atividade';
import { PaineisDeTempo } from '../../../tempo/paineis-de-tempo';

function atividade(parcial: Partial<Atividade> = {}): Atividade {
  return {
    id: 7,
    espacoId: 1,
    titulo: 'Preparar reuniao',
    descricao: 'Levar pauta',
    prazo: '2026-12-10',
    prazoHora: '14:30',
    prioridade: 'ALTA',
    coluna: 'FAZENDO',
    etiquetas: ['cliente', 'urgente'],
    itens: [{ id: 1, texto: 'Pauta', feito: false }],
    iniciadaEm: '2026-12-10T12:00:00Z',
    concluidaEm: null,
    criadoEm: '2026-12-09T12:00:00Z',
    atualizadoEm: '2026-12-10T12:00:00Z',
    ...parcial,
  };
}

describe('AtividadePainel', () => {
  const pessoal = {
    id: 1,
    tipo: 'PESSOAL' as const,
    nome: 'Pessoal',
    cor: '#7c5cff',
    arquivado: false,
  };
  const trabalho = {
    id: 2,
    tipo: 'TRABALHO' as const,
    nome: 'Trabalho',
    cor: '#0f9b8e',
    arquivado: false,
  };
  const fechar = vi.fn();
  const aviso = { mostrar: vi.fn() };
  const confete = { soltar: vi.fn() };
  const servico = {
    escritas: signal(0),
    porId: vi.fn(),
    obter: vi.fn(),
    mover: vi.fn(),
    trocarEspaco: vi.fn(),
    adicionarItem: vi.fn(),
    marcarItem: vi.fn(),
    removerItem: vi.fn(),
    editar: vi.fn(),
    excluir: vi.fn(),
  };
  const tempo = { versao: signal(0), daAtividade: vi.fn().mockResolvedValue({ minutos: 0, registros: [] }) };
  const cronometro = { cronometro: signal<Cronometro | null>(null), ocupado: signal(false), iniciar: vi.fn(), parar: vi.fn() };
  const paineisDeTempo = { abrirRegistro: vi.fn(), abrirEdicao: vi.fn() };
  let fixture: ComponentFixture<AtividadePainel>;

  function criar(atual: Atividade | null = atividade()): ComponentFixture<AtividadePainel> {
    servico.porId.mockImplementation((id: number) => (atual?.id === id ? atual : null));
    TestBed.configureTestingModule({
      imports: [AtividadePainel],
      providers: [
        { provide: DADOS_DO_PAINEL, useValue: { id: 7 } },
        { provide: MatDialogRef, useValue: { close: fechar } },
        { provide: AtividadesService, useValue: servico },
        { provide: TempoService, useValue: tempo },
        { provide: CronometroService, useValue: cronometro },
        { provide: PaineisDeTempo, useValue: paineisDeTempo },
        {
          provide: EspacosService,
          useValue: {
            espacos: signal([
              pessoal,
              trabalho,
              { id: 3, tipo: 'TRABALHO' as const, nome: 'Antigo', cor: '#999', arquivado: true },
            ]),
            ativos: signal([pessoal, trabalho]),
          },
        },
        { provide: AvisoRapido, useValue: aviso },
        { provide: Confete, useValue: confete },
      ],
    });
    const resultado = TestBed.createComponent(AtividadePainel);
    resultado.detectChanges();
    return resultado;
  }

  beforeEach(() => {
    TestBed.resetTestingModule();
    cronometro.cronometro.set(null);
    cronometro.ocupado.set(false);
    cronometro.iniciar.mockReset();
    cronometro.parar.mockReset();
    paineisDeTempo.abrirRegistro.mockReset();
    paineisDeTempo.abrirEdicao.mockReset();
    tempo.daAtividade.mockReset();
    tempo.daAtividade.mockResolvedValue({ minutos: 0, registros: [] });
    fechar.mockReset();
    aviso.mostrar.mockReset();
    confete.soltar.mockReset();
    Object.values(servico).forEach((valor) => { if (typeof valor === 'function' && 'mockReset' in valor) valor.mockReset(); });
    servico.obter.mockResolvedValue(atividade());
    servico.mover.mockResolvedValue(
      atividade({ coluna: 'FEITO', concluidaEm: '2026-12-10T15:00:00Z' }),
    );
    servico.trocarEspaco.mockResolvedValue(atividade({ espacoId: 2 }));
    servico.adicionarItem.mockResolvedValue(atividade());
    servico.marcarItem.mockResolvedValue(atividade());
    servico.removerItem.mockResolvedValue(atividade());
    servico.editar.mockResolvedValue(atividade());
    servico.excluir.mockResolvedValue(undefined);
  });

  it('mostra título, chip no cabeçalho, prazo com hora, Alta, descrição e etiquetas', () => {
    fixture = criar();

    expect(fixture.nativeElement.querySelector('#titulo-painel')?.textContent).toContain(
      'Preparar reuniao',
    );
    expect(fixture.nativeElement.querySelector('header .chip')?.textContent).toContain('Pessoal');
    expect(fixture.nativeElement.querySelector('.dados dd')?.textContent).toContain(
      'Quinta-feira, 10 de dezembro às 14:30',
    );
    expect(fixture.nativeElement.querySelectorAll('.dados dd')[1]?.textContent).toContain('Alta');
    expect(fixture.nativeElement.textContent).toContain('Levar pauta');
    expect(fixture.nativeElement.querySelectorAll('.tag')).toHaveLength(2);
  });

  it('mostra Sem prazo quando a atividade nao tem data', () => {
    fixture = criar(atividade({ prazo: null, prazoHora: null }));

    expect(fixture.nativeElement.querySelector('dd')?.textContent?.trim()).toBe('Sem prazo');
  });

  it('busca a atividade quando ela nao esta no quadro', async () => {
    fixture = criar(null);
    await Promise.resolve();

    expect(servico.obter).toHaveBeenCalledWith(7);
  });

  it('mantém cabeçalho e fechar enquanto a atividade ainda carrega', () => {
    fixture = criar(null);

    expect(fixture.nativeElement.querySelector('header h2')?.textContent?.trim()).toBe('Atividade');
    expect(fixture.nativeElement.querySelector('button[aria-label="Fechar"]')).not.toBeNull();
  });

  it('informa que uma atividade ausente nao existe mais', async () => {
    servico.obter.mockRejectedValue(new HttpErrorResponse({ status: 404 }));
    fixture = criar(null);
    await Promise.resolve();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Essa atividade não existe mais.');
  });

  it('marca a coluna atual e move para Feito pelo botão do DOM', async () => {
    fixture = criar();
    const grupo = fixture.nativeElement.querySelector('[aria-label="Mover para"]') as HTMLElement;
    const botoes = grupo.querySelectorAll('button');

    expect(botoes[1].getAttribute('aria-pressed')).toBe('true');
    (botoes[2] as HTMLButtonElement).click();
    await Promise.resolve();

    expect(servico.mover).toHaveBeenCalledWith(7, 'FEITO', null);
    expect(confete.soltar).toHaveBeenCalledWith(botoes[2]);
  });

  it('nao move ao escolher a coluna atual', async () => {
    fixture = criar();

    await fixture.componentInstance.mover('FAZENDO', null);

    expect(servico.mover).not.toHaveBeenCalled();
  });

  it('lista apenas espacos ativos e troca o espaco escolhido', async () => {
    fixture = criar();
    const botoes = Array.from(
      fixture.nativeElement.querySelectorAll(
        '[aria-label="Espaço"] button',
      ) as NodeListOf<HTMLButtonElement>,
    ).map((botao) => botao.textContent?.trim());

    expect(botoes).toEqual(['Pessoal', 'Trabalho']);
    await fixture.componentInstance.trocarEspaco(2);
    expect(servico.trocarEspaco).toHaveBeenCalledWith(7, 2);
  });

  it('repassa os outputs da checklist no template', async () => {
    fixture = criar();
    const checklist = fixture.debugElement.query(By.directive(Checklist))
      .componentInstance as Checklist;
    checklist.adicionar.emit('Confirmar sala');
    checklist.marcar.emit({ item: { id: 1, texto: 'Pauta', feito: false }, feito: true });
    checklist.remover.emit({ id: 1, texto: 'Pauta', feito: false });
    await Promise.resolve();

    expect(servico.adicionarItem).toHaveBeenCalledWith(7, 'Confirmar sala');
    expect(servico.marcarItem).toHaveBeenCalledWith(7, 1, true);
    expect(servico.removerItem).toHaveBeenCalledWith(7, 1);
  });

  it('preenche o formulario quando entra em editar', () => {
    fixture = criar();

    fixture.componentInstance.editar();

    expect(fixture.componentInstance.formulario.getRawValue()).toMatchObject({
      titulo: 'Preparar reuniao',
      descricao: 'Levar pauta',
      etiquetas: 'cliente, urgente',
    });
  });

  it('separa etiquetas por virgula ao salvar', async () => {
    fixture = criar();
    fixture.componentInstance.editar();
    fixture.componentInstance.formulario.patchValue({ etiquetas: 'um, dois,  tres ' });

    await fixture.componentInstance.salvar();

    expect(servico.editar).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ etiquetas: ['um', 'dois', 'tres'] }),
    );
  });

  it('mostra o erro do servidor no p.erro do campo', async () => {
    servico.editar.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { campos: { titulo: 'Titulo ja existe.' } } }),
    );
    fixture = criar();
    fixture.componentInstance.editar();

    await fixture.componentInstance.salvar();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#erro-titulo-atividade')?.textContent).toContain(
      'Titulo ja existe.',
    );
    expect(
      fixture.nativeElement.querySelector('#titulo-atividade')?.getAttribute('aria-invalid'),
    ).toBe('true');
  });

  it('pede confirmacao, exclui, fecha e avisa', async () => {
    fixture = criar();

    await fixture.componentInstance.excluir();
    expect(fixture.componentInstance.confirmando()).toBe(true);
    await fixture.componentInstance.excluir();

    expect(servico.excluir).toHaveBeenCalledWith(7);
    expect(fechar).toHaveBeenCalledOnce();
    expect(aviso.mostrar).toHaveBeenCalledWith('Atividade excluída.');
  });

  it('cancela a exclusao pendente', async () => {
    fixture = criar();
    await fixture.componentInstance.excluir();
    fixture.componentInstance.cancelarExclusao();

    expect(fixture.componentInstance.confirmando()).toBe(false);
  });

  it('mostra o alerta para um erro 422 ao trocar espaco', async () => {
    servico.trocarEspaco.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { detail: 'Espaco arquivado.' } }),
    );
    fixture = criar();

    await fixture.componentInstance.trocarEspaco(2);

    expect(fixture.componentInstance.erro()).toBe('Espaco arquivado.');
  });

  it('mostra o total de Tempo vindo da API mesmo quando a lista tem somente vinte linhas', async () => {
    const registros: readonly RegistroDeTempo[] = Array.from({ length: 20 }, (_, indice) => ({
      id: indice + 1, espacoId: 1, atividadeId: 7, atividadeTitulo: 'Preparar reuniao', origem: 'MANUAL' as const,
      dia: '2026-12-10', minutos: 1, inicio: null, fim: null, criadoEm: '2026-12-10T12:00:00Z',
    }));
    tempo.daAtividade.mockResolvedValue({ minutos: 125, registros });
    fixture = criar();
    await Promise.resolve(); fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('2 h 5 min registrados');
    expect(fixture.nativeElement.querySelectorAll('.tempo-r tbody tr')).toHaveLength(20);
  });

  it('troca Cronometrar por Parar o cronometro para a atividade ligada', () => {
    cronometro.cronometro.set({ espacoId: 1, atividadeId: 7, atividadeTitulo: 'Preparar reuniao', iniciadoEm: '2026-12-10T12:00:00Z' });
    fixture = criar();

    expect(fixture.nativeElement.textContent).toContain('Parar o cron');
    expect(fixture.nativeElement.textContent).not.toContain('Cronometrar');
    (fixture.nativeElement.querySelector('.tempo-l button') as HTMLButtonElement).click();
    expect(cronometro.parar).toHaveBeenCalledOnce();
  });

  it('mantém Cronometrar quando o cronômetro está ligado em outra atividade', () => {
    cronometro.cronometro.set({ espacoId: 1, atividadeId: 8, atividadeTitulo: 'Outra', iniciadoEm: '2026-12-10T12:00:00Z' });
    fixture = criar();

    expect(fixture.nativeElement.textContent).toContain('Cronometrar');
    expect(fixture.nativeElement.textContent).not.toContain('Parar o cronômetro');
  });

  it('abre Informar o tempo com a atividade atual', () => {
    fixture = criar();
    const botao = [...fixture.nativeElement.querySelectorAll('.tempo-l button')].find((item: HTMLButtonElement) => item.textContent?.includes('Informar')) as HTMLButtonElement;
    botao.click();

    expect(fechar).toHaveBeenCalledOnce();
    expect(paineisDeTempo.abrirRegistro).toHaveBeenCalledWith({ atividadeId: 7, atividadeTitulo: 'Preparar reuniao', espacoId: 1 });
  });

  it('lista os registros recebidos pela API, ate vinte', async () => {
    const registros: readonly RegistroDeTempo[] = Array.from({ length: 20 }, (_, indice) => ({
      id: indice + 1, espacoId: 1, atividadeId: 7, atividadeTitulo: 'Preparar reuniao', origem: 'MANUAL' as const,
      dia: `2026-12-${String(indice + 1).padStart(2, '0')}`, minutos: indice + 1, inicio: null, fim: null, criadoEm: '2026-12-10T12:00:00Z',
    }));
    tempo.daAtividade.mockResolvedValue({ minutos: 210, registros });
    fixture = criar();
    await Promise.resolve(); fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.tempo-r tbody tr')).toHaveLength(20);
    expect(fixture.nativeElement.querySelector('.tempo-r tbody tr td.v')?.textContent).toContain('1 min');
  });

  it('abre a edicao do registro recebido', async () => {
    const registro: RegistroDeTempo = { id: 13, espacoId: 1, atividadeId: 7, atividadeTitulo: 'Preparar reuniao', origem: 'MANUAL', dia: '2026-12-10', minutos: 45, inicio: null, fim: null, criadoEm: '2026-12-10T12:00:00Z' };
    tempo.daAtividade.mockResolvedValue({ minutos: 45, registros: [registro] });
    fixture = criar();
    await Promise.resolve(); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.tempo-r button') as HTMLButtonElement).click();

    expect(fechar).toHaveBeenCalledOnce();
    expect(paineisDeTempo.abrirEdicao).toHaveBeenCalledWith(registro);
  });

  it('expõe o rótulo acessível de edição com data e duração', async () => {
    const registro: RegistroDeTempo = { id: 13, espacoId: 1, atividadeId: 7, atividadeTitulo: 'Preparar reuniao', origem: 'MANUAL', dia: '2026-12-10', minutos: 45, inicio: null, fim: null, criadoEm: '2026-12-10T12:00:00Z' };
    tempo.daAtividade.mockResolvedValue({ minutos: 45, registros: [registro] });
    fixture = criar();
    await Promise.resolve(); fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.tempo-r button')?.getAttribute('aria-label')).toBe('Editar o registro de 10/12/2026, 45 min');
  });

  it('mantém a segunda resposta de Tempo quando a primeira chega por último', async () => {
    let resolverDaPrimeira!: (valor: { minutos: number; registros: readonly RegistroDeTempo[] }) => void;
    let resolverDaSegunda!: (valor: { minutos: number; registros: readonly RegistroDeTempo[] }) => void;
    tempo.daAtividade
      .mockImplementationOnce(() => new Promise((resolve) => { resolverDaPrimeira = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolverDaSegunda = resolve; }));
    fixture = criar();
    const componente = fixture.componentInstance as unknown as { carregarTempo: (id: number) => Promise<void> };

    const segunda = componente.carregarTempo(8);
    resolverDaSegunda({ minutos: 45, registros: [] });
    await segunda;
    resolverDaPrimeira({ minutos: 120, registros: [] });
    await Promise.resolve();

    expect(fixture.componentInstance.totalDeMinutos()).toBe(45);
  });

  it('recarrega o Tempo quando sua versao muda', async () => {
    fixture = criar();
    await Promise.resolve();
    const antes = tempo.daAtividade.mock.calls.length;
    tempo.versao.update((valor: number) => valor + 1);
    TestBed.tick();

    expect(tempo.daAtividade.mock.calls.length).toBeGreaterThan(antes);
  });

  it('mantem o painel da atividade quando E3 falha', async () => {
    tempo.daAtividade.mockRejectedValueOnce(new Error('indisponivel'));
    fixture = criar();
    await Promise.resolve(); fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#titulo-painel')?.textContent).toContain('Preparar reuniao');
    expect(fixture.nativeElement.textContent).toContain('Tempo');
    expect(fixture.nativeElement.querySelector('.tempo-r')).toBeNull();
  });

  it('mantem a tabela de Tempo dentro de tempo-r', async () => {
    const registro: RegistroDeTempo = { id: 14, espacoId: 1, atividadeId: 7, atividadeTitulo: 'Preparar reuniao', origem: 'MANUAL', dia: '2026-12-10', minutos: 30, inicio: null, fim: null, criadoEm: '2026-12-10T12:00:00Z' };
    tempo.daAtividade.mockResolvedValue({ minutos: 30, registros: [registro] });
    fixture = criar();
    await Promise.resolve(); fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.tempo-r > table')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.tempo-l table')).toBeNull();
  });
});
