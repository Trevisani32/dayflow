import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { Lista } from '../../../../core/listas/lista';
import { ListasService } from '../../../../core/listas/listas.service';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Checklist } from '../../../../shared/checklist/checklist';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { ListaPainel } from './lista';

function lista(parcial: Partial<Lista> = {}): Lista {
  return { id: 1, espacoId: 1, nome: 'Mercado', itens: [{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }], criadoEm: '2026-12-10T10:00:00Z', atualizadoEm: '2026-12-10T10:00:00Z', ...parcial };
}

function criar(dados: { id?: number } = {}) {
  const fechar = vi.fn();
  const listas = {
    porId: vi.fn(() => null),
    obter: vi.fn(() => Promise.resolve(lista())),
    criar: vi.fn(() => Promise.resolve(lista())),
    editar: vi.fn(() => Promise.resolve(lista())),
    excluir: vi.fn(() => Promise.resolve()),
    marcarItem: vi.fn(() => Promise.resolve(lista())),
    removerItem: vi.fn(() => Promise.resolve(lista())),
    adicionarItem: vi.fn(() => Promise.resolve(lista())),
    moverItem: vi.fn(() => Promise.resolve(lista())),
  };
  const navegar = vi.fn(() => Promise.resolve(true));
  const rapido = { mostrar: vi.fn() };
  TestBed.configureTestingModule({
    imports: [ListaPainel],
    providers: [
      { provide: DADOS_DO_PAINEL, useValue: dados },
      { provide: MatDialogRef, useValue: { close: fechar } },
      { provide: ListasService, useValue: listas },
      { provide: SelecaoDeEspaco, useValue: { espacoPadraoParaNovo: () => 1 } },
      { provide: EspacosService, useValue: { pessoal: () => ({ id: 1, nome: 'Pessoal' }), trabalhosAtivos: () => [], espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123', tipo: 'PESSOAL', arquivado: false }]) } },
      { provide: Router, useValue: { navigate: navegar } },
      { provide: AvisoRapido, useValue: rapido },
    ],
  });
  const fixture = TestBed.createComponent(ListaPainel);
  fixture.detectChanges();
  return { fixture, listas, fechar, navegar, rapido };
}

afterEach(() => TestBed.resetTestingModule());

describe('ListaPainel', () => {
  it('não cria alerta vazio no formulário', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.querySelector('form app-alerta')).toBeNull();
  });

  it('mostra formulário novo com itens e Criar lista', () => {
    const { fixture } = criar();
    expect(fixture.nativeElement.textContent).toContain('Nova lista');
    expect(fixture.nativeElement.textContent).toContain('Itens, um por linha (opcional)');
    expect(fixture.nativeElement.textContent).toContain('Criar lista');
    expect(fixture.nativeElement.querySelector('h3')).toBeNull();
  });

  it('separa, apara e descarta linhas ao criar', async () => {
    const { fixture, listas, fechar, navegar, rapido } = criar();
    fixture.componentInstance.formulario.patchValue({ nome: 'Compras', itens: ' Arroz \n\n Feijão ' });
    await fixture.componentInstance.salvar();
    expect(listas.criar).toHaveBeenCalledWith({ espacoId: 1, nome: 'Compras', itens: ['Arroz', 'Feijão'] });
    expect(fechar).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith(['/checklists']);
    expect(rapido.mostrar).toHaveBeenCalledWith('Lista criada.');
  });

  it('edita com checklist reordenável e campo próprio', async () => {
    const { fixture } = criar({ id: 1 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Editar lista');
    expect(fixture.nativeElement.querySelector('#item-painel-lista')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-mover=subir]')).not.toBeNull();
  });

  it('salva edição somente com espaço e nome', async () => {
    const { fixture, listas, rapido } = criar({ id: 1 });
    await fixture.whenStable();
    fixture.componentInstance.formulario.patchValue({ nome: 'Outro', itens: 'Ignorado' });
    await fixture.componentInstance.salvar();
    expect(listas.editar).toHaveBeenCalledWith(1, { espacoId: 1, nome: 'Outro' });
    expect(rapido.mostrar).toHaveBeenCalledWith('Lista salva.');
  });

  it('repassa movimento emitido pelo checklist', async () => {
    const { fixture, listas } = criar({ id: 1 });
    await fixture.whenStable();
    fixture.detectChanges();
    const checklist = fixture.debugElement.query(By.directive(Checklist)).componentInstance as Checklist;
    checklist.mover.emit({ item: { id: 2, texto: 'B', feito: false }, antesDe: 1 });
    expect(listas.moverItem).toHaveBeenCalledWith(1, 2, 1);
  });

  it('move avulsa fora do serviço antes da resposta e grava a resposta', async () => {
    const { fixture, listas } = criar({ id: 1 });
    await fixture.whenStable();
    fixture.componentInstance.avulsa.set(lista());
    listas.moverItem.mockResolvedValue(lista({ nome: 'Do servidor', itens: [{ id: 2, texto: 'B', feito: false }, { id: 1, texto: 'A', feito: false }] }));
    fixture.componentInstance.mover({ item: { id: 2, texto: 'B', feito: false }, antesDe: 1 });
    expect(fixture.componentInstance.avulsa()?.itens.map((item) => item.id)).toEqual([2, 1]);
    await fixture.whenStable();
    expect(fixture.componentInstance.avulsa()?.nome).toBe('Do servidor');
  });

  it('não remove otimisticamente a cópia avulsa', async () => {
    const { fixture, listas } = criar({ id: 1 });
    await fixture.whenStable();
    fixture.componentInstance.avulsa.set(lista());
    let resolver: ((valor: Lista) => void) | undefined;
    listas.removerItem.mockImplementation(() => new Promise<Lista>((resolve) => { resolver = resolve; }));
    fixture.componentInstance.remover({ id: 2, texto: 'B', feito: false });
    expect(fixture.componentInstance.avulsa()?.itens.map((item) => item.id)).toEqual([1, 2]);
    resolver?.(lista({ itens: [{ id: 1, texto: 'A', feito: false }] }));
    await fixture.whenStable();
    expect(fixture.componentInstance.avulsa()?.itens.map((item) => item.id)).toEqual([1]);
  });

  it('relê avulsa no erro de item sem apagar o nome digitado', async () => {
    const { fixture, listas } = criar({ id: 1 });
    await fixture.whenStable();
    fixture.componentInstance.avulsa.set(lista());
    fixture.componentInstance.formulario.patchValue({ nome: 'Nome ainda digitado' });
    listas.marcarItem.mockResolvedValue(null as never);
    listas.obter.mockResolvedValue(lista({ itens: [{ id: 1, texto: 'A', feito: true }, { id: 2, texto: 'B', feito: false }] }));
    fixture.componentInstance.marcar({ id: 1, texto: 'A', feito: false }, true);
    await fixture.whenStable();
    expect(fixture.componentInstance.avulsa()?.itens[0]?.feito).toBe(true);
    expect(fixture.componentInstance.formulario.controls.nome.value).toBe('Nome ainda digitado');
  });

  it('exclui em dois passos e mostra sucesso', async () => {
    const { fixture, listas, fechar, rapido } = criar({ id: 1 });
    fixture.componentInstance.avulsa.set(lista());
    await fixture.componentInstance.excluir();
    expect(listas.excluir).not.toHaveBeenCalled();
    await fixture.componentInstance.excluir();
    expect(listas.excluir).toHaveBeenCalledWith(1);
    expect(fechar).toHaveBeenCalledOnce();
    expect(rapido.mostrar).toHaveBeenCalledWith('Lista excluída.');
  });

  it('marca 404 como lista inexistente', async () => {
    const { fixture, listas } = criar({ id: 1 });
    listas.obter.mockRejectedValueOnce(new HttpErrorResponse({ status: 404 }));
    await fixture.componentInstance['carregar'](1);
    fixture.detectChanges();
    expect(fixture.componentInstance.erroCarregamento()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Essa lista não existe mais.');
  });

  it('mostra no campo o erro de itens que vem da criação', async () => {
    const { fixture, listas } = criar();
    listas.criar.mockRejectedValue(new HttpErrorResponse({ status: 400, error: { campos: { itens: 'Cada item tem no máximo 200 caracteres.' } } }));
    fixture.componentInstance.formulario.patchValue({ nome: 'Compras' });
    await fixture.componentInstance.salvar();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#erro-itens-lista')?.textContent).toContain('Cada item tem no máximo 200 caracteres.');
  });

  it('ignora resposta antiga da avulsa depois de dois movimentos e aplica a segunda', async () => {
    const { fixture, listas } = criar({ id: 1 });
    await fixture.whenStable();
    const original = lista({ itens: [{ id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }, { id: 3, texto: 'C', feito: false }] });
    fixture.componentInstance.avulsa.set(original);
    let resolverPrimeiro: ((valor: Lista) => void) | undefined;
    let resolverSegundo: ((valor: Lista) => void) | undefined;
    listas.moverItem.mockImplementationOnce(() => new Promise<Lista>((resolve) => { resolverPrimeiro = resolve; })).mockImplementationOnce(() => new Promise<Lista>((resolve) => { resolverSegundo = resolve; }));
    fixture.componentInstance.mover({ item: original.itens[2]!, antesDe: 2 });
    fixture.componentInstance.mover({ item: original.itens[2]!, antesDe: 1 });
    resolverPrimeiro?.(lista({ itens: [{ id: 1, texto: 'A', feito: false }, { id: 3, texto: 'C', feito: false }, { id: 2, texto: 'B', feito: false }] }));
    await Promise.resolve();
    expect(fixture.componentInstance.avulsa()?.itens.map((item) => item.id)).toEqual([3, 1, 2]);
    resolverSegundo?.(lista({ nome: 'Segunda resposta', itens: [{ id: 3, texto: 'C', feito: false }, { id: 1, texto: 'A', feito: false }, { id: 2, texto: 'B', feito: false }] }));
    await fixture.whenStable();
    expect(fixture.componentInstance.avulsa()?.nome).toBe('Segunda resposta');
  });

  it('mantém painel aberto com erro em editar', async () => {
    const { fixture, listas, fechar } = criar({ id: 1 });
    fixture.componentInstance.avulsa.set(lista());
    fixture.componentInstance.formulario.patchValue({ nome: 'Mercado' });
    listas.editar.mockRejectedValue(new HttpErrorResponse({ status: 422, error: { detail: 'Arquivado' } }));
    await fixture.componentInstance.salvar();
    expect(fechar).not.toHaveBeenCalled();
    expect(fixture.componentInstance.erro()).toBe('Arquivado');
  });

  it('mantém painel aberto com erro em excluir', async () => {
    const { fixture, listas, fechar } = criar({ id: 1 });
    fixture.componentInstance.avulsa.set(lista());
    listas.excluir.mockRejectedValue(new HttpErrorResponse({ status: 422, error: { detail: 'Arquivado' } }));
    await fixture.componentInstance.excluir();
    await fixture.componentInstance.excluir();
    expect(fechar).not.toHaveBeenCalled();
    expect(fixture.componentInstance.erro()).toBe('Arquivado');
  });
});
