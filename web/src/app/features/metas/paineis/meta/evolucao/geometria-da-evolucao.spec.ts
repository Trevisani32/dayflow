import type { RegistroDaMeta } from '../../../../../core/metas/meta';
import { geometriaDaEvolucao } from './geometria-da-evolucao';

function registro(data: string, valor: number, id = 1): RegistroDaMeta { return { id, data, valor }; }

describe('geometria da evolução', () => {
  it('não cria geometria sem registros', () => expect(geometriaDaEvolucao([], 10, '2026-12-10', 494, 240)).toBeNull());
  it('não cria geometria sem largura', () => expect(geometriaDaEvolucao([registro('2026-12-01', 1)], 10, '2026-12-10', 0, 240)).toBeNull());
  it('posiciona o primeiro ponto na margem esquerda', () => expect(geometriaDaEvolucao([registro('2026-12-01', 1)], 10, '2026-12-10', 494, 240)?.pontos[0].x).toBe(10));
  it('posiciona os pontos pela data', () => expect(geometriaDaEvolucao([registro('2026-12-01', 1), registro('2026-12-02', 2, 2), registro('2026-12-10', 3, 3)], 10, '2026-12-11', 494, 240)?.pontos.map((ponto) => ponto.x)).toEqual([10, 50, 370]));
  it('limita valores acima do alvo no y do alvo', () => { const geometria = geometriaDaEvolucao([registro('2026-12-01', 15)], 10, '2026-12-02', 494, 240)!; expect(geometria.pontos[0].y).toBe(geometria.yAlvo); });
  it('fecha a linha no x de hoje', () => { const geometria = geometriaDaEvolucao([registro('2026-12-01', 2), registro('2026-12-02', 3, 2)], 10, '2026-12-10', 494, 240)!; expect(geometria.linha).toContain(`H ${geometria.fim.x}`); expect(geometria.ultimo.x).toBe(geometria.fim.x); });
  it('gera área fechada e rótulos de data', () => { const geometria = geometriaDaEvolucao([registro('2026-12-01', 2)], 10, '2026-12-10', 494, 240)!; expect(geometria.area).toMatch(/ Z$/u); expect(geometria.inicio.texto).toBe('01/12'); expect(geometria.fim.texto).toBe('hoje'); });
  it('desenha degraus a partir de M e termina no x de hoje', () => { const geometria = geometriaDaEvolucao([registro('2026-12-01', 2), registro('2026-12-02', 3, 2)], 10, '2026-12-10', 494, 240)!; expect(geometria.linha).toMatch(/^M /u); expect(geometria.linha).toContain(' V '); expect(geometria.linha).toContain(' H '); expect(geometria.linha).toMatch(new RegExp(`H ${geometria.fim.x}$`, 'u')); });
  it('fecha a área no zero e no primeiro x', () => { const geometria = geometriaDaEvolucao([registro('2026-12-01', 2)], 10, '2026-12-10', 494, 240)!; const yZero = geometriaDaEvolucao([registro('2026-12-01', 0)], 10, '2026-12-10', 494, 240)!.pontos[0].y; expect(geometria.area).toMatch(new RegExp(`V ${yZero} H 10 Z$`, 'u')); });
  it('mantém um ponto de hoje finito no fim do gráfico', () => { const geometria = geometriaDaEvolucao([registro('2026-12-10', 3)], 10, '2026-12-10', 494, 240)!; expect(geometria.pontos).toHaveLength(1); expect(Number.isNaN(geometria.pontos[0].x)).toBe(false); expect(geometria.ultimo.x).toBe(geometria.fim.x); });
  it('mantém a altura do último ponto igual ao último registro', () => { const geometria = geometriaDaEvolucao([registro('2026-12-01', 2), registro('2026-12-05', 8, 2)], 10, '2026-12-10', 494, 240)!; expect(geometria.ultimo.y).toBe(geometria.pontos[1].y); });
});
