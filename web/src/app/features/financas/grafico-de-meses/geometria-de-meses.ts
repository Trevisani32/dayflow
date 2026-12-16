import type { MovimentoDoMes } from '../../../core/financas/financas';
import { mesCurtoMinusculo } from '../../../core/financas/meses';

export interface GeometriaDeMeses {
  readonly altura: number;
  readonly margemEsquerda: number;
  readonly linhas: readonly { readonly y: number; readonly texto: string }[];
  readonly barras: readonly {
    readonly mes: string;
    readonly rotulo: string;
    readonly cx: number;
    readonly largura: number;
    readonly rec: { readonly x: number; readonly y: number; readonly h: number };
    readonly des: { readonly x: number; readonly y: number; readonly h: number };
    readonly mostrarRotulo: boolean;
  }[];
  readonly passo: number;
  readonly maximo: number;
}

export function geometriaDeMeses(
  movimento: readonly MovimentoDoMes[],
  largura: number,
  altura = 240,
): GeometriaDeMeses | null {
  if (!largura) return null;
  const margens = { l: 42, r: 6, t: 10, b: 24 };
  const maior = Math.max(1, ...movimento.flatMap((item) => [item.receitas, item.despesas]));
  const passo =
    [500, 1000, 2000, 2500, 5000, 10000, 20000].find((item) => Math.ceil(maior / item) <= 4) ??
    20000;
  const maximo = Math.ceil(maior / passo) * passo;
  const util = largura - margens.l - margens.r;
  const alto = altura - margens.t - margens.b;
  const coluna = util / 12;
  const barra = Math.max(3, Math.min(16, coluna * 0.3));
  const y = (valor: number) => margens.t + alto - (valor / maximo) * alto;
  const linhas = Array.from({ length: maximo / passo + 1 }, (_, indice) => {
    const valor = indice * passo;
    return {
      y: y(valor),
      texto:
        valor >= 1000
          ? `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(valor / 1000)} mil`
          : String(valor),
    };
  });
  return {
    altura,
    margemEsquerda: margens.l,
    passo,
    maximo,
    linhas,
    barras: movimento.map((item, indice) => {
      const cx = margens.l + coluna * indice + coluna / 2;
      const receitaY = y(item.receitas);
      const despesaY = y(item.despesas);
      return {
        mes: item.mes,
        rotulo: indice === movimento.length - 1 ? 'atual' : mesCurtoMinusculo(item.mes),
        cx,
        largura: barra,
        rec: { x: cx - barra - 1, y: receitaY, h: Math.max(0, margens.t + alto - receitaY) },
        des: { x: cx + 1, y: despesaY, h: Math.max(0, margens.t + alto - despesaY) },
        mostrarRotulo: largura >= 520 || indice % 2 === 1,
      };
    }),
  };
}
