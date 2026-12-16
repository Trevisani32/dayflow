import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { EspacosService } from '../../core/espacos/espacos.service';
import { GrupoDaAgenda, ItemDoCalendario } from '../../core/calendario/itens-do-calendario';
import { Agenda } from './agenda';

function item(parcial: Partial<ItemDoCalendario> = {}): ItemDoCalendario {
  return { chave: 'evento:1:2030-05-10', tipo: 'evento', id: 1, espacoId: 1, titulo: 'Reunião', data: '2030-05-10', hora: '09:00', fim: '10:00', local: 'Sala', repeticao: 'SEMANAL', ...parcial };
}
describe('Agenda', () => {
  let fixture: ComponentFixture<Agenda>;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Agenda], providers: [{ provide: EspacosService, useValue: { espacos: signal([{ id: 1, nome: 'Pessoal', cor: '#123456', tipo: 'PESSOAL', arquivado: false }]) } }] });
    fixture = TestBed.createComponent(Agenda);
  });
  function mostrar(grupos: readonly GrupoDaAgenda[] = [{ chave: '2030-05-10', titulo: 'hoje', itens: [item()] }]) { fixture.componentRef.setInput('grupos', grupos); fixture.detectChanges(); }
  it('mostra h3 apenas quando o grupo tem título', () => { mostrar([{ chave: 'd', titulo: null, itens: [item()] }]); expect(fixture.nativeElement.querySelectorAll('h3')).toHaveLength(0); });
  it('mostra Dia todo com pq', () => { mostrar([{ chave: 'd', titulo: 'hoje', itens: [item({ hora: null })] }]); expect(fixture.nativeElement.querySelector('.h.pq')?.textContent).toContain('Dia todo'); });
  it('mostra hora de evento sem pq', () => { mostrar(); expect(fixture.nativeElement.querySelector('.h')?.classList.contains('pq')).toBe(false); expect(fixture.nativeElement.querySelector('.h')?.textContent).toContain('09:00'); });
  it('mostra Prazo com pq', () => { mostrar([{ chave: 'd', titulo: 'hoje', itens: [item({ tipo: 'prazo', chave: 'prazo:1' })] }]); expect(fixture.nativeElement.querySelector('.h.pq')?.textContent).toContain('Prazo'); });
  it('mostra Meta com pq', () => { mostrar([{ chave: 'd', titulo: 'hoje', itens: [item({ tipo: 'meta', chave: 'meta:1', hora: null })] }]); expect(fixture.nativeElement.querySelector('.h.pq')?.textContent).toContain('Meta'); });
  it('mostra Conta com o valor e o pagamento', () => { mostrar([{ chave: 'd', titulo: 'hoje', itens: [item({ tipo: 'conta', chave: 'conta:7:2030-05', hora: null, valor: 2100, paga: true })] }]); expect(fixture.nativeElement.querySelector('.h.pq')?.textContent).toContain('Conta'); expect(fixture.nativeElement.querySelector('.meta')?.textContent).toContain('R$ 2.100,00, paga'); });
  it('mostra todos os detalhes na meta', () => { mostrar(); expect(fixture.nativeElement.querySelector('.meta')?.textContent).toContain('Pessoalaté 10:00Salatoda semana'); });
  it('usa a cor do espaço', () => { mostrar(); expect((fixture.nativeElement.querySelector('.ev') as HTMLElement).style.getPropertyValue('--c')).toBe('#123456'); });
  it('emite o item ao clicar', () => { mostrar(); let recebido: ItemDoCalendario | null = null; fixture.componentInstance.escolher.subscribe((valor) => recebido = valor); (fixture.nativeElement.querySelector('.ev') as HTMLButtonElement).click(); expect((recebido as ItemDoCalendario | null)?.id).toBe(1); });
});
