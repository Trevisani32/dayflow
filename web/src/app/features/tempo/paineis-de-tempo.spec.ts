import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { CronometroService } from '../../core/tempo/cronometro.service';
import { AberturaDePainel } from '../../shared/painel/abertura-de-painel';
import { PaineisDeTempo } from './paineis-de-tempo';

describe('PaineisDeTempo', () => {
  const iniciar = vi.fn<() => Promise<void>>();

  beforeEach(() => {
    iniciar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        PaineisDeTempo,
        { provide: AberturaDePainel, useValue: { abrir: vi.fn() } },
        { provide: SelecaoDeEspaco, useValue: { espacoPadraoParaNovo: () => 7 } },
        { provide: CronometroService, useValue: { iniciar } },
      ],
    });
  });

  it('inicia o cronômetro no espaço padrão, sem atividade', async () => {
    iniciar.mockResolvedValue(undefined);

    await TestBed.inject(PaineisDeTempo).iniciarCronometro();

    expect(iniciar).toHaveBeenCalledWith(7, null);
  });

  it('absorve a falha porque o serviço já a comunica', async () => {
    iniciar.mockRejectedValue(new Error('indisponível'));

    await expect(TestBed.inject(PaineisDeTempo).iniciarCronometro()).resolves.toBeUndefined();
  });
});
