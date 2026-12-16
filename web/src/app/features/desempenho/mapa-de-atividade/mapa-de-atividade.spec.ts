import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MapaDeAtividade } from './mapa-de-atividade';

describe('MapaDeAtividade', () => {
  let fixture: ComponentFixture<MapaDeAtividade>;
  function criar(): void {
    fixture = TestBed.createComponent(MapaDeAtividade);
    const dias = Array.from({ length: 84 }, (_, indice) => ({ data: `2026-${String(10 + Math.floor(indice / 28)).padStart(2, '0')}-${String((indice % 28) + 1).padStart(2, '0')}`, semana: indice % 7, minutosRegistrados: indice === 3 ? 60 : 0, minutosDeReuniao: 0, entregas: indice === 4 ? [{}] : [] }));
    fixture.componentRef.setInput('dias', dias as never); fixture.componentRef.setInput('inicioDoPeriodo', dias[0]!.data); fixture.componentRef.setInput('hoje', dias[3]!.data); fixture.componentRef.setInput('pessoal', true); fixture.componentRef.setInput('janela', { indice: 11, inicio: dias[1]!.data, fim: dias[7]!.data, atual: true, curto: 'Esta', longo: 'Hoje' }); fixture.detectChanges();
  }
  beforeEach(() => { TestBed.configureTestingModule({ imports: [MapaDeAtividade] }); criar(); });
  afterEach(() => TestBed.resetTestingModule());
  it('começa na segunda-feira anterior ao primeiro dia', () => expect(fixture.componentInstance.celulas()[0]?.data).toBe('2026-09-28'));
  it('calcula níveis de n0 a n4', () => expect(new Set(fixture.componentInstance.celulas().map((celula) => celula.nivel))).toContain(4));
  it('marca os dias da janela como selecionados', () => expect(fixture.nativeElement.querySelectorAll('.mp.sel')).toHaveLength(7));
  it('marca o dia de hoje', () => expect(fixture.nativeElement.querySelectorAll('.mp.hoje')).toHaveLength(1));
  it('deixa células fora do período invisíveis', () => expect(fixture.nativeElement.querySelectorAll('.mp-v').length).toBeGreaterThan(0));
  it('expõe a descrição com a contagem', () => { const celula = fixture.componentInstance.celulas().find((item) => !item.fora)!; expect(fixture.componentInstance.texto(celula)).toContain('concluídas'); expect(fixture.nativeElement.querySelector('[role="img"]')?.getAttribute('aria-label')).toContain('alguma atividade concluída'); });
  it('mostra o título, os dias e a legenda do mapa do período', () => { expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Mapa de atividade conclusões por dia'); expect(fixture.nativeElement.querySelectorAll('.mp-d')).toHaveLength(7); expect(fixture.nativeElement.querySelector('.sub')?.textContent).toContain('de 84 dias'); });
});
