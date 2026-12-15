import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemDaBusca, PROVEDORES_DA_BUSCA, ProvedorDaBusca } from './busca';
import { BuscaRapidaService } from './busca-rapida.service';

describe('BuscaRapidaService', () => {
  const item = (
    id: string,
    titulo: string,
    grupo: ItemDaBusca['grupo'] = 'encontrados',
  ): ItemDaBusca => ({
    id,
    titulo,
    grupo,
    icone: 'busca',
    executar: vi.fn(),
  });
  let busca: BuscaRapidaService;

  function configurar(provedores: readonly ProvedorDaBusca[]) {
    TestBed.configureTestingModule({
      providers: provedores.map((provedor) => ({
        provide: PROVEDORES_DA_BUSCA,
        useValue: provedor,
        multi: true,
      })),
    });
    busca = TestBed.inject(BuscaRapidaService);
    vi.advanceTimersByTime(150);
  }

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('acha Ir para Aparência ao buscar apar', () => {
    configurar([{ itens: () => of([item('aparencia', 'Ir para Aparência', 'telas')]) }]);
    busca.definirTermo('apar');
    vi.advanceTimersByTime(150);
    expect(busca.itens().map((resultado) => resultado.titulo)).toContain('Ir para Aparência');
  });

  it('acha Configuração sem exigir acento', () => {
    configurar([{ itens: () => of([item('configuracao', 'Configuração', 'telas')]) }]);
    busca.definirTermo('configuracao');
    vi.advanceTimersByTime(150);
    expect(busca.itens()[0]?.titulo).toBe('Configuração');
  });

  it('não traz espaços em Encontrados para termo vazio', () => {
    configurar([
      { itens: () => of([item('loja', 'Loja'), item('aparencia', 'Aparência', 'telas')]) },
    ]);
    busca.definirTermo('');
    vi.advanceTimersByTime(150);
    expect(busca.itens().map((resultado) => resultado.grupo)).not.toContain('encontrados');
  });

  it('limita Encontrados a oito itens', () => {
    configurar([
      {
        itens: () =>
          of(Array.from({ length: 10 }, (_, indice) => item(String(indice), `Item ${indice}`))),
      },
    ]);
    busca.definirTermo('item');
    vi.advanceTimersByTime(150);
    expect(busca.itens().filter((resultado) => resultado.grupo === 'encontrados')).toHaveLength(8);
  });

  it('mantém os outros provedores quando um deles falha', () => {
    configurar([
      { itens: () => throwError(() => new Error('falhou')) },
      {
        itens: (): Observable<readonly ItemDaBusca[]> =>
          of([item('aparencia', 'Ir para Aparência', 'telas')]),
      },
    ]);
    busca.definirTermo('apar');
    vi.advanceTimersByTime(150);
    expect(busca.itens().map((resultado) => resultado.id)).toContain('aparencia');
  });

  it('does not call providers before the first term', () => {
    const itens = vi.fn(() => of([item('aparencia', 'Ir para AparÃªncia', 'telas')]));
    configurar([{ itens }]);
    expect(itens).not.toHaveBeenCalled();

    busca.definirTermo('apar');
    expect(itens).toHaveBeenCalledOnce();
  });

  it('volta a ficar pendente para cada termo até a primeira emissão', () => {
    const respostas = new Subject<readonly ItemDaBusca[]>();
    configurar([{ itens: () => respostas }]);
    busca.definirTermo('um');
    expect(busca.pronto()).toBe(false);
    respostas.next([item('um', 'Um')]);
    expect(busca.pronto()).toBe(true);
    busca.definirTermo('dois');
    expect(busca.pronto()).toBe(false);
    respostas.next([item('dois', 'Dois')]);
    expect(busca.pronto()).toBe(true);
  });
});
