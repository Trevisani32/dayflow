import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { Espaco, PALETA_DE_TRABALHOS } from '../../core/espacos/espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { FinancasService } from '../../core/financas/financas.service';
import { AparelhoDePush } from '../../core/lembretes/aparelho-de-push';
import { LembretesService } from '../../core/lembretes/lembretes.service';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { DADOS_DO_PAINEL, PainelLateral } from '../../shared/painel/painel';
import { Configuracao } from './configuracao';
import { TrabalhoPainel } from './paineis/trabalho/trabalho';
import { TrocarSenhaPainel } from './paineis/trocar-senha/trocar-senha';
import { PaineisDeFinancas } from '../financas/paineis-de-financas';

describe('Configuração', () => {
  const espacos = signal<readonly Espaco[]>([]);
  const usuario = signal({ id: 1, nome: 'Dono', email: 'dono@dayflow.local' });
  const alvo = signal<string | null>(null);
  const secao = signal<string | null>(null);
  const parametrosDaQuery = new BehaviorSubject(convertToParamMap({}));
  const abrir = vi.fn(() => ({ afterClosed: () => of(false) }));
  const fechar = vi.fn();
  let http: HttpTestingController;

  beforeEach(() => {
    espacos.set([
      { id: 1, tipo: 'PESSOAL', nome: 'Pessoal', cor: '#7c5cff', arquivado: false },
      { id: 2, tipo: 'TRABALHO', nome: 'Loja', cor: PALETA_DE_TRABALHOS[0].cor, arquivado: false },
    ]);
    usuario.set({ id: 1, nome: 'Dono', email: 'dono@dayflow.local' });
    alvo.set(null);
    secao.set(null);
    parametrosDaQuery.next(convertToParamMap({}));
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [Configuracao, TrabalhoPainel, TrocarSenhaPainel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { usuario, sair: () => of(undefined) } },
        { provide: AvisoRapido, useValue: { mostrar: vi.fn() } },
        {
          provide: EspacosService,
          useValue: {
            espacos,
            pessoal: computed(() => espacos().find((item) => item.tipo === 'PESSOAL') ?? null),
            trabalhosAtivos: computed(() =>
              espacos().filter((item) => item.tipo === 'TRABALHO' && !item.arquivado),
            ),
            trabalhosArquivados: computed(() =>
              espacos().filter((item) => item.tipo === 'TRABALHO' && item.arquivado),
            ),
            criarTrabalho: vi.fn(),
            editarTrabalho: vi.fn(),
            arquivar: vi.fn(),
            reativar: vi.fn(),
          },
        },
        { provide: PainelLateral, useValue: { abrir } },
        {
          provide: Router,
          useValue: {
            navigate: vi.fn().mockResolvedValue(true),
            navigateByUrl: vi.fn().mockResolvedValue(true),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: (nome: string) =>
                  nome === 'painel' ? alvo() : nome === 'secao' ? secao() : null,
              },
            },
            queryParamMap: parametrosDaQuery,
          },
        },
        { provide: DADOS_DO_PAINEL, useValue: { espaco: null } },
        { provide: MatDialogRef, useValue: { close: fechar } },
        {
          provide: FinancasService,
          useValue: {
            categorias: signal([]),
            estadoDasCategorias: signal('pronto'),
            carregarCategorias: vi.fn(),
          },
        },
        { provide: PaineisDeFinancas, useValue: { abrirCategoria: vi.fn() } },
        {
          provide: LembretesService,
          useValue: { configuracao: signal(null), erro: signal(false), carregar: vi.fn(), mudar: vi.fn() },
        },
        { provide: AparelhoDePush, useValue: { estado: signal('carregando'), enviando: signal(false), avaliar: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function abrirTela(): ComponentFixture<Configuracao> {
    const fixture = TestBed.createComponent(Configuracao);
    fixture.detectChanges();
    return fixture;
  }

  function preencher(fixture: ComponentFixture<unknown>, seletor: string, valor: string) {
    const campo = fixture.nativeElement.querySelector(seletor) as HTMLInputElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function esperaCampoComErro(
    fixture: ComponentFixture<unknown>,
    seletor: string,
    idDoErro: string,
  ) {
    const campo = fixture.nativeElement.querySelector(seletor) as HTMLInputElement;
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.getAttribute('aria-describedby')).toBe(idDoErro);
    expect(fixture.nativeElement.querySelector(`#${idDoErro}`)).not.toBeNull();
  }

  it('mostra Minha conta com nome e e-mail sem fazer pedido HTTP', () => {
    const fixture = abrirTela();
    expect(fixture.nativeElement.textContent).toContain('Minha conta');
    expect(fixture.nativeElement.textContent).toContain('Dono');
    expect(fixture.nativeElement.textContent).toContain('dono@dayflow.local');
    expect(http.match(() => true)).toHaveLength(0);
  });

  it('deixa trabalhos arquivados dentro de details', () => {
    espacos.set([
      ...espacos(),
      { id: 3, tipo: 'TRABALHO', nome: 'Arquivo', cor: '#2f80ed', arquivado: true },
    ]);
    const fixture = abrirTela();
    const detalhes = fixture.nativeElement.querySelector('details.arq') as HTMLDetailsElement;
    expect(detalhes.querySelector('summary')?.textContent).toContain('Trabalhos arquivados (1)');
    expect(detalhes.textContent).toContain('Arquivo');
  });

  it('pré-seleciona a primeira cor de trabalho livre no painel', () => {
    abrirTela();
    const painel = TestBed.createComponent(TrabalhoPainel);
    painel.detectChanges();
    const escolhida = painel.nativeElement.querySelector(
      'input[type="radio"]:checked',
    ) as HTMLInputElement;
    expect(escolhida.checked).toBe(true);
    expect(painel.componentInstance.formulario.controls.cor.value).toBe(PALETA_DE_TRABALHOS[1].cor);
  });

  it('recusa nome de trabalho vazio no painel', () => {
    abrirTela();
    const painel = TestBed.createComponent(TrabalhoPainel);
    painel.detectChanges();
    (painel.nativeElement.querySelector('button.btn') as HTMLButtonElement).click();
    painel.detectChanges();
    expect(painel.nativeElement.textContent).toContain('Dê um nome ao trabalho.');
  });

  it('recusa nome de trabalho repetido mesmo com acento diferente', () => {
    abrirTela();
    const painel = TestBed.createComponent(TrabalhoPainel);
    painel.detectChanges();
    preencher(painel, '#nome-trabalho', 'Lója');
    (painel.nativeElement.querySelector('button.btn') as HTMLButtonElement).click();
    painel.detectChanges();
    expect(painel.nativeElement.textContent).toContain('Já existe um espaço chamado Lója.');
    esperaCampoComErro(painel, '#nome-trabalho', 'erro-nome-trabalho');
  });

  it('abre o painel de novo trabalho pela query string', () => {
    alvo.set('novo-trabalho');
    abrirTela();
    expect(abrir).toHaveBeenCalledWith(TrabalhoPainel, { espaco: null });
  });

  it('liga os erros de troca de senha aos campos inválidos', () => {
    abrirTela();
    const painel = TestBed.createComponent(TrocarSenhaPainel);
    painel.detectChanges();
    (painel.nativeElement.querySelector('button.btn') as HTMLButtonElement).click();
    painel.detectChanges();

    esperaCampoComErro(painel, '#senha-atual', 'erro-senha-atual');
    esperaCampoComErro(painel, '#nova-senha', 'erro-nova-senha');
    esperaCampoComErro(painel, '#confirmacao', 'erro-confirmacao');
  });
  it('mostra o bloco das categorias depois dos espaços', () => {
    const texto = abrirTela().nativeElement.textContent as string;
    expect(texto.indexOf('Seus espaços')).toBeLessThan(texto.indexOf('Categorias das finanças'));
  });
  it('mostra o bloco de notificações entre os espaços e as categorias', () => {
    const texto = abrirTela().nativeElement.textContent as string;
    expect(texto.indexOf('Seus espaços')).toBeLessThan(texto.indexOf('Notificações'));
    expect(texto.indexOf('Notificações')).toBeLessThan(texto.indexOf('Categorias das finanças'));
  });
  it('foca as categorias da query e limpa o parâmetro', async () => {
    parametrosDaQuery.next(convertToParamMap({ secao: 'categorias' }));
    const fixture = abrirTela();
    await fixture.whenStable();
    await new Promise((fim) => setTimeout(fim));
    expect(document.activeElement?.id).toBe('cats-t');
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { secao: null } }),
    );
  });
  it('só foca as categorias depois que a limpeza da URL termina', async () => {
    let terminar!: (valor: boolean) => void;
    vi.mocked(TestBed.inject(Router).navigate).mockReturnValueOnce(
      new Promise<boolean>((fim) => (terminar = fim)),
    );
    parametrosDaQuery.next(convertToParamMap({ secao: 'categorias' }));
    const fixture = abrirTela();
    fixture.detectChanges();
    await new Promise((fim) => setTimeout(fim));
    expect(document.activeElement?.id).not.toBe('cats-t');
    terminar(true);
    await new Promise((fim) => setTimeout(fim));
    expect(document.activeElement?.id).toBe('cats-t');
  });
  it('reage à seção categorias recebida enquanto a configuração está aberta', async () => {
    const fixture = abrirTela();
    parametrosDaQuery.next(convertToParamMap({ secao: 'categorias' }));
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((fim) => setTimeout(fim));
    expect(document.activeElement?.id).toBe('cats-t');
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { secao: null } }),
    );
  });
  it('foca notificações da query e limpa o parâmetro', async () => {
    parametrosDaQuery.next(convertToParamMap({ secao: 'notificacoes' }));
    const fixture = abrirTela();
    await fixture.whenStable();
    await new Promise((fim) => setTimeout(fim));
    expect(document.activeElement?.id).toBe('notif-t');
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { secao: null } }),
    );
  });
});
