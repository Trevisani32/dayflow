import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventosService } from '../../../../core/calendario/eventos.service';
import { Evento } from '../../../../core/calendario/evento';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { Relogio } from '../../../../core/tempo/relogio';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { EventoPainel } from './evento';

const pessoal = { id: 1, tipo: 'PESSOAL' as const, nome: 'Pessoal', cor: '#7c5cff', arquivado: false };
const trabalho = { id: 2, tipo: 'TRABALHO' as const, nome: 'Trabalho', cor: '#0f9b8e', arquivado: false };
const arquivado = { id: 3, tipo: 'TRABALHO' as const, nome: 'Antigo', cor: '#999999', arquivado: true };

function evento(parcial: Partial<Evento> = {}): Evento {
  return {
    id: 7, espacoId: 2, titulo: 'Reunião', data: '2030-05-10', inicio: '09:00', fim: '10:00',
    local: 'Sala 2', descricao: 'Planejamento', repeticao: 'SEMANAL', repeteAte: '2030-12-31',
    criadoEm: '2030-01-01T12:00:00Z', atualizadoEm: '2030-01-02T12:00:00Z', ...parcial,
  };
}

describe('EventoPainel', () => {
  const criarEvento = vi.fn();
  const editar = vi.fn();
  const excluir = vi.fn();
  const obter = vi.fn();
  const fechar = vi.fn();
  const navegar = vi.fn();
  const aviso = { mostrar: vi.fn() };
  let fixture: ComponentFixture<EventoPainel>;

  async function criar(dados: Record<string, unknown> = {}): Promise<void> {
    TestBed.configureTestingModule({
      imports: [EventoPainel],
      providers: [
        { provide: DADOS_DO_PAINEL, useValue: dados },
        { provide: MatDialogRef, useValue: { close: fechar } },
        { provide: EventosService, useValue: { criar: criarEvento, editar, excluir, obter } },
        { provide: SelecaoDeEspaco, useValue: { espacoPadraoParaNovo: signal(1) } },
        { provide: EspacosService, useValue: { pessoal: signal(pessoal), trabalhosAtivos: signal([trabalho]), espacos: signal([pessoal, trabalho, arquivado]) } },
        { provide: Relogio, useValue: { agora: signal(new Date('2026-12-10T15:00:00Z')) } },
        { provide: Router, useValue: { navigate: navegar } },
        { provide: AvisoRapido, useValue: aviso },
      ],
    });
    fixture = TestBed.createComponent(EventoPainel);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    criarEvento.mockReset().mockResolvedValue(undefined);
    editar.mockReset().mockResolvedValue(undefined);
    excluir.mockReset().mockResolvedValue(undefined);
    obter.mockReset().mockResolvedValue(evento());
    fechar.mockReset(); navegar.mockReset().mockResolvedValue(true); aviso.mostrar.mockReset();
  });

  it('inicia no espaço padrão, na data informada e sem repetição', async () => {
    await criar({ data: '2030-01-31' });
    expect(fixture.componentInstance.formulario.getRawValue()).toMatchObject({ espacoId: 1, data: '2030-01-31', repeticao: null, repeteAte: '' });
    expect(fixture.nativeElement.textContent).not.toContain('Até (opcional)');
  });
  it('usa hoje quando não recebe data', async () => { await criar(); expect(fixture.componentInstance.formulario.controls.data.value).toBe('2026-12-10'); });
  it('lista o pessoal e apenas os trabalhos ativos', async () => {
    await criar();
    expect([...fixture.nativeElement.querySelectorAll('option')].map((opcao: HTMLOptionElement) => opcao.textContent.trim())).toEqual(['Pessoal', 'Trabalho', 'Não repete', 'Todo dia', 'Toda semana', 'Todo mês', 'Todo ano']);
    expect(fixture.nativeElement.textContent).not.toContain('Antigo');
  });
  it('mostra erro de título vazio sem enviar', async () => {
    await criar(); await fixture.componentInstance.salvar(); fixture.detectChanges();
    expect(criarEvento).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#erro-titulo-evento')?.textContent).toContain('Dê um título');
  });
  it('recusa fim sem início', async () => {
    await criar(); fixture.componentInstance.formulario.patchValue({ titulo: 'Ler', fim: '09:00' }); await fixture.componentInstance.salvar();
    expect(fixture.componentInstance.erroDoFim()).toBe('Escolha o início antes do fim.');
  });
  it('recusa fim igual ao início', async () => {
    await criar(); fixture.componentInstance.formulario.patchValue({ titulo: 'Ler', inicio: '09:00', fim: '09:00' }); await fixture.componentInstance.salvar();
    expect(fixture.componentInstance.erroDoFim()).toBe('O fim precisa ser depois do início.');
  });
  it('recusa fim antes do início', async () => {
    await criar(); fixture.componentInstance.formulario.patchValue({ titulo: 'Ler', inicio: '10:00', fim: '09:00' }); await fixture.componentInstance.salvar();
    expect(fixture.componentInstance.erroDoFim()).toBe('O fim precisa ser depois do início.');
    expect(criarEvento).not.toHaveBeenCalled();
  });
  it('recusa o fim da repetição antes da data', async () => {
    await criar(); fixture.componentInstance.formulario.patchValue({ titulo: 'Ler', repeticao: 'MENSAL', repeteAte: '2026-12-09' }); await fixture.componentInstance.salvar();
    expect(fixture.componentInstance.erroDoCampo('repeteAte')).toContain('não pode ser antes');
  });
  it('envia o corpo com valores vazios como nulos', async () => {
    await criar(); fixture.componentInstance.formulario.patchValue({ titulo: '  Evento  ', espacoId: 2, data: '2030-05-10', inicio: '', fim: '', local: '', descricao: '', repeticao: null, repeteAte: '' }); await fixture.componentInstance.salvar();
    expect(criarEvento).toHaveBeenCalledWith({ espacoId: 2, titulo: '  Evento  ', data: '2030-05-10', inicio: null, fim: null, local: null, descricao: null, repeticao: null, repeteAte: null });
  });
  it('mostra a data final e a explicação ao escolher repetição', async () => {
    await criar(); fixture.componentInstance.formulario.controls.repeticao.setValue('MENSAL'); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Até (opcional)');
    expect(fixture.nativeElement.querySelector('.sub')?.textContent).toContain('repetição conta');
  });
  it('limpa e esconde a data final ao voltar a não repetir', async () => {
    await criar(); fixture.componentInstance.formulario.patchValue({ repeticao: 'MENSAL', repeteAte: '2030-12-31' }); fixture.componentInstance.formulario.controls.repeticao.setValue(null); fixture.detectChanges();
    expect(fixture.componentInstance.formulario.controls.repeteAte.value).toBe('');
    expect(fixture.nativeElement.textContent).not.toContain('Até (opcional)');
  });
  it('fecha, navega e avisa ao criar', async () => {
    await criar(); fixture.componentInstance.formulario.patchValue({ titulo: 'Dentista', data: '2030-05-10' }); await fixture.componentInstance.salvar();
    expect(fechar).toHaveBeenCalledOnce(); expect(navegar).toHaveBeenCalledWith(['/calendario'], { queryParams: { dia: '2030-05-10' } }); expect(aviso.mostrar).toHaveBeenCalledWith('Evento criado.');
  });
  it('mostra o erro de campo devolvido pela API', async () => {
    criarEvento.mockRejectedValue(new HttpErrorResponse({ status: 422, error: { campos: { local: 'Local inválido.' } } }));
    await criar(); fixture.componentInstance.formulario.patchValue({ titulo: 'Dentista' }); await fixture.componentInstance.salvar(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#erro-local-evento')?.textContent).toContain('Local inválido.');
  });
  it('mostra o alerta de espaço arquivado', async () => {
    criarEvento.mockRejectedValue(new HttpErrorResponse({ status: 422, error: { codigo: 'ESPACO_ARQUIVADO', detail: 'Este espaço está arquivado.' } }));
    await criar(); fixture.componentInstance.formulario.patchValue({ titulo: 'Dentista' }); await fixture.componentInstance.salvar(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Este espaço está arquivado.');
  });
  it('carrega todos os campos para edição e troca o título e o botão', async () => {
    await criar({ id: 7 });
    expect(obter).toHaveBeenCalledWith(7);
    expect(fixture.componentInstance.formulario.getRawValue()).toMatchObject({ titulo: 'Reunião', espacoId: 2, inicio: '09:00', repeticao: 'SEMANAL' });
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Editar evento');
    expect(fixture.nativeElement.querySelector('button[type="submit"]')?.textContent).toContain('Salvar');
  });
  it('salva a edição, fecha e avisa', async () => {
    await criar({ id: 7 }); fixture.componentInstance.formulario.patchValue({ titulo: 'Reunião nova' }); await fixture.componentInstance.salvar();
    expect(editar).toHaveBeenCalledWith(7, expect.objectContaining({ titulo: 'Reunião nova' })); expect(fechar).toHaveBeenCalledOnce(); expect(aviso.mostrar).toHaveBeenCalledWith('Evento salvo.');
  });
  it('identifica exclusão de todas as repetições', async () => {
    await criar({ id: 7 });
    expect(fixture.nativeElement.textContent).toContain('Excluir evento (todas as repetições)');
  });
  it('não mostra o sufixo de todas as repetições em evento único', async () => {
    obter.mockResolvedValue(evento({ repeticao: null, repeteAte: null }));
    await criar({ id: 7 });
    expect(fixture.nativeElement.textContent).not.toContain('(todas as repetições)');
  });
  it('confirma a exclusão antes de chamar o serviço', async () => {
    await criar({ id: 7 });
    (fixture.nativeElement.querySelector('.perigo') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(excluir).not.toHaveBeenCalled();
    (fixture.nativeElement.querySelector('.perigo') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(excluir).toHaveBeenCalledWith(7); expect(fechar).toHaveBeenCalledOnce(); expect(aviso.mostrar).toHaveBeenCalledWith('Evento excluído.');
  });
  it('cancela a confirmação de exclusão', async () => {
    await criar({ id: 7 });
    (fixture.nativeElement.querySelector('.perigo') as HTMLButtonElement).click(); fixture.detectChanges();
    (fixture.nativeElement.querySelectorAll('.acoes-d button')[1] as HTMLButtonElement).click(); fixture.detectChanges();
    expect(excluir).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Excluir evento (todas as repetições)');
  });
  it('mostra que o evento não existe quando obter devolve 404', async () => {
    obter.mockRejectedValue(new HttpErrorResponse({ status: 404 })); await criar({ id: 7 });
    expect(fixture.nativeElement.textContent).toContain('Esse evento não existe mais.');
  });
});
