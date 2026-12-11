import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AtividadesService } from '../../../../core/atividades/atividades.service';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { NovaAtividadePainel } from './nova-atividade';

describe('NovaAtividadePainel', () => {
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
  const arquivado = {
    id: 3,
    tipo: 'TRABALHO' as const,
    nome: 'Antigo',
    cor: '#999999',
    arquivado: true,
  };
  const criar = vi.fn();
  const fechar = vi.fn();
  const navegar = vi.fn();
  const aviso = { mostrar: vi.fn() };
  let fixture: ComponentFixture<NovaAtividadePainel>;

  beforeEach(() => {
    criar.mockReset().mockResolvedValue({ id: 4 });
    fechar.mockReset();
    navegar.mockReset().mockResolvedValue(true);
    aviso.mostrar.mockReset();
    TestBed.configureTestingModule({
      imports: [NovaAtividadePainel],
      providers: [
        { provide: MatDialogRef, useValue: { close: fechar } },
        { provide: AtividadesService, useValue: { criar } },
        { provide: SelecaoDeEspaco, useValue: { espacoPadraoParaNovo: signal(1) } },
        {
          provide: EspacosService,
          useValue: {
            pessoal: signal(pessoal),
            trabalhosAtivos: signal([trabalho]),
            ativos: signal([pessoal, trabalho]),
            espacos: signal([pessoal, trabalho, arquivado]),
          },
        },
        { provide: Router, useValue: { navigateByUrl: navegar } },
        { provide: AvisoRapido, useValue: aviso },
      ],
    });
    fixture = TestBed.createComponent(NovaAtividadePainel);
    fixture.detectChanges();
  });

  it('preenche o espaco padrao e a prioridade media', () => {
    expect(fixture.componentInstance.formulario.getRawValue()).toMatchObject({
      espacoId: 1,
      prioridade: 'MEDIA',
    });
  });

  it('lista Pessoal e somente trabalhos ativos', () => {
    const opcoes = Array.from(
      fixture.nativeElement.querySelectorAll('option') as NodeListOf<HTMLOptionElement>,
    ).map((opcao) => opcao.textContent?.trim());

    expect(opcoes).toEqual(['Pessoal', 'Trabalho', 'Baixa', 'Média', 'Alta']);
    expect(fixture.nativeElement.textContent).not.toContain('Antigo');
    expect(
      fixture.nativeElement.querySelector('optgroup[label="Trabalho"] option')?.textContent?.trim(),
    ).toBe('Trabalho');
  });

  it('mostra erro de titulo vazio sem enviar', async () => {
    await fixture.componentInstance.criar();
    fixture.detectChanges();

    expect(criar).not.toHaveBeenCalled();
    expect(
      fixture.nativeElement.querySelector('#titulo-nova-atividade')?.getAttribute('aria-invalid'),
    ).toBe('true');
    expect(
      fixture.nativeElement.querySelector('#erro-titulo-nova-atividade')?.textContent,
    ).toContain('Dê um título à atividade.');
  });

  it('pede uma data quando ha hora', async () => {
    fixture.componentInstance.formulario.patchValue({ titulo: 'Ler', prazoHora: '14:30' });

    await fixture.componentInstance.criar();

    expect(criar).not.toHaveBeenCalled();
    expect(fixture.componentInstance.erroHora()).toBe('Escolha a data do prazo antes da hora.');
  });

  it('envia vazios como nulos no corpo da nova atividade', async () => {
    fixture.componentInstance.formulario.patchValue({
      titulo: '  Revisar  ',
      espacoId: 2,
      prazo: '',
      prazoHora: '',
      prioridade: 'ALTA',
    });

    await fixture.componentInstance.criar();

    expect(criar).toHaveBeenCalledWith({
      espacoId: 2,
      titulo: '  Revisar  ',
      prazo: null,
      prazoHora: null,
      prioridade: 'ALTA',
    });
  });

  it('fecha, navega e avisa quando a criacao termina', async () => {
    fixture.componentInstance.formulario.patchValue({ titulo: 'Pagar luz' });

    await fixture.componentInstance.criar();

    expect(fechar).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith('/atividades');
    expect(aviso.mostrar).toHaveBeenCalledWith('Atividade criada no quadro.');
  });

  it('exibe a mensagem de espaco arquivado devolvida pela API', async () => {
    criar.mockRejectedValue(
      new HttpErrorResponse({
        status: 422,
        error: { codigo: 'ESPACO_ARQUIVADO', detail: 'Este espaco esta arquivado.' },
      }),
    );
    fixture.componentInstance.formulario.patchValue({ titulo: 'Pagar luz' });

    await fixture.componentInstance.criar();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Este espaco esta arquivado.');
  });
});
