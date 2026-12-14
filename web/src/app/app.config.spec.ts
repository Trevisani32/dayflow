import { type ActivatedRouteSnapshot, type Route } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { pularTransicaoDaRota } from './app.config';

interface NivelDaRota {
  readonly config: Route;
  readonly data?: Record<string, unknown>;
}

function snapshot(niveis: readonly NivelDaRota[]): ActivatedRouteSnapshot {
  let filho: ActivatedRouteSnapshot | null = null;
  for (const nivel of [...niveis].reverse()) {
    filho = {
      data: nivel.data ?? {},
      firstChild: filho,
      routeConfig: nivel.config,
    } as ActivatedRouteSnapshot;
  }
  return { data: {}, firstChild: filho, routeConfig: null } as ActivatedRouteSnapshot;
}

describe('transiÃ§Ãµes de rota', () => {
  it('pula a transiÃ§Ã£o quando sÃ³ a consulta muda na mesma tela', () => {
    const shell: Route = { path: '' };
    const calendario: Route = { path: 'calendario' };
    const skipTransition = vi.fn();

    pularTransicaoDaRota(
      { skipTransition },
      snapshot([{ config: shell }, { config: calendario }]),
      snapshot([{ config: shell }, { config: calendario }]),
    );

    expect(skipTransition).toHaveBeenCalledOnce();
  });

  it('mantÃ©m a transiÃ§Ã£o ao trocar de tela', () => {
    const shell: Route = { path: '' };
    const atividades: Route = { path: 'atividades' };
    const calendario: Route = { path: 'calendario' };
    const skipTransition = vi.fn();

    pularTransicaoDaRota(
      { skipTransition },
      snapshot([{ config: shell }, { config: atividades }]),
      snapshot([{ config: shell }, { config: calendario }]),
    );

    expect(skipTransition).not.toHaveBeenCalled();
  });

  it('pula a transicao quando um dialogo esta aberto ou fechando durante a navegacao', () => {
    const shell: Route = { path: '' };
    const hoje: Route = { path: '' };
    const atividades: Route = { path: 'atividades' };
    const skipTransition = vi.fn();

    pularTransicaoDaRota(
      { skipTransition },
      snapshot([{ config: shell }, { config: hoje }]),
      snapshot([{ config: shell }, { config: atividades }]),
      true,
    );

    expect(skipTransition).toHaveBeenCalledOnce();
  });

  it('continua pulando entre telas de acesso', () => {
    const acesso: Route = { path: '' };
    const entrar: Route = { path: 'entrar' };
    const cadastro: Route = { path: 'criar-conta' };
    const skipTransition = vi.fn();

    pularTransicaoDaRota(
      { skipTransition },
      snapshot([{ config: acesso, data: { acesso: true } }, { config: entrar }]),
      snapshot([{ config: acesso, data: { acesso: true } }, { config: cadastro }]),
    );

    expect(skipTransition).toHaveBeenCalledOnce();
  });
});
