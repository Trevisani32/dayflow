import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AparelhoDePush } from '../../../core/lembretes/aparelho-de-push';
import type { ConfiguracaoDosLembretes, EstadoDoAparelho } from '../../../core/lembretes/lembretes';
import { PREFERENCIAS_PADRAO } from '../../../core/lembretes/lembretes';
import { LembretesService } from '../../../core/lembretes/lembretes.service';
import { BlocoDeNotificacoes } from './notificacoes';

function dados(parcial: Partial<ConfiguracaoDosLembretes> = {}): ConfiguracaoDosLembretes {
  return { chavePublica: 'B'.repeat(87), preferencias: { ...PREFERENCIAS_PADRAO }, aparelhos: 0, ...parcial };
}

describe('BlocoDeNotificacoes', () => {
  const configuracao = signal<ConfiguracaoDosLembretes | null>(null);
  const erro = signal(false);
  const estado = signal<EstadoDoAparelho>('carregando');
  const enviando = signal(false);
  const servico = { configuracao, erro, carregar: vi.fn(), mudar: vi.fn() };
  const aparelho = { estado, enviando, avaliar: vi.fn(), ativar: vi.fn(), desativar: vi.fn(), testar: vi.fn() };
  let fixture: ComponentFixture<BlocoDeNotificacoes>;

  beforeEach(() => {
    configuracao.set(null);
    erro.set(false);
    estado.set('carregando');
    enviando.set(false);
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [BlocoDeNotificacoes],
      providers: [
        { provide: LembretesService, useValue: servico },
        { provide: AparelhoDePush, useValue: aparelho },
      ],
    });
    fixture = TestBed.createComponent(BlocoDeNotificacoes);
  });

  afterEach(() => TestBed.resetTestingModule());

  function render(): void {
    fixture.detectChanges();
  }

  function texto(): string {
    return fixture.nativeElement.textContent as string;
  }

  it('mostra os textos exatos de cada estado e os botões compatíveis', () => {
    const esperados: Record<EstadoDoAparelho, string> = {
      carregando: 'Conferindo…',
      'instalar-no-iphone': 'No iPhone e no iPad, as notificações só funcionam com o DayFlow na tela de início.',
      'sem-suporte': 'Este navegador não recebe notificações.',
      'servidor-sem-chave': 'As notificações por push não estão configuradas neste servidor.',
      negado: 'As notificações estão bloqueadas para o DayFlow neste navegador.',
      instalando: 'O DayFlow ainda não terminou de instalar neste navegador.',
      ativado: 'Ativadas. Você recebe os lembretes aqui.',
      desativado: 'Desativadas.',
    };
    configuracao.set(dados());
    for (const [valor, mensagem] of Object.entries(esperados) as [EstadoDoAparelho, string][]) {
      estado.set(valor);
      render();
      expect(texto()).toContain(mensagem);
    }
    estado.set('desativado');
    render();
    expect(texto()).toContain('Ativar neste aparelho');
    estado.set('ativado');
    render();
    expect(texto()).toContain('Enviar um teste');
    expect(texto()).toContain('Desativar');
  });

  it('mostra instruções para iPhone, permissão bloqueada e worker instalando', () => {
    configuracao.set(dados());
    for (const valor of ['instalar-no-iphone', 'negado', 'instalando'] as const) {
      estado.set(valor);
      render();
      expect(fixture.nativeElement.querySelector('.sub')?.textContent).toBeTruthy();
    }
  });

  it('mostra nos selects numéricos os valores gravados já na primeira renderização', () => {
    configuracao.set(dados({
      preferencias: { ...PREFERENCIAS_PADRAO, eventosMinutos: 60, horaDosLembretes: 9, horaDoResumo: 6 },
    }));
    render();
    const valor = (rotulo: string) =>
      (fixture.nativeElement.querySelector(`select[aria-label="${rotulo}"]`) as HTMLSelectElement).value;
    expect(valor('Antecedência dos eventos')).toBe('60');
    expect(valor('Horário dos lembretes de data')).toBe('9');
    expect(valor('Horário do resumo do dia')).toBe('6');
  });

  it('manda o novo valor do checkbox de eventos', () => {
    configuracao.set(dados());
    render();
    const campo = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
    campo.checked = false;
    campo.dispatchEvent(new Event('change'));
    expect(servico.mudar).toHaveBeenCalledWith({ eventos: false });
  });

  it('envia a chave certa para cada checkbox de preferência', () => {
    configuracao.set(dados());
    render();
    const esperados = [
      { eventos: false },
      { atividades: false },
      { contas: false },
      { metas: false },
      { resumo: false },
    ];
    const campos = fixture.nativeElement.querySelectorAll('input[type="checkbox"]') as NodeListOf<HTMLInputElement>;

    campos.forEach((campo, indice) => {
      campo.checked = false;
      campo.dispatchEvent(new Event('change'));
      expect(servico.mudar).toHaveBeenNthCalledWith(indice + 1, esperados[indice]);
    });
  });

  it('desabilita a antecedência quando eventos está desligado', () => {
    configuracao.set(dados({ preferencias: { ...PREFERENCIAS_PADRAO, eventos: false } }));
    render();
    const campo = fixture.nativeElement.querySelector('[aria-label="Antecedência dos eventos"]') as HTMLSelectElement;
    expect(campo.disabled).toBe(true);
  });

  it('desabilita cada select pelo checkbox de que depende', () => {
    const dependencias: readonly [keyof typeof PREFERENCIAS_PADRAO, string][] = [
      ['eventos', 'Antecedência dos eventos'],
      ['atividades', 'Quando avisar dos prazos das atividades'],
      ['contas', 'Quando avisar das contas'],
      ['metas', 'Quando avisar dos prazos das metas'],
      ['resumo', 'Horário do resumo do dia'],
    ];
    for (const [chave, rotulo] of dependencias) {
      configuracao.set(dados({ preferencias: { ...PREFERENCIAS_PADRAO, [chave]: false } }));
      render();
      expect((fixture.nativeElement.querySelector(`[aria-label="${rotulo}"]`) as HTMLSelectElement).disabled).toBe(true);
    }
  });

  it('oferece as dezoito horas de 05:00 a 22:00', () => {
    configuracao.set(dados());
    render();
    const campo = fixture.nativeElement.querySelector('[aria-label="Horário do resumo do dia"]') as HTMLSelectElement;
    expect([...campo.options].map((item) => item.text)).toEqual(
      Array.from({ length: 18 }, (_, indice) => `${String(indice + 5).padStart(2, '0')}:00`),
    );
  });

  it('pluraliza aparelhos inscritos e omite a contagem em zero', () => {
    configuracao.set(dados({ aparelhos: 0 }));
    render();
    expect(texto()).not.toContain('inscrito');
    configuracao.set(dados({ aparelhos: 1 }));
    render();
    expect(texto()).toContain('1 aparelho inscrito.');
    configuracao.set(dados({ aparelhos: 2 }));
    render();
    expect(texto()).toContain('2 aparelhos inscritos.');
  });

  it('troca o formulário pelo alerta e permite tentar de novo no erro inicial', () => {
    erro.set(true);
    render();
    expect(fixture.nativeElement.querySelector('app-alerta')).not.toBeNull();
    expect(texto()).toContain('Não foi possível carregar as notificações.');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(servico.carregar).toHaveBeenCalledTimes(2);
  });

  it('desabilita campos antes do L1 e sem chave pública', () => {
    render();
    expect((fixture.nativeElement.querySelector('input') as HTMLInputElement).disabled).toBe(true);
    configuracao.set(dados({ chavePublica: null }));
    render();
    expect(
      [...fixture.nativeElement.querySelectorAll('input, select')].every((campo: HTMLInputElement | HTMLSelectElement) => campo.disabled),
    ).toBe(true);
  });

  it('mantém o formulário quando há erro com configuração já carregada', () => {
    configuracao.set(dados());
    erro.set(true);
    render();

    expect(fixture.nativeElement.querySelector('app-alerta')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('input[type="checkbox"]')).toHaveLength(5);
  });

  it('avalia uma vez quando a configuração chega', () => {
    render();
    expect(aparelho.avaliar).not.toHaveBeenCalled();
    configuracao.set(dados());
    render();
    expect(aparelho.avaliar).toHaveBeenCalledOnce();
  });

  it('não avalia de novo ao mudar uma preferência', () => {
    configuracao.set(dados());
    render();
    aparelho.avaliar.mockClear();
    configuracao.set(dados({ preferencias: { ...PREFERENCIAS_PADRAO, resumo: false } }));
    render();
    expect(aparelho.avaliar).not.toHaveBeenCalled();
  });

  it('não avalia de novo quando apenas o contador é relido', () => {
    configuracao.set(dados({ aparelhos: 1 }));
    render();
    aparelho.avaliar.mockClear();
    configuracao.set(dados({ aparelhos: 2 }));
    render();
    expect(aparelho.avaliar).not.toHaveBeenCalled();
  });

  it('avalia uma vez se a configuração já existe na criação', () => {
    configuracao.set(dados());
    render();
    expect(aparelho.avaliar).toHaveBeenCalledOnce();
  });

  it('avalia uma vez depois do primeiro erro e da carga bem-sucedida', () => {
    erro.set(true);
    render();
    configuracao.set(dados());
    erro.set(false);
    render();
    expect(aparelho.avaliar).toHaveBeenCalledOnce();
  });

  it('não volta uma configuração já presente para nula ao carregar', () => {
    configuracao.set(dados());
    render();
    expect(configuracao()).not.toBeNull();
    expect(servico.carregar).toHaveBeenCalledOnce();
  });

  it('foca o título da seção', () => {
    configuracao.set(dados());
    render();
    const titulo = fixture.nativeElement.querySelector('#notif-t') as HTMLElement;
    Object.defineProperty(titulo, 'scrollIntoView', { configurable: true, value: vi.fn() });
    fixture.componentInstance.focarTitulo();
    expect(titulo.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    expect(document.activeElement).toBe(titulo);
  });

  it('envia selects nativos para as preferências correspondentes', () => {
    configuracao.set(dados());
    render();
    const antecedencia = fixture.nativeElement.querySelector('[aria-label="Antecedência dos eventos"]') as HTMLSelectElement;
    antecedencia.value = '60';
    antecedencia.dispatchEvent(new Event('change'));
    const resumo = fixture.nativeElement.querySelector('[aria-label="Horário do resumo do dia"]') as HTMLSelectElement;
    resumo.value = '6';
    resumo.dispatchEvent(new Event('change'));
    expect(servico.mudar).toHaveBeenCalledWith({ eventosMinutos: 60 });
    expect(servico.mudar).toHaveBeenCalledWith({ horaDoResumo: 6 });
  });

  it('envia a chave certa para cada select de antecedência e horário', () => {
    configuracao.set(dados());
    render();
    const campos: readonly [string, string, object][] = [
      ['Antecedência dos eventos', '60', { eventosMinutos: 60 }],
      ['Quando avisar dos prazos das atividades', 'NA_VESPERA', { atividadesQuando: 'NA_VESPERA' }],
      ['Quando avisar das contas', 'NA_VESPERA', { contasQuando: 'NA_VESPERA' }],
      ['Quando avisar dos prazos das metas', 'NA_VESPERA', { metasQuando: 'NA_VESPERA' }],
      ['Horário dos lembretes de data', '6', { horaDosLembretes: 6 }],
      ['Horário do resumo do dia', '7', { horaDoResumo: 7 }],
    ];

    campos.forEach(([rotulo, valor, esperado], indice) => {
      const campo = fixture.nativeElement.querySelector(`[aria-label="${rotulo}"]`) as HTMLSelectElement;
      campo.value = valor;
      campo.dispatchEvent(new Event('change'));
      expect(servico.mudar).toHaveBeenNthCalledWith(indice + 1, esperado);
    });
  });

  it('não mostra botão de ativar em estados intermediários', () => {
    configuracao.set(dados());
    estado.set('instalar-no-iphone');
    render();
    expect(texto()).not.toContain('Ativar neste aparelho');
  });

  it('mantém os botões desabilitados enquanto uma ação está em andamento', () => {
    configuracao.set(dados());
    estado.set('ativado');
    enviando.set(true);
    render();
    expect([...fixture.nativeElement.querySelectorAll('button')].every((item: HTMLButtonElement) => item.disabled)).toBe(true);
  });
});
