import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { bordaInterceptor } from './borda.interceptor';
import { MARCA, reiniciarParaTestes } from './reentrada-na-borda';

describe('bordaInterceptor', () => {
  let cliente: HttpClient;
  let http: HttpTestingController;
  let mostrar: ReturnType<typeof vi.fn>;
  let sonda: Mock<(url: string, init: RequestInit) => Promise<Pick<Response, 'status' | 'type'>>>;

  beforeEach(() => {
    reiniciarParaTestes();
    sessionStorage.clear();
    mostrar = vi.fn();
    sonda = vi.fn(async () => ({ type: 'basic', status: 200 }));
    vi.stubGlobal('fetch', sonda);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([bordaInterceptor])),
        provideHttpClientTesting(),
        { provide: AvisoRapido, useValue: { mostrar } },
      ],
    });
    cliente = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  function falhar(url: string, status: number): unknown {
    let erroRecebido: unknown;
    cliente.get(url).subscribe({ error: (erro) => { erroRecebido = erro; } });
    const pedido = http.expectOne(url);
    if (status === 0) pedido.error(new ProgressEvent('error'));
    else pedido.flush(null, { status, statusText: 'Falhou' });
    return erroRecebido;
  }

  it('confere a borda para status zero de uma API e mantem o erro', async () => {
    const erro = falhar('/api/x', 0);

    await vi.waitFor(() => expect(sonda).toHaveBeenCalledOnce());
    expect(erro).toMatchObject({ status: 0 });
  });

  it('confere a borda para 504 da renovacao', async () => {
    const erro = falhar('/api/auth/renovar', 504);

    await vi.waitFor(() => expect(sonda).toHaveBeenCalledOnce());
    expect(erro).toMatchObject({ status: 504 });
  });

  it('nao confere a borda para 500', async () => {
    falhar('/api/x', 500);

    await Promise.resolve();
    expect(sonda).not.toHaveBeenCalled();
  });

  it('nao confere a borda para 401', async () => {
    falhar('/api/x', 401);

    await Promise.resolve();
    expect(sonda).not.toHaveBeenCalled();
  });

  it('nao confere a borda fora da API', async () => {
    falhar('/assets/marca.svg', 0);

    await Promise.resolve();
    expect(sonda).not.toHaveBeenCalled();
  });

  it('nao confere a borda quando a resposta tem sucesso', () => {
    cliente.get('/api/x').subscribe();
    http.expectOne('/api/x').flush({ ok: true });

    expect(sonda).not.toHaveBeenCalled();
  });

  it('encaminha o aviso da borda para o aviso rapido', async () => {
    sessionStorage.setItem(MARCA, String(Date.now()));
    sonda.mockResolvedValueOnce({ type: 'opaqueredirect', status: 0 });
    falhar('/api/x', 0);

    await vi.waitFor(() => expect(mostrar).toHaveBeenCalledOnce());
    expect(mostrar).toHaveBeenCalledWith('A sessão de acesso venceu. Feche e abra o DayFlow de novo; se continuar, abra pelo navegador.');
  });
});
