import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import {
  type AmbienteDaBorda,
  conferirBorda,
  MARCA,
  REENTRADA,
  reiniciarParaTestes,
} from './reentrada-na-borda';

describe('conferirBorda', () => {
  let agora = 1_000_000;
  let marca: string | null = null;
  let resposta: Pick<Response, 'status' | 'type'> = { type: 'opaqueredirect', status: 0 };
  let ambiente: AmbienteDaBorda;
  let fetch: Mock<(url: string, init: RequestInit) => Promise<Pick<Response, 'status' | 'type'>>>;
  let navegar: Mock<(url: string) => void>;
  let avisar: Mock<(texto: string) => void>;

  beforeEach(() => {
    reiniciarParaTestes();
    agora = 1_000_000;
    marca = null;
    resposta = { type: 'opaqueredirect', status: 0 };
    fetch = vi.fn(async () => resposta);
    navegar = vi.fn();
    avisar = vi.fn();
    ambiente = {
      fetch: (url, init) => fetch(url, init),
      navegar: (url) => { navegar(url); },
      agora: () => agora,
      lerMarca: () => marca,
      gravarMarca: (valor) => { marca = valor; },
      online: () => true,
      avisar: (texto) => { avisar(texto); },
    };
  });

  it('redireciona uma opaqueredirect sem marca e a grava', async () => {
    await expect(conferirBorda(ambiente)).resolves.toBe(true);

    expect(navegar).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith(REENTRADA);
    expect(marca).toBe(String(agora));
  });

  it('redireciona 401 sem marca', async () => {
    resposta = { type: 'basic', status: 401 };

    await expect(conferirBorda(ambiente)).resolves.toBe(true);

    expect(navegar).toHaveBeenCalledWith(REENTRADA);
  });

  it('ignora uma resposta 200', async () => {
    resposta = { type: 'basic', status: 200 };

    await expect(conferirBorda(ambiente)).resolves.toBe(false);

    expect(navegar).not.toHaveBeenCalled();
    expect(marca).toBeNull();
    expect(avisar).not.toHaveBeenCalled();
  });

  it('nao faz sonda offline', async () => {
    ambiente.online = () => false;

    await expect(conferirBorda(ambiente)).resolves.toBe(false);

    expect(fetch).not.toHaveBeenCalled();
  });

  it('nao repete a sonda antes de trinta segundos', async () => {
    resposta = { type: 'basic', status: 200 };
    await conferirBorda(ambiente);
    agora += 10_000;
    await conferirBorda(ambiente);

    expect(fetch).toHaveBeenCalledOnce();
  });

  it('repete a sonda depois de trinta e um segundos', async () => {
    resposta = { type: 'basic', status: 200 };
    await conferirBorda(ambiente);
    agora += 31_000;
    await conferirBorda(ambiente);

    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('avisa sem redirecionar quando a marca tem dois minutos', async () => {
    marca = String(agora - 2 * 60 * 1000);

    await expect(conferirBorda(ambiente)).resolves.toBe(false);

    expect(navegar).not.toHaveBeenCalled();
    expect(avisar).toHaveBeenCalledWith('A sessão de acesso venceu. Feche e abra o DayFlow de novo; se continuar, abra pelo navegador.');
  });

  it('avisa uma vez para a mesma pagina', async () => {
    marca = String(agora - 2 * 60 * 1000);
    await conferirBorda(ambiente);
    agora += 31_000;
    await conferirBorda(ambiente);

    expect(avisar).toHaveBeenCalledOnce();
  });

  it('redireciona quando a marca passou de cinco minutos', async () => {
    marca = String(agora - 6 * 60 * 1000);

    await expect(conferirBorda(ambiente)).resolves.toBe(true);

    expect(navegar).toHaveBeenCalledWith(REENTRADA);
  });

  it('nao navega quando a sonda falha', async () => {
    fetch.mockRejectedValueOnce(new Error('rede indisponível'));

    await expect(conferirBorda(ambiente)).resolves.toBe(false);

    expect(navegar).not.toHaveBeenCalled();
    expect(avisar).not.toHaveBeenCalled();
  });

  it('compartilha uma sonda entre chamadas simultaneas', async () => {
    let concluir: ((valor: Pick<Response, 'status' | 'type'>) => void) | undefined;
    fetch.mockImplementationOnce(() => new Promise((resolve) => { concluir = resolve; }));

    const primeira = conferirBorda(ambiente);
    const segunda = conferirBorda(ambiente);
    concluir?.({ type: 'basic', status: 200 });

    await expect(Promise.all([primeira, segunda])).resolves.toEqual([false, false]);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('faz a sonda com os parametros exatos', async () => {
    resposta = { type: 'basic', status: 200 };

    await conferirBorda(ambiente);

    expect(fetch).toHaveBeenCalledWith(REENTRADA, {
      redirect: 'manual',
      cache: 'no-store',
      credentials: 'same-origin',
    });
    expect(MARCA).toBe('dayflow:reentrada-na-borda');
  });
});
