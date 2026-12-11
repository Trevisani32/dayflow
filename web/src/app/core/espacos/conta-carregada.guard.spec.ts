import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AparenciaService } from '../aparencia/aparencia.service';
import { AuthService } from '../auth/auth.service';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { contaCarregadaGuard } from './conta-carregada.guard';

describe('contaCarregadaGuard', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let carregarAparencia: ReturnType<typeof vi.fn>;
  let aviso: { mostrar: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    carregarAparencia = vi.fn();
    aviso = { mostrar: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AparenciaService, useValue: { carregar: carregarAparencia } },
        { provide: AvisoRapido, useValue: aviso },
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function executar() {
    return TestBed.runInInjectionContext(() => contaCarregadaGuard({} as never, {} as never));
  }

  it('permite sem sessão sem fazer pedido ou carregar aparência', async () => {
    await expect(executar()).resolves.toBe(true);
    http.expectNone('/api/espacos');
    expect(carregarAparencia).not.toHaveBeenCalled();
  });

  it('carrega aparência e espaços para uma sessão comum', async () => {
    auth.aplicarSessao({
      tokenAcesso: 'a',
      usuario: { id: 1, nome: 'Dono', email: 'dono@dayflow.local' },
    });
    const resultado = executar();
    http.expectOne('/api/espacos').flush([]);

    await expect(resultado).resolves.toBe(true);
    expect(carregarAparencia).toHaveBeenCalledOnce();
  });

  it('permite continuar e avisa quando os espaços falham', async () => {
    auth.aplicarSessao({
      tokenAcesso: 'a',
      usuario: { id: 1, nome: 'Dono', email: 'dono@dayflow.local' },
    });
    const resultado = executar();
    http.expectOne('/api/espacos').flush(null, { status: 500, statusText: 'Erro' });

    await expect(resultado).resolves.toBe(true);
    expect(aviso.mostrar).toHaveBeenCalledWith('Não foi possível carregar seus espaços.');
  });
});
