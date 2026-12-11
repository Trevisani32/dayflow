import { provideHttpClient } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { Espaco } from './espaco';
import { EspacosService } from './espacos.service';
import { SelecaoDeEspaco } from './selecao-de-espaco';

describe('SelecaoDeEspaco', () => {
  const lista = signal<readonly Espaco[]>([]);
  const estado = signal<'vazio' | 'pronto' | 'erro'>('vazio');
  let auth: AuthService;
  let selecao: SelecaoDeEspaco;

  const pessoal: Espaco = {
    id: 1,
    tipo: 'PESSOAL',
    nome: 'Pessoal',
    cor: '#7c5cff',
    arquivado: false,
  };
  const trabalho: Espaco = {
    id: 2,
    tipo: 'TRABALHO',
    nome: 'Loja',
    cor: '#0f9b8e',
    arquivado: false,
  };

  beforeEach(() => {
    lista.set([pessoal, trabalho]);
    estado.set('pronto');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        {
          provide: EspacosService,
          useValue: {
            estado,
            pessoal: computed(() => lista().find((item) => item.tipo === 'PESSOAL') ?? null),
            ativos: computed(() => lista().filter((item) => !item.arquivado)),
            trabalhosAtivos: computed(() =>
              lista().filter((item) => item.tipo === 'TRABALHO' && !item.arquivado),
            ),
          },
        },
      ],
    });
    auth = TestBed.inject(AuthService);
    auth.aplicarSessao({
      tokenAcesso: 'a',
      usuario: { id: 1, nome: 'Dono', email: 'dono@dayflow.local' },
    });
    selecao = TestBed.inject(SelecaoDeEspaco);
  });

  afterEach(() => localStorage.clear());

  it('guarda e lê a seleção pela chave do usuário', () => {
    selecao.selecionar({ tipo: 'pessoal' });
    expect(localStorage.getItem('dayflow:espaco:1')).toBe('pessoal');
    expect(selecao.selecao()).toEqual({ tipo: 'pessoal' });
  });

  it('troca imediatamente para a chave da outra pessoa ao mudar a sessão', () => {
    localStorage.setItem('dayflow:espaco:2', 'trabalho:2');
    auth.limparSessao();
    auth.aplicarSessao({
      tokenAcesso: 'b',
      usuario: { id: 2, nome: 'Ana', email: 'ana@dayflow.local' },
    });

    expect(selecao.selecao()).toEqual({ tipo: 'trabalho', id: 2 });
  });

  it('normaliza trabalho arquivado para trabalhos', () => {
    selecao.selecionar({ tipo: 'trabalho', id: trabalho.id });
    lista.set([
      pessoal,
      { ...trabalho, arquivado: true },
      { id: 3, tipo: 'TRABALHO', nome: 'Consultoria', cor: '#2f80ed', arquivado: false },
    ]);

    expect(selecao.selecao()).toEqual({ tipo: 'trabalhos' });
  });

  it('normaliza trabalhos sem nenhum ativo para tudo', () => {
    selecao.selecionar({ tipo: 'trabalhos' });
    lista.set([pessoal, { ...trabalho, arquivado: true }]);

    expect(selecao.selecao()).toEqual({ tipo: 'tudo' });
  });

  it.each([
    [{ tipo: 'tudo' } as const, [1, 2], 'todos os espaços', 1],
    [{ tipo: 'pessoal' } as const, [1], 'Pessoal', 1],
    [{ tipo: 'trabalhos' } as const, [2], 'todos os trabalhos', 2],
    [{ tipo: 'trabalho', id: 2 } as const, [2], 'Loja', 2],
  ])('calcula ids, rótulo e espaço padrão para %o', (valor, ids, rotulo, padrao) => {
    selecao.selecionar(valor);
    expect(selecao.idsSelecionados()).toEqual(ids);
    expect(selecao.rotulo()).toBe(rotulo);
    expect(selecao.espacoPadraoParaNovo()).toBe(padrao);
  });

  it('não entrega ids nem espaço padrão antes da carga ou depois de erro', () => {
    estado.set('vazio');
    expect(selecao.idsSelecionados()).toBeNull();
    expect(selecao.espacoPadraoParaNovo()).toBeNull();

    estado.set('erro');
    expect(selecao.idsSelecionados()).toBeNull();
    expect(selecao.espacoPadraoParaNovo()).toBeNull();
  });

  it('repete espacos no filtro e recusa lista vazia', () => {
    expect(selecao.paramsDoFiltro([1, 2]).getAll('espacos')).toEqual(['1', '2']);
    expect(() => selecao.paramsDoFiltro([])).toThrow('Um filtro precisa de espaço.');
  });
});
