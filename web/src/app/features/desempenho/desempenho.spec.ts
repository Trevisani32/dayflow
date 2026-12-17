import { Component, input, output, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DesempenhoService } from '../../core/desempenho/desempenho.service';
import { EspacosService } from '../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { PaineisDeTempo } from '../tempo/paineis-de-tempo';
import { PainelDoItem } from './painel-do-item/painel-do-item';
import { DesempenhoTela } from './desempenho';

@Component({ selector: 'app-painel-do-item', template: '' })
class PainelDoItemDeTeste {
  readonly espaco = input.required<unknown>();
  readonly pessoal = input.required<boolean>();
  readonly periodo = input.required<unknown>();
  readonly semana = input.required<number | null>();
  readonly escolherSemana = output<number | null>();
  readonly abrirItem = output<number>();
}

describe('DesempenhoTela', () => {
  const pessoal = { id: 1, tipo: 'PESSOAL' as const, nome: 'Pessoal', cor: '#111', arquivado: false };
  const trabalho = { id: 2, tipo: 'TRABALHO' as const, nome: 'Projeto', cor: '#222', arquivado: false };
  const arquivado = { id: 3, tipo: 'TRABALHO' as const, nome: 'Antigo', cor: '#333', arquivado: true };
  const espacoPessoal = signal<typeof pessoal | null>(pessoal);
  const trabalhos = signal<readonly typeof trabalho[]>([trabalho]);
  const selecao = signal<{ tipo: 'pessoal' | 'trabalho' | 'trabalhos'; id?: number }>({ tipo: 'pessoal' });
  const estado = signal<'vazio' | 'carregando' | 'pronto' | 'erro'>('pronto');
  const acompanhar = vi.fn();
  const soltar = vi.fn();
  const carregar = vi.fn();
  const abrirRegistro = vi.fn();
  let fixture: ComponentFixture<DesempenhoTela>;

  const resumo = (id: number) => {
    const horas = id === 1 ? 3.5 : 7;
    const concluidas = id === 1 ? 4 : 0;
    return { periodo: { horas, concluidas, noPrazo: id === 1 ? 3 : 0 }, semanas: [1, 2, 3, 4].map((indice) => ({ indice, horas: horas * indice, concluidas: concluidas ? indice : 0 })) };
  };

  function criar(): void {
    TestBed.configureTestingModule({
      imports: [DesempenhoTela],
      providers: [
        { provide: DesempenhoService, useValue: { estado, dados: signal(null), acompanhar, soltar, carregar, resumo } },
        { provide: EspacosService, useValue: { pessoal: espacoPessoal, trabalhosAtivos: trabalhos, espacos: signal([pessoal, trabalho, arquivado]) } },
        { provide: SelecaoDeEspaco, useValue: { selecao } },
        { provide: PaineisDeTempo, useValue: { abrirRegistro } },
      ],
    }).overrideComponent(DesempenhoTela, { remove: { imports: [PainelDoItem] }, add: { imports: [PainelDoItemDeTeste] } });
    fixture = TestBed.createComponent(DesempenhoTela);
    fixture.detectChanges();
    TestBed.tick(); fixture.detectChanges();
  }

  beforeEach(() => {
    acompanhar.mockReset(); soltar.mockReset(); carregar.mockReset(); abrirRegistro.mockReset();
    espacoPessoal.set(pessoal); trabalhos.set([trabalho]); selecao.set({ tipo: 'pessoal' }); estado.set('pronto');
    criar();
  });

  it('abre o trabalho selecionado', () => {
    fixture.componentInstance.aberto.set(null); selecao.set({ tipo: 'trabalho', id: 2 }); TestBed.tick();

    expect(fixture.componentInstance.aberto()).toBe(2);
  });

  it('abre o primeiro trabalho quando a seleção é Trabalhos', () => {
    fixture.componentInstance.aberto.set(null); selecao.set({ tipo: 'trabalhos' }); TestBed.tick();

    expect(fixture.componentInstance.aberto()).toBe(2);
  });

  it('abre Pessoal como item inicial sem seleção de trabalho', () => {
    expect(fixture.componentInstance.aberto()).toBe(1);
  });

  it('mostra cartões de Pessoal e do trabalho ativo com seus resumos', () => {
    const texto = fixture.nativeElement.textContent;

    expect(texto).toContain('Pessoal');
    expect(texto).toContain('Projeto');
    expect(texto).toContain('4 concluídas');
    expect(texto).toContain('7 h registradas');
  });

  it('mostra o subtítulo próprio de cada cartão e uma barra por semana no spark', () => {
    const cartoes = fixture.nativeElement.querySelectorAll('.item-des') as NodeListOf<HTMLElement>;

    expect(cartoes[0]?.querySelector('.id-sub')?.textContent).toContain('75% no prazo · 3,5 h de tempo');
    expect(cartoes[1]?.querySelector('.id-sub')?.textContent).toContain('0 entregas · — no prazo');
    expect(cartoes[0]?.querySelectorAll('.spark rect')).toHaveLength(4);
    expect(cartoes[0]?.querySelector('.spark rect:last-child')?.getAttribute('height')).not.toBe(cartoes[0]?.querySelector('.spark rect')?.getAttribute('height'));
  });

  it('não mostra cartão de trabalho arquivado', () => {
    expect(fixture.nativeElement.textContent).not.toContain('Antigo');
  });

  it('limpa a semana ao trocar o período', () => {
    fixture.componentInstance.semana.set(10);

    fixture.componentInstance.mudarPeriodo(12);

    expect(fixture.componentInstance.periodo()).toBe(12);
    expect(fixture.componentInstance.semana()).toBeNull();
  });

  it('limpa a semana e anima ao trocar de item', () => {
    vi.useFakeTimers(); fixture.componentInstance.semana.set(10);

    fixture.componentInstance.abrir(2);

    expect(fixture.componentInstance.semana()).toBeNull();
    expect(fixture.componentInstance.animar()).toBe(true);
    vi.advanceTimersByTime(450);
    expect(fixture.componentInstance.animar()).toBe(false);
    vi.useRealTimers();
  });

  it('não altera a tela ao clicar no item já aberto', () => {
    fixture.componentInstance.semana.set(10);

    fixture.componentInstance.abrir(1);

    expect(fixture.componentInstance.semana()).toBe(10);
    expect(fixture.componentInstance.animar()).toBe(false);
  });

  it('entrega a semana escolhida ao painel do item', () => {
    fixture.componentInstance.semana.set(9); fixture.detectChanges();
    const painel = fixture.debugElement.query(By.directive(PainelDoItemDeTeste)).componentInstance as PainelDoItemDeTeste;

    expect(painel.semana()).toBe(9);
  });

  it('abre Registrar tempo no espaço do item aberto', () => {
    fixture.componentInstance.abrir(2);

    fixture.componentInstance.registrarTempo();

    expect(abrirRegistro).toHaveBeenCalledWith({ espacoId: 2 });
  });

  it('mostra carregamento sem dados', () => {
    estado.set('carregando'); fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Carregando o desempenho…');
  });

  it('mostra o erro e permite tentar de novo', () => {
    estado.set('erro'); fixture.detectChanges();
    const botao = [...fixture.nativeElement.querySelectorAll('button')].find((item: HTMLButtonElement) => item.textContent?.includes('Tentar de novo')) as HTMLButtonElement;

    botao.click();

    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar o desempenho.');
    expect(carregar).toHaveBeenCalledOnce();
  });
});
