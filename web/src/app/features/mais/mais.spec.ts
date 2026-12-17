import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { IC } from '../../shared/icone/icones';
import { NAVEGACAO } from '../../layout/navegacao';
import { MaisTela } from './mais';

describe('MaisTela', () => {
  it('mostra Desempenho primeiro e os destinos na ordem', () => { TestBed.configureTestingModule({ imports: [MaisTela], providers: [provideRouter([])] }); const fixture = TestBed.createComponent(MaisTela); fixture.detectChanges(); const links = Array.from(fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>); expect(links.map((link) => link.getAttribute('href'))).toEqual(['/desempenho', '/avisos', '/checklists', '/financas', '/configuracao', '/aparencia']); expect(links[0]?.textContent?.replace(/\s+/g, ' ').trim()).toBe('DesempenhoTempo e entregas'); });
  it('usa o ícone de cada item da navegação', () => { TestBed.configureTestingModule({ imports: [MaisTela], providers: [provideRouter([])] }); const fixture = TestBed.createComponent(MaisTela); fixture.detectChanges(); const esperados = NAVEGACAO.filter((item) => !item.naBarraDeBaixo).map((item) => IC[item.icone]); expect(Array.from(fixture.nativeElement.querySelectorAll('app-icone svg path') as NodeListOf<SVGPathElement>).map((path) => path.getAttribute('d'))).toEqual(esperados); });
  it('descreve Configuração com as notificações', () => {
    TestBed.configureTestingModule({ imports: [MaisTela], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(MaisTela);
    fixture.detectChanges();

    expect(fixture.componentInstance.descricao('/configuracao')).toBe('Conta, espaços e notificações');
  });
});
