import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Aviso } from '../../core/avisos/aviso';
import { AvisosService } from '../../core/avisos/avisos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { Relogio } from '../../core/tempo/relogio';
import { PaineisDeAviso } from './paineis-de-aviso';
import { AvisosTela } from './avisos';

function aviso(parcial: Partial<Aviso> = {}): Aviso {
  return { id: 1, espacoId: 1, texto: 'A', cor: 'AMARELO', fixado: false, validade: null, criadoEm: '2026-12-10T10:00:00Z', atualizadoEm: '2026-12-10T10:00:00Z', ...parcial };
}

interface AvisosStub {
  avisos: WritableSignal<readonly Aviso[]>;
  estado: WritableSignal<'vazio' | 'carregando' | 'pronto' | 'erro'>;
  idsCarregados: WritableSignal<string | null>;
  carregar: ReturnType<typeof vi.fn>;
  recarregar: ReturnType<typeof vi.fn>;
  fixar: ReturnType<typeof vi.fn>;
}

function criar(parametros = '', agora = new Date('2026-12-10T15:00:00Z')): {
  fixture: ComponentFixture<AvisosTela>;
  avisos: AvisosStub;
  paineis: { abrir: ReturnType<typeof vi.fn>; abrirNovo: ReturnType<typeof vi.fn> };
  navegar: ReturnType<typeof vi.fn>;
} {
  const ids = signal<readonly number[] | null>([1]);
  const avisosInternos = signal<readonly Aviso[]>([aviso()]);
  const avisos: AvisosStub = {
    avisos: avisosInternos,
    estado: signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto'),
    idsCarregados: signal<string | null>('1'),
    carregar: vi.fn(() => { void avisosInternos(); }),
    recarregar: vi.fn(),
    fixar: vi.fn(),
  };
  const paineis = { abrir: vi.fn(), abrirNovo: vi.fn() };
  const navegar = vi.fn();
  TestBed.configureTestingModule({
    imports: [AvisosTela],
    providers: [
      { provide: AvisosService, useValue: avisos },
      { provide: SelecaoDeEspaco, useValue: { idsSelecionados: ids } },
      { provide: EspacosService, useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123', tipo: 'PESSOAL', arquivado: false }, { id: 2, nome: 'Trabalho', cor: '#456', tipo: 'TRABALHO', arquivado: false }]) } },
      { provide: Relogio, useValue: { agora: signal(agora) } },
      { provide: PaineisDeAviso, useValue: paineis },
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(parametros ? { aviso: parametros } : {})) } },
      { provide: Router, useValue: { navigate: navegar } },
    ],
  });
  const fixture = TestBed.createComponent(AvisosTela);
  fixture.detectChanges();
  return { fixture, avisos, paineis, navegar };
}

afterEach(() => TestBed.resetTestingModule());

describe('AvisosTela', () => {
  it('carrega os ids selecionados sem rastrear a leitura feita pelo serviço', () => {
    const { fixture, avisos } = criar();
    expect(avisos.carregar).toHaveBeenCalledOnce();
    expect(avisos.carregar).toHaveBeenCalledWith([1]);
    avisos.avisos.set([aviso({ texto: 'Mudou' })]);
    fixture.detectChanges();
    expect(avisos.carregar).toHaveBeenCalledOnce();
  });

  it('mostra fixados primeiro mesmo quando são mais antigos e têm menor id', () => {
    const { fixture, avisos } = criar();
    avisos.avisos.set([
      aviso({ id: 2, texto: 'Novo', criadoEm: '2026-12-10T11:00:00Z' }),
      aviso({ id: 1, texto: 'Fixado', fixado: true, criadoEm: '2026-12-09T10:00:00Z' }),
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('article')?.textContent).toContain('Fixado');
  });

  it('filtra aviso vencido pelo relógio', () => {
    const { fixture, avisos } = criar();
    avisos.avisos.set([aviso({ validade: '2026-12-09' })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('article')).toBeNull();
  });

  it('mantém aviso válido no dia paulista antes da meia-noite UTC', () => {
    const { fixture, avisos } = criar('', new Date('2026-12-11T01:30:00Z'));
    avisos.avisos.set([aviso({ validade: '2026-12-10' })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('article')).not.toBeNull();
  });

  it('filtra aviso de espaço não selecionado', () => {
    const { fixture, avisos } = criar();
    avisos.avisos.set([aviso({ texto: 'Pessoal' }), aviso({ id: 2, espacoId: 2, texto: 'Trabalho' })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Pessoal');
    expect(fixture.nativeElement.textContent).not.toContain('Trabalho');
  });

  it('só mostra vazio com resposta pronta e chave aplicada à seleção', () => {
    const { fixture, avisos } = criar();
    avisos.avisos.set([]);
    avisos.idsCarregados.set('2');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Nenhum aviso neste espaço.');
    avisos.idsCarregados.set('1');
    avisos.estado.set('carregando');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Nenhum aviso neste espaço.');
    avisos.estado.set('pronto');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nenhum aviso neste espaço.');
  });

  it('fixa e abre pela nota com os nomes acessíveis corretos', () => {
    const { fixture, avisos, paineis } = criar();
    const botoes = fixture.nativeElement.querySelectorAll('.fixar') as NodeListOf<HTMLButtonElement>;
    expect(botoes[0]?.textContent?.trim()).toBe('Fixar');
    expect(botoes[1]?.getAttribute('aria-label')).toBe('Editar o aviso');
    botoes[0]?.click();
    botoes[1]?.click();
    expect(avisos.fixar).toHaveBeenCalledWith(1, true);
    expect(paineis.abrir).toHaveBeenCalledWith(1);
  });

  it('abre novo aviso pelo botão da tela', () => {
    const { fixture, paineis } = criar();
    fixture.nativeElement.querySelector('.barra-acoes .btn').click();
    expect(paineis.abrirNovo).toHaveBeenCalledOnce();
  });

  it('abre somente id válido e sempre limpa o parâmetro presente', () => {
    const valido = criar('12');
    expect(valido.paineis.abrir).toHaveBeenCalledWith(12);
    expect(valido.navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { aviso: null }, queryParamsHandling: 'merge', replaceUrl: true }));
    TestBed.resetTestingModule();
    const invalido = criar('abc');
    expect(invalido.paineis.abrir).not.toHaveBeenCalled();
    expect(invalido.navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { aviso: null }, replaceUrl: true }));
    TestBed.resetTestingModule();
    const zero = criar('0');
    expect(zero.paineis.abrir).not.toHaveBeenCalled();
    expect(zero.navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { aviso: null }, replaceUrl: true }));
    TestBed.resetTestingModule();
    const semParametro = criar();
    expect(semParametro.navegar).not.toHaveBeenCalled();
  });
});
