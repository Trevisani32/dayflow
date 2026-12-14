import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { Lista } from '../../core/listas/lista';
import { ListasService } from '../../core/listas/listas.service';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Checklist } from '../../shared/checklist/checklist';
import { PaineisDeLista } from './paineis-de-lista';
import { ChecklistsTela } from './checklists';

function lista(parcial: Partial<Lista> = {}): Lista {
  return { id: 7, espacoId: 1, nome: 'Mercado', itens: [{ id: 1, texto: 'A', feito: true }, { id: 2, texto: 'B', feito: false }], criadoEm: '2026-12-10T10:00:00Z', atualizadoEm: '2026-12-10T10:00:00Z', ...parcial };
}

function criar(parametro = '') {
  const ids = signal<readonly number[] | null>([1]);
  const listasInternas = signal<readonly Lista[]>([lista()]);
  const listas = {
    listas: listasInternas,
    estado: signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto'),
    idsCarregados: signal<string | null>('1'),
    carregar: vi.fn(() => { void listasInternas(); }),
    recarregar: vi.fn(),
    criar: vi.fn(() => Promise.resolve(lista({ id: 8, nome: 'Nova', itens: [] }))),
    marcarItem: vi.fn(),
    removerItem: vi.fn(),
    adicionarItem: vi.fn(),
    desmarcarTudo: vi.fn(),
  };
  const paineis = { abrir: vi.fn() };
  const aviso = { mostrar: vi.fn() };
  const navegar = vi.fn();
  TestBed.configureTestingModule({
    imports: [ChecklistsTela],
    providers: [
      { provide: ListasService, useValue: listas },
      { provide: SelecaoDeEspaco, useValue: { idsSelecionados: ids, espacoPadraoParaNovo: () => 1 } },
      { provide: EspacosService, useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123', tipo: 'PESSOAL', arquivado: false }]) } },
      { provide: PaineisDeLista, useValue: paineis },
      { provide: AvisoRapido, useValue: aviso },
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(parametro ? { lista: parametro } : {})) } },
      { provide: Router, useValue: { navigate: navegar } },
    ],
  });
  const fixture = TestBed.createComponent(ChecklistsTela);
  fixture.detectChanges();
  return { fixture, listas, paineis, aviso, navegar };
}

afterEach(() => TestBed.resetTestingModule());

describe('ChecklistsTela', () => {
  it('mostra uma seção com feitos, total e percentual', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('1/2');
    expect(fixture.nativeElement.querySelector('.barra i').style.width).toBe('50%');
  });

  it('arredonda o percentual da barra', () => {
    const { fixture, listas } = criar();
    listas.listas.set([
      lista({
        itens: Array.from({ length: 8 }, (_, id) => ({
          id,
          texto: `Item ${id}`,
          feito: id < 3,
        })),
      }),
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.barra i').style.width).toBe('38%');
  });

  it('mostra zero e barra vazia na lista sem itens', () => {
    const { fixture, listas } = criar();
    listas.listas.set([lista({ itens: [] })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('0/0');
    expect(fixture.nativeElement.querySelector('.barra i').style.width).toBe('0%');
  });

  it('passa identificador e rótulo específicos ao checklist', () => {
    const { fixture } = criar();
    expect((fixture.nativeElement.querySelector('app-checklist') as HTMLElement).textContent).toContain('Novo item em Mercado');
    expect(fixture.nativeElement.querySelector('#item-lista-7')).not.toBeNull();
  });

  it('repassa saídas do checklist com o id da lista', () => {
    const { fixture, listas } = criar();
    const checklist = fixture.debugElement.query(By.directive(Checklist)).componentInstance as Checklist;
    checklist.marcar.emit({ item: { id: 1, texto: 'A', feito: true }, feito: false });
    checklist.remover.emit({ id: 2, texto: 'B', feito: false });
    checklist.adicionar.emit('C');
    expect(listas.marcarItem).toHaveBeenCalledWith(7, 1, false);
    expect(listas.removerItem).toHaveBeenCalledWith(7, 2);
    expect(listas.adicionarItem).toHaveBeenCalledWith(7, 'C');
  });

  it('só desmarca por clique quando existe item feito', () => {
    const { fixture, listas } = criar();
    fixture.nativeElement.querySelector('.l-pe button').click();
    expect(listas.desmarcarTudo).toHaveBeenCalledWith(7);
    listas.desmarcarTudo.mockClear();
    fixture.componentInstance.desmarcarTudo(lista({ itens: [{ id: 1, texto: 'A', feito: false }] }));
    expect(listas.desmarcarTudo).not.toHaveBeenCalled();
  });

  it('cria rápido no espaço padrão, limpa e avisa', async () => {
    const { fixture, listas, aviso } = criar();
    const campo = fixture.nativeElement.querySelector('#nova-lista') as HTMLInputElement;
    campo.value = 'Rápida';
    await fixture.componentInstance.criarRapida(campo);
    expect(listas.criar).toHaveBeenCalledWith({ espacoId: 1, nome: 'Rápida', itens: [] });
    expect(campo.value).toBe('');
    expect(aviso.mostrar).toHaveBeenCalledWith('Lista criada.');
  });

  it('mantém o texto rápido quando criar falha', async () => {
    const { fixture, listas } = criar();
    listas.criar.mockRejectedValue(new Error('Falhou'));
    const campo = fixture.nativeElement.querySelector('#nova-lista') as HTMLInputElement;
    campo.value = 'Rápida';
    await fixture.componentInstance.criarRapida(campo);
    expect(campo.value).toBe('Rápida');
  });

  it('não cria rápido nome somente com espaços', async () => {
    const { fixture, listas } = criar();
    const campo = fixture.nativeElement.querySelector('#nova-lista') as HTMLInputElement;
    campo.value = '   ';
    await fixture.componentInstance.criarRapida(campo);
    expect(listas.criar).not.toHaveBeenCalled();
  });

  it('expõe rótulo e placeholder da lista rápida', () => {
    const { fixture } = criar();
    const campo = fixture.nativeElement.querySelector('#nova-lista') as HTMLInputElement;
    expect(fixture.nativeElement.querySelector('label[for=nova-lista]').textContent).toContain('Nova lista em Pessoal');
    expect(campo.placeholder).toBe('Nova lista em Pessoal');
  });

  it('só mostra vazio com resposta pronta e chave igual', () => {
    const { fixture, listas } = criar();
    listas.listas.set([]);
    listas.idsCarregados.set('2');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Nenhuma lista neste espaço.');
    listas.idsCarregados.set('1');
    listas.estado.set('carregando');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Nenhuma lista neste espaço.');
    listas.estado.set('pronto');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nenhuma lista neste espaço.');
  });

  it('carrega uma vez mesmo quando o serviço lê o signal de listas', () => {
    const { fixture, listas } = criar();
    expect(listas.carregar).toHaveBeenCalledOnce();
    listas.listas.set([lista({ nome: 'Mudou' })]);
    fixture.detectChanges();
    expect(listas.carregar).toHaveBeenCalledOnce();
  });

  it('abre somente id válido, limpa a chave certa e ordena por criação', () => {
    const { fixture, listas, paineis, navegar } = criar('7');
    listas.listas.set([lista({ id: 7, nome: 'Velha', criadoEm: '2026-12-10T10:00:00Z' }), lista({ id: 8, nome: 'Nova', criadoEm: '2026-12-11T10:00:00Z' })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Nova');
    expect(paineis.abrir).toHaveBeenCalledWith(7);
    expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { lista: null }, queryParamsHandling: 'merge', replaceUrl: true }));
    TestBed.resetTestingModule();
    const invalido = criar('abc');
    expect(invalido.paineis.abrir).not.toHaveBeenCalled();
    expect(invalido.navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { lista: null }, replaceUrl: true }));
    TestBed.resetTestingModule();
    const semParametro = criar();
    expect(semParametro.navegar).not.toHaveBeenCalled();
  });
});
