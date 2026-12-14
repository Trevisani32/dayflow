import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { IC } from '../../shared/icone/icones';
import { NAVEGACAO } from '../../layout/navegacao';
import { MaisTela } from './mais';

describe('MaisTela', () => {
  it('mostra os quatro destinos na ordem e suas descrições', () => { TestBed.configureTestingModule({ imports: [MaisTela], providers: [provideRouter([])] }); const fixture = TestBed.createComponent(MaisTela); fixture.detectChanges(); const links = Array.from(fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>); expect(links.map((link) => link.getAttribute('href'))).toEqual(['/avisos', '/checklists', '/configuracao', '/aparencia']); expect(links.map((link) => link.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['AvisosRecados do mural', 'ChecklistsCompras, malas, documentos', 'ConfiguraçãoPessoas, senhas e espaços', 'AparênciaTema, cores e fontes']); });
  it('usa o ícone de cada item da navegação', () => { TestBed.configureTestingModule({ imports: [MaisTela], providers: [provideRouter([])] }); const fixture = TestBed.createComponent(MaisTela); fixture.detectChanges(); const esperados = NAVEGACAO.filter((item) => !item.naBarraDeBaixo).map((item) => IC[item.icone]); expect(Array.from(fixture.nativeElement.querySelectorAll('app-icone svg path') as NodeListOf<SVGPathElement>).map((path) => path.getAttribute('d'))).toEqual(esperados); });
});
