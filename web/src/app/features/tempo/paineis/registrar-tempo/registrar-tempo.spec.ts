import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Atividade } from '../../../../core/atividades/atividade';
import { CronometroService } from '../../../../core/tempo/cronometro.service';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { Relogio } from '../../../../core/tempo/relogio';
import { TempoService } from '../../../../core/tempo/tempo.service';
import type { CronometroLongo, RegistroDeTempo } from '../../../../core/tempo/tempo';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { RegistrarTempoPainel } from './registrar-tempo';

const pessoal = { id: 1, tipo: 'PESSOAL' as const, nome: 'Pessoal', cor: '#7c5cff', arquivado: false };
const trabalho = { id: 2, tipo: 'TRABALHO' as const, nome: 'Projeto', cor: '#0f9b8e', arquivado: false };

function atividade(parcial: Partial<Atividade> = {}): Atividade {
  return {
    id: 10, espacoId: 2, titulo: 'Preparar proposta', descricao: null, prazo: null, prazoHora: null,
    prioridade: 'MEDIA', coluna: 'FAZENDO', etiquetas: [], itens: [], iniciadaEm: null,
    concluidaEm: null, criadoEm: '2026-12-10T12:00:00Z', atualizadoEm: '2026-12-10T12:00:00Z', ...parcial,
  };
}

function registro(parcial: Partial<RegistroDeTempo> = {}): RegistroDeTempo {
  return {
    id: 33, espacoId: 2, atividadeId: 10, atividadeTitulo: 'Preparar proposta', origem: 'MANUAL',
    dia: '2026-12-15', minutos: 95, inicio: null, fim: null, criadoEm: '2026-12-15T12:00:00Z', ...parcial,
  };
}

describe('RegistrarTempoPainel', () => {
  let fixture: ComponentFixture<RegistrarTempoPainel>;
  let http: HttpTestingController;
  const fechar = vi.fn();
  const aviso = { mostrar: vi.fn() };
  const iniciar = vi.fn<() => Promise<void>>();
  const pararCorrigido = vi.fn<() => Promise<void>>();
  const descartar = vi.fn<() => Promise<void>>();
  const carregar = vi.fn<() => Promise<void>>();

  function criar(dados: Record<string, unknown> = { modo: 'novo' }, atividades: readonly Atividade[] = [atividade()]): RegistrarTempoPainel {
    TestBed.configureTestingModule({
      imports: [RegistrarTempoPainel],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), TempoService,
        { provide: DADOS_DO_PAINEL, useValue: dados },
        { provide: MatDialogRef, useValue: { close: fechar } },
        { provide: Relogio, useValue: { agora: () => new Date('2026-12-16T02:30:00Z') } },
        { provide: SelecaoDeEspaco, useValue: { espacoPadraoParaNovo: () => 1, paramsDoFiltro: () => new URLSearchParams() } },
        { provide: EspacosService, useValue: { espacos: signal([pessoal, trabalho]), ativos: signal([pessoal, trabalho]) } },
        { provide: CronometroService, useValue: { iniciar, pararCorrigido, descartar, carregar } },
        { provide: AvisoRapido, useValue: aviso },
      ],
    });
    fixture = TestBed.createComponent(RegistrarTempoPainel);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne((requisicao) => requisicao.method === 'GET' && requisicao.url === '/api/atividades').flush(atividades);
    TestBed.tick();
    fixture.componentInstance.atividades.set(atividades);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  afterEach(() => {
    http?.verify();
    TestBed.resetTestingModule();
    fechar.mockReset(); aviso.mostrar.mockReset(); iniciar.mockReset(); pararCorrigido.mockReset(); descartar.mockReset(); carregar.mockReset();
  });

  it('mostra os campos e agrupa as atividades pelo espaço', () => {
    criar();

    expect(fixture.nativeElement.querySelectorAll('label')).toHaveLength(5);
    expect(fixture.nativeElement.querySelector('optgroup')?.label).toBe('Projeto');
    expect(fixture.nativeElement.querySelector('#tp-a')?.textContent).toContain('Preparar proposta');
  });

  it('agrupa os espaços de trabalho e não deixa um alerta vazio no formulário', () => {
    criar();

    const espaco = fixture.nativeElement.querySelector('#tp-e') as HTMLSelectElement;
    expect(espaco.options[0]?.text).toBe('Pessoal');
    expect(espaco.querySelector('optgroup')?.label).toBe('Trabalho');
    expect(espaco.querySelector('optgroup')?.textContent).toContain('Projeto');
    expect(fixture.nativeElement.querySelector('form app-alerta')).toBeNull();
  });

  it('deixa atividades feitas fora, mas preserva a atividade escolhida', () => {
    criar({ modo: 'editar', registro: registro({ atividadeId: 11 }) }, [atividade({ id: 10, coluna: 'FEITO' }), atividade({ id: 11, coluna: 'FEITO', titulo: 'Já feita' })]);

    expect(fixture.nativeElement.querySelector('#tp-a')?.textContent).toContain('Já feita');
    expect(fixture.nativeElement.querySelector('#tp-a')?.textContent).not.toContain('Preparar proposta');
  });

  it('usa o espaço padrão no registro novo', () => {
    const componente = criar();

    expect(componente.formulario.controls.espacoId.value).toBe(1);
  });

  it('troca o espaço quando a atividade é escolhida', () => {
    const componente = criar();
    componente.formulario.controls.atividadeId.setValue(10);

    expect(componente.formulario.controls.espacoId.value).toBe(2);
  });

  it.each([
    ['horas e minutos inválidos', { horas: '25', minutos: '0' }, 'Use horas de 0 a 24 e minutos de 0 a 59.'],
    ['duração vazia', { horas: '', minutos: '' }, 'Informe as horas ou os minutos.'],
    ['mais de 24 horas', { horas: '24', minutos: '1' }, 'No máximo 24 horas por registro.'],
  ])('valida %s', async (_nome, valores, mensagem) => {
    const componente = criar();
    componente.formulario.patchValue(valores);

    await componente.salvar(); fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(mensagem);
  });

  it('valida dia obrigatório, espaço obrigatório e dia futuro em São Paulo', async () => {
    const componente = criar();
    componente.formulario.patchValue({ horas: '1', minutos: '0', dia: '', espacoId: null, atividadeId: null });
    await componente.salvar(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Escolha o dia.');
    expect(fixture.nativeElement.textContent).toContain('Escolha um espaço.');

    componente.formulario.patchValue({ dia: '2026-12-16', espacoId: 1 });
    await componente.salvar(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('O dia não pode ser no futuro.');
  });

  it('marca os dois campos de duração como inválidos', async () => {
    const componente = criar();
    componente.formulario.patchValue({ horas: '', minutos: '' });
    await componente.salvar(); fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#tp-h')?.getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.querySelector('#tp-m')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('envia o corpo do E4', async () => {
    const componente = criar();
    componente.formulario.patchValue({ horas: '1', minutos: '30', dia: '2026-12-15', espacoId: 2, atividadeId: 10 });
    const salvar = componente.salvar();
    const pedido = http.expectOne('/api/tempo/registros');

    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual({ minutos: 90, dia: '2026-12-15', espacoId: 2, atividadeId: 10 });
    pedido.flush(registro()); await salvar;
  });

  it('impede o duplo clique de fazer dois POSTs', async () => {
    const componente = criar();
    componente.formulario.patchValue({ horas: '1', minutos: '0' });
    const primeiro = componente.salvar();
    const segundo = componente.salvar();
    const pedidos = http.match('/api/tempo/registros');

    expect(pedidos).toHaveLength(1);
    pedidos[0]!.flush(registro()); await Promise.all([primeiro, segundo]);
  });

  it('fecha antes de avisar depois de registrar', async () => {
    const componente = criar();
    const ordem: string[] = [];
    fechar.mockImplementation(() => ordem.push('fechar'));
    aviso.mostrar.mockImplementation(() => ordem.push('aviso'));
    componente.formulario.patchValue({ horas: '1', minutos: '0', espacoId: 2 });
    const salvar = componente.salvar(); http.expectOne('/api/tempo/registros').flush(registro()); await salvar;

    expect(ordem).toEqual(['fechar', 'aviso']);
  });

  it('mostra os campos do erro 400', async () => {
    const componente = criar();
    componente.formulario.patchValue({ horas: '1', minutos: '0' });
    const salvar = componente.salvar();
    http.expectOne('/api/tempo/registros').flush({ campos: { minutos: 'Duração inválida' } }, { status: 400, statusText: 'Bad Request' });
    await salvar; fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Duração inválida');
    expect(fixture.nativeElement.querySelector('#tp-h')?.getAttribute('aria-invalid')).toBe('true');
  });

  it.each([
    ['atividadeId', '#tp-a'], ['espacoId', '#tp-e'], ['dia', '#tp-d'],
  ])('leva o campo singular 422 %s para %s', async (campo, seletor) => {
    const componente = criar();
    componente.formulario.patchValue({ horas: '1', minutos: '0' });
    const salvar = componente.salvar();
    http.expectOne('/api/tempo/registros').flush({ campo, detail: 'Não aceito' }, { status: 422, statusText: 'Unprocessable Entity' });
    await salvar; fixture.detectChanges();

    expect(fixture.nativeElement.querySelector(seletor)?.getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('Não aceito');
  });

  it('leva 422 com campo desconhecido e erro sem campo para o alerta', async () => {
    const componente = criar();
    componente.formulario.patchValue({ horas: '1', minutos: '0' });
    const primeiro = componente.salvar();
    http.expectOne('/api/tempo/registros').flush({ campo: 'origem', detail: 'Erro geral' }, { status: 422, statusText: 'Unprocessable Entity' });
    await primeiro; fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Erro geral');

    const segundo = componente.salvar();
    http.expectOne('/api/tempo/registros').flush({ detail: 'Outro erro' }, { status: 500, statusText: 'Server Error' });
    await segundo; fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Outro erro');
  });

  it('inicia o cronômetro sem criar registro', async () => {
    iniciar.mockResolvedValue(undefined);
    const componente = criar();
    componente.formulario.patchValue({ espacoId: 2, atividadeId: 10 });

    await componente.iniciar();

    expect(iniciar).toHaveBeenCalledWith(2, 10);
    expect(fechar).toHaveBeenCalledOnce();
  });

  it('edita registro manual com título, botões e PUT', async () => {
    const componente = criar({ modo: 'editar', registro: registro() });
    expect(fixture.nativeElement.textContent).toContain('Editar registro');
    expect(fixture.nativeElement.textContent).toContain('Salvar');
    expect(fixture.nativeElement.textContent).toContain('Excluir registro');
    expect(fixture.nativeElement.textContent).not.toContain('Iniciar o cronômetro agora');
    const salvar = componente.salvar();
    const pedido = http.expectOne('/api/tempo/registros/33');
    expect(pedido.request.method).toBe('PUT');
    pedido.flush(registro()); await salvar;
  });

  it('edita registro de cronômetro sem Dia e mostra o horário no mesmo dia', () => {
    criar({ modo: 'editar', registro: registro({ origem: 'CRONOMETRO', inicio: '2026-12-15T12:00:00Z', fim: '2026-12-15T13:35:00Z' }) });

    expect(fixture.nativeElement.querySelector('#tp-d')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('das 09:00 às 10:35');
  });

  it('mostra os dois dias na edição de cronômetro que virou a data', () => {
    criar({ modo: 'editar', registro: registro({ origem: 'CRONOMETRO', inicio: '2026-12-16T01:50:00Z', fim: '2026-12-16T03:20:00Z' }) });

    expect(fixture.nativeElement.textContent).toContain('15/12/2026');
    expect(fixture.nativeElement.textContent).toContain('16/12/2026');
  });

  it('exclui em dois passos', async () => {
    const componente = criar({ modo: 'editar', registro: registro() });
    componente.pedirExcluir(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Excluir de vez');
    const excluir = componente.excluir();
    const pedido = http.expectOne('/api/tempo/registros/33');
    expect(pedido.request.method).toBe('DELETE');
    pedido.flush(null); await excluir;
    expect(aviso.mostrar).toHaveBeenCalledWith('Registro excluído.');
  });

  it('pré-preenche a correção limitada a 1440 minutos e envia E9', async () => {
    const correcao: CronometroLongo = { iniciadoEm: '2026-12-14T12:00:00Z', minutos: 1500, espacoId: 2, atividadeId: 10, atividadeTitulo: 'Preparar proposta' };
    pararCorrigido.mockResolvedValue(undefined);
    const componente = criar({ modo: 'corrigir', correcao });
    expect(componente.formulario.getRawValue()).toMatchObject({ horas: '24', minutos: '0', espacoId: 2, atividadeId: 10 });
    const salvar = componente.salvar();
    await Promise.resolve();
    expect(pararCorrigido).toHaveBeenCalledWith({ minutos: 1440, dia: null, espacoId: 2, atividadeId: 10, iniciadoEm: correcao.iniciadoEm });
    await salvar;
  });

  it('fecha e avisa quando a correção encontra R21', async () => {
    const correcao: CronometroLongo = { iniciadoEm: '2026-12-14T12:00:00Z', minutos: 60, espacoId: 2, atividadeId: null, atividadeTitulo: null };
    pararCorrigido.mockRejectedValue({ error: { codigo: 'SEM_CRONOMETRO' } });
    const componente = criar({ modo: 'corrigir', correcao });
    await componente.salvar();

    expect(fechar).toHaveBeenCalledOnce();
    expect(aviso.mostrar).toHaveBeenCalledWith('O cronômetro já foi parado.');
    expect(carregar).toHaveBeenCalledOnce();
  });

  it('descarta correção em dois passos com DELETE do cronômetro', async () => {
    const correcao: CronometroLongo = { iniciadoEm: '2026-12-14T12:00:00Z', minutos: 60, espacoId: 2, atividadeId: null, atividadeTitulo: null };
    descartar.mockResolvedValue(undefined);
    const componente = criar({ modo: 'corrigir', correcao });
    componente.pedirDescartar(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Descartar de vez');
    await componente.descartar();
    expect(descartar).toHaveBeenCalledWith(correcao.iniciadoEm);
    expect(aviso.mostrar).toHaveBeenCalledWith('Cronômetro descartado.');
  });

  it('fechar pelo X não grava, edita nem inicia', () => {
    const componente = criar();
    componente.fechar();

    expect(fechar).toHaveBeenCalledOnce();
    expect(iniciar).not.toHaveBeenCalled();
    expect(http.match('/api/tempo/registros')).toHaveLength(0);
  });
});
