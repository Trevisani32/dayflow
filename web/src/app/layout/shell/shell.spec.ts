import { ComponentRef, ViewContainerRef, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogState } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AparenciaService } from '../../core/aparencia/aparencia.service';
import { AuthService } from '../../core/auth/auth.service';
import { BuscaRapidaService } from '../../core/busca/busca-rapida.service';
import { EspacosService } from '../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { Criacao } from '../criar/criacao';
import { ComplementoDoShell } from '../complemento/complemento-do-shell';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Shell } from './shell';

describe('Shell', () => {
  const abrir = vi.fn(() => ({ afterClosed: () => of(undefined) }));
  const fechados = new Subject<void>();
  const dialogo = {
    openDialogs: [] as { getState: () => MatDialogState }[],
    open: abrir,
    afterAllClosed: fechados,
  };
  const snackbar = { open: vi.fn() };
  const aviso = { mostrar: vi.fn() };
  const busca = { abrir: vi.fn(), fechar: vi.fn() };
  const criacao = { abrir: vi.fn() };
  let fixture: ComponentFixture<Shell>;

  function comCarregadorDePaleta(componente: Shell): { carregarPaleta: () => Promise<unknown> } {
    return componente as unknown as { carregarPaleta: () => Promise<unknown> };
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        provideRouter([]),
        { provide: MatDialog, useValue: dialogo },
        { provide: MatSnackBar, useValue: snackbar },
        { provide: BuscaRapidaService, useValue: busca },
        { provide: AvisoRapido, useValue: aviso },
        { provide: AuthService, useValue: { usuario: signal(null), sair: () => of(undefined) } },
        { provide: AparenciaService, useValue: { alternarTema: vi.fn() } },
        {
          provide: EspacosService,
          useValue: { estado: signal('vazio'), trabalhosAtivos: signal([]) },
        },
        {
          provide: SelecaoDeEspaco,
          useValue: { selecao: signal({ tipo: 'tudo' }), selecionar: vi.fn() },
        },
        { provide: Criacao, useValue: criacao },
      ],
    });
    fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    dialogo.openDialogs.length = 0;
    vi.clearAllMocks();
  });

  it('abre a busca com Ctrl+K', async () => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }),
    );
    await vi.waitFor(() => expect(abrir).toHaveBeenCalledOnce());
    expect(busca.abrir).toHaveBeenCalledOnce();
    expect(abrir).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        width: 'min(620px, calc(100vw - 2rem))',
        maxWidth: 'calc(100vw - 2rem)',
      }),
    );
  });

  it('abre com / fora de um campo', async () => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    await vi.waitFor(() => expect(abrir).toHaveBeenCalledOnce());
  });

  it('não abre com / dentro de input', () => {
    const campo = document.createElement('input');
    fixture.nativeElement.append(campo);
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    expect(abrir).not.toHaveBeenCalled();
  });

  it('abre a busca com Ctrl+K enquanto há um aviso aberto', async () => {
    TestBed.inject(MatSnackBar).open('Atividade criada no quadro.');

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }),
    );

    await vi.waitFor(() => expect(abrir).toHaveBeenCalledOnce());
    expect(snackbar.open).toHaveBeenCalledWith('Atividade criada no quadro.');
  });

  it('não abre a busca quando há um diálogo aberto', () => {
    dialogo.openDialogs.push({ getState: () => MatDialogState.OPEN });

    fixture.componentInstance.abrirBusca();

    expect(busca.abrir).not.toHaveBeenCalled();
    expect(abrir).not.toHaveBeenCalled();
  });

  it('abre a busca depois que o diálogo em fechamento termina', async () => {
    dialogo.openDialogs.push({ getState: () => MatDialogState.CLOSING });

    void fixture.componentInstance.abrirBusca();

    expect(abrir).not.toHaveBeenCalled();
    dialogo.openDialogs.length = 0;
    fechados.next();

    await vi.waitFor(() => expect(abrir).toHaveBeenCalledOnce());
    expect(busca.abrir).toHaveBeenCalledOnce();
  });

  it('abre a Paleta uma vez para duas chamadas enquanto ela carrega', async () => {
    let resolver: (paleta: unknown) => void;
    const carregamento = new Promise<unknown>((resolve) => {
      resolver = resolve;
    });
    const componente = fixture.componentInstance;
    const carregarPaleta = vi
      .spyOn(comCarregadorDePaleta(componente), 'carregarPaleta')
      .mockReturnValue(carregamento);

    const primeira = componente.abrirBusca();
    const segunda = componente.abrirBusca();
    resolver!(class PaletaFalsa {});
    await Promise.all([primeira, segunda]);

    expect(carregarPaleta).toHaveBeenCalledOnce();
    expect(abrir).toHaveBeenCalledOnce();
  });

  it('fecha a busca se outro diálogo abre enquanto a Paleta carrega', async () => {
    let resolver: (paleta: unknown) => void;
    const carregamento = new Promise<unknown>((resolve) => {
      resolver = resolve;
    });
    const componente = fixture.componentInstance;
    vi.spyOn(comCarregadorDePaleta(componente), 'carregarPaleta').mockReturnValue(carregamento);

    const abertura = componente.abrirBusca();
    dialogo.openDialogs.push({ getState: () => MatDialogState.OPEN });
    resolver!(class PaletaFalsa {});
    await abertura;

    expect(abrir).not.toHaveBeenCalled();
    expect(busca.fechar).toHaveBeenCalledOnce();
  });

  it('avisa, fecha e permite tentar novamente se a Paleta não carrega', async () => {
    const componente = fixture.componentInstance;
    const carregarPaleta = vi
      .spyOn(comCarregadorDePaleta(componente), 'carregarPaleta')
      .mockRejectedValueOnce(new Error('falha'))
      .mockResolvedValueOnce(class PaletaFalsa {});

    await componente.abrirBusca();
    await componente.abrirBusca();

    expect(aviso.mostrar).toHaveBeenCalledWith(
      'Não foi possível abrir a busca. Recarregue a página e tente de novo.',
    );
    expect(busca.fechar).toHaveBeenCalled();
    expect(carregarPaleta).toHaveBeenCalledTimes(2);
    expect(abrir).toHaveBeenCalledOnce();
  });

  it('abre Criar pelo botao flutuante com o rótulo do item novo', () => {
    (fixture.nativeElement.querySelector('.fab') as HTMLButtonElement).click();

    expect((fixture.nativeElement.querySelector('.fab') as HTMLButtonElement).getAttribute('aria-label')).toBe('Novo item');
    expect(criacao.abrir).toHaveBeenCalledOnce();
  });
  it('cria a pílula no contêiner do Shell depois da renderização', async () => {
    const componente = fixture.componentInstance as unknown as {
      contenedor: ViewContainerRef;
      criarPilula: () => Promise<void>;
    };
    const criar = vi.spyOn(componente.contenedor, 'createComponent').mockReturnValue({} as ComponentRef<unknown>);

    await componente.criarPilula();

    expect(criar).toHaveBeenCalledWith(ComplementoDoShell);
  });

  it('não cria a pílula se o Shell é destruído antes de o import terminar', async () => {
    const componente = fixture.componentInstance as unknown as {
      contenedor: ViewContainerRef;
      criarPilula: () => Promise<void>;
    };
    const criar = vi.spyOn(componente.contenedor, 'createComponent').mockReturnValue({} as ComponentRef<unknown>);

    const criacaoDaPilula = componente.criarPilula();
    fixture.destroy();
    await criacaoDaPilula;

    expect(criar).not.toHaveBeenCalledWith(ComplementoDoShell);
  });
});
