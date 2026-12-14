import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Aviso } from '../../../../core/avisos/aviso';
import { AvisosService } from '../../../../core/avisos/avisos.service';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { Relogio } from '../../../../core/tempo/relogio';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { AvisoPainel } from './aviso';

function aviso(parcial: Partial<Aviso> = {}): Aviso { return { id: 1, espacoId: 1, texto: 'Recado', cor: 'ROSA', fixado: true, validade: null, criadoEm: '2026-12-10T10:00:00Z', atualizadoEm: '2026-12-10T10:00:00Z', ...parcial }; }
function criar(dados: { id?: number } = {}, respostas: Partial<Record<'criar' | 'editar' | 'excluir' | 'obter', unknown>> = {}) {
  const fechar = vi.fn();
  const servico = {
    criar: vi.fn(() => respostas.criar instanceof HttpErrorResponse ? Promise.reject(respostas.criar) : Promise.resolve(respostas.criar ?? aviso())),
    editar: vi.fn(() => respostas.editar instanceof HttpErrorResponse ? Promise.reject(respostas.editar) : Promise.resolve(respostas.editar ?? aviso())),
    excluir: vi.fn(() => respostas.excluir instanceof HttpErrorResponse ? Promise.reject(respostas.excluir) : Promise.resolve(respostas.excluir)),
    obter: vi.fn(() => respostas.obter instanceof HttpErrorResponse ? Promise.reject(respostas.obter) : Promise.resolve(respostas.obter ?? aviso())),
  };
  const navegar = vi.fn(() => Promise.resolve(true)); const rapido = { mostrar: vi.fn() };
  TestBed.configureTestingModule({ imports: [AvisoPainel], providers: [{ provide: DADOS_DO_PAINEL, useValue: dados }, { provide: MatDialogRef, useValue: { close: fechar } }, { provide: AvisosService, useValue: servico }, { provide: SelecaoDeEspaco, useValue: { espacoPadraoParaNovo: () => 1 } }, { provide: EspacosService, useValue: { pessoal: () => ({ id: 1, nome: 'Pessoal' }), trabalhosAtivos: () => [], espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123', tipo: 'PESSOAL', arquivado: false }]) } }, { provide: Relogio, useValue: { agora: signal(new Date('2026-12-10T15:00:00Z')) } }, { provide: Router, useValue: { navigate: navegar } }, { provide: AvisoRapido, useValue: rapido }] });
  const fixture = TestBed.createComponent(AvisoPainel); fixture.detectChanges();
  return { fixture, servico, fechar, navegar, rapido };
}
afterEach(() => TestBed.resetTestingModule());
describe('AvisoPainel', () => {
  it('não cria alerta vazio no formulário', () => { const { fixture } = criar(); expect(fixture.nativeElement.querySelector('form app-alerta')).toBeNull(); });
  it('inicia novo com amarelo, não fixado e Publicar', () => { const { fixture } = criar(); expect(fixture.nativeElement.querySelector('h2').textContent).toContain('Novo aviso'); expect((fixture.nativeElement.querySelector('[aria-label="amarelo"]') as HTMLInputElement).checked).toBe(true); expect((fixture.nativeElement.querySelector('input[type=checkbox]') as HTMLInputElement).checked).toBe(false); expect(fixture.nativeElement.textContent).toContain('Publicar aviso'); });
  it('nomeia os quatro rádios de cor', () => { const { fixture } = criar(); expect(Array.from(fixture.nativeElement.querySelectorAll('input[type=radio]') as NodeListOf<HTMLInputElement>).map((radio) => radio.getAttribute('aria-label'))).toEqual(['amarelo', 'rosa', 'azul', 'verde']); });
  it('publica com validade nula, fecha, navega e avisa', async () => { const { fixture, servico, fechar, navegar, rapido } = criar(); fixture.componentInstance.formulario.patchValue({ texto: 'Novo', espacoId: 1, cor: 'VERDE', fixado: true }); await fixture.componentInstance.salvar(); expect(servico.criar).toHaveBeenCalledWith({ espacoId: 1, texto: 'Novo', cor: 'VERDE', fixado: true, validade: null }); expect(fechar).toHaveBeenCalledOnce(); expect(navegar).toHaveBeenCalledWith(['/avisos']); expect(rapido.mostrar).toHaveBeenCalledWith('Aviso publicado.'); });
  it('envia validade preenchida em formato civil', async () => { const { fixture, servico } = criar(); fixture.componentInstance.formulario.patchValue({ texto: 'Novo', validade: '2026-12-30' }); await fixture.componentInstance.salvar(); expect(servico.criar).toHaveBeenCalledWith(expect.objectContaining({ validade: '2026-12-30' })); });
  it('não envia recado só com espaços', async () => { const { fixture, servico } = criar(); fixture.componentInstance.formulario.patchValue({ texto: '   ' }); await fixture.componentInstance.salvar(); fixture.detectChanges(); expect(servico.criar).not.toHaveBeenCalled(); expect(fixture.nativeElement.textContent).toContain('Escreva o recado.'); });
  it('preenche edição, preserva fixado e cor, e mostra sucesso ao salvar', async () => { const { fixture, servico, rapido } = criar({ id: 1 }); await fixture.whenStable(); fixture.detectChanges(); expect(fixture.componentInstance.formulario.controls.texto.value).toBe('Recado'); await fixture.componentInstance.salvar(); expect(servico.editar).toHaveBeenCalledWith(1, expect.objectContaining({ texto: 'Recado', fixado: true, cor: 'ROSA' })); expect(rapido.mostrar).toHaveBeenCalledWith('Aviso salvo.'); });
  it('mostra aviso de vencido apenas quando aplicável', async () => { const vencido = criar({ id: 1 }, { obter: aviso({ validade: '2026-12-09' }) }); await vencido.fixture.whenStable(); vencido.fixture.detectChanges(); expect(vencido.fixture.nativeElement.textContent).toContain('Este aviso venceu'); TestBed.resetTestingModule(); const vigente = criar({ id: 1 }, { obter: aviso({ validade: '2026-12-30' }) }); await vigente.fixture.whenStable(); vigente.fixture.detectChanges(); expect(vigente.fixture.nativeElement.textContent).not.toContain('Este aviso venceu'); });
  it('liga erro de validade ao campo acessível', async () => { const erro = new HttpErrorResponse({ status: 400, error: { campos: { validade: 'Data inválida' } } }); const { fixture } = criar({}, { criar: erro }); fixture.componentInstance.formulario.patchValue({ texto: 'Novo' }); await fixture.componentInstance.salvar(); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('#erro-validade-aviso')?.textContent).toContain('Data inválida'); expect(fixture.nativeElement.querySelector('#validade-aviso')?.getAttribute('aria-invalid')).toBe('true'); });
  it('confirma exclusão em dois passos pelo botão e permite cancelar', async () => { const { fixture, servico, fechar, rapido } = criar({ id: 1 }); await fixture.whenStable(); fixture.detectChanges(); (fixture.nativeElement.querySelector('button.perigo') as HTMLButtonElement).click(); expect(servico.excluir).not.toHaveBeenCalled(); fixture.componentInstance.cancelarExclusao(); expect(fixture.componentInstance.confirmando()).toBe(false); fixture.detectChanges(); (fixture.nativeElement.querySelector('button.perigo') as HTMLButtonElement).click(); fixture.detectChanges(); Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find((botao) => botao.textContent?.trim() === 'Excluir de vez')?.click(); await fixture.whenStable(); expect(servico.excluir).toHaveBeenCalledWith(1); expect(fechar).toHaveBeenCalledOnce(); expect(rapido.mostrar).toHaveBeenCalledWith('Aviso excluído.'); });
  it('mostra inexistente em 404 ao carregar', async () => { const { fixture } = criar({ id: 1 }, { obter: new HttpErrorResponse({ status: 404 }) }); await fixture.whenStable(); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Esse aviso não existe mais.'); });
  it('mantém painel aberto e mostra erro em editar rejeitado', async () => { const erro = new HttpErrorResponse({ status: 422, error: { detail: 'Arquivado' } }); const { fixture, fechar } = criar({ id: 1 }, { editar: erro }); await fixture.whenStable(); await fixture.componentInstance.salvar(); expect(fechar).not.toHaveBeenCalled(); expect(fixture.componentInstance.erro()).toBe('Arquivado'); });
  it('mantém painel aberto e mostra erro em excluir rejeitado', async () => { const erro = new HttpErrorResponse({ status: 422, error: { detail: 'Arquivado' } }); const { fixture, fechar } = criar({ id: 1 }, { excluir: erro }); await fixture.whenStable(); await fixture.componentInstance.excluir(); await fixture.componentInstance.excluir(); expect(fechar).not.toHaveBeenCalled(); expect(fixture.componentInstance.erro()).toBe('Arquivado'); });
});
