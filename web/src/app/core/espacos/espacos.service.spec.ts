import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { Espaco } from './espaco';
import { EspacosService } from './espacos.service';
import { SelecaoDeEspaco } from './selecao-de-espaco';

describe('EspacosService', () => {
  const espacos: readonly Espaco[] = [
    { id: 1, tipo: 'PESSOAL', nome: 'Pessoal', cor: '#7c5cff', arquivado: false },
    { id: 2, tipo: 'TRABALHO', nome: 'Loja', cor: '#0f9b8e', arquivado: false },
  ];
  let http: HttpTestingController;

  function configurar() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AvisoRapido, useValue: { mostrar: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    return { auth: TestBed.inject(AuthService), service: TestBed.inject(EspacosService) };
  }

  afterEach(() => http.verify());

  it('não apaga a lista quando a sessão já existia antes do serviço nascer', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AvisoRapido, useValue: { mostrar: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    auth.aplicarSessao({
      tokenAcesso: 'a',
      usuario: { id: 1, nome: 'Dono', email: 'dono@dayflow.local' },
    });
    const service = TestBed.inject(EspacosService);
    const selecao = TestBed.inject(SelecaoDeEspaco);

    const primeiraCarga = service.carregar();
    http.expectOne('/api/espacos').flush(espacos);
    await primeiraCarga;
    TestBed.tick();
    expect(service.espacos()).toEqual(espacos);
    expect(service.estado()).toBe('pronto');
    expect(selecao.idsSelecionados()).toEqual([1, 2]);

    auth.limparSessao();
    TestBed.tick();
    expect(service.espacos()).toEqual([]);
    expect(service.estado()).toBe('vazio');
    expect(selecao.idsSelecionados()).toBeNull();

    auth.aplicarSessao({
      tokenAcesso: 'b',
      usuario: { id: 2, nome: 'Ana', email: 'ana@dayflow.local' },
    });
    const segundaCarga = service.carregar();
    http.expectOne('/api/espacos').flush(espacos);
    await segundaCarga;
    TestBed.tick();
    expect(service.espacos()).toEqual(espacos);
  });

  it('descarta a resposta que chega depois de sair', async () => {
    const { auth, service } = configurar();
    auth.aplicarSessao({
      tokenAcesso: 'a',
      usuario: { id: 1, nome: 'Dono', email: 'dono@dayflow.local' },
    });
    const carga = service.carregar();
    auth.limparSessao();
    http.expectOne('/api/espacos').flush(espacos);
    await carga;

    expect(service.espacos()).toEqual([]);
    expect(service.estado()).toBe('carregando');
  });

  it('não inicia carregamento HTTP quando não há sessão', async () => {
    const { service } = configurar();
    await service.carregar();

    http.expectNone('/api/espacos');
    expect(service.estado()).toBe('vazio');
  });
});
