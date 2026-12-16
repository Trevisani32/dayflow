export interface SerieDeColunas {
  readonly nome: string;
  readonly cor: string;
  readonly valores: readonly number[];
  readonly corDaColuna?: (indice: number) => string;
}

export interface ColunaDoGrafico {
  readonly curto: string;
  readonly longo: string;
  readonly atual?: boolean;
}

export interface SegmentoDeColuna {
  readonly cor: string;
  readonly y: number;
  readonly altura: number;
  readonly arredondado: boolean;
  readonly caminho?: string;
}

export interface GeometriaDeColunas {
  readonly viewBox: string;
  readonly largura: number;
  readonly altura: number;
  readonly maximo: number;
  readonly passo: number;
  readonly grade: readonly number[];
  readonly base: number;
  readonly barras: readonly {
    readonly indice: number;
    readonly x: number;
    readonly largura: number;
    readonly total: number;
    readonly segmentos: readonly SegmentoDeColuna[];
    readonly rotulo: boolean;
    readonly xRotulo: boolean;
    readonly atual: boolean;
    readonly bandaX: number;
    readonly bandaLargura: number;
    readonly hitX: number;
    readonly hitLargura: number;
  }[];
}

const MARGENS = { l: 32, r: 6, t: 20, b: 26 };

export function passoDaEscala(topo: number, inteiro: boolean): number {
  const passos = inteiro ? [1, 2, 5, 10, 20, 25, 50, 100, 200] : [.5, 1, 2, 5, 10, 20, 25, 50, 100, 200];
  return passos.find((passo) => topo / passo <= 4) ?? 500;
}

function caminhoArredondado(x: number, y: number, largura: number, altura: number): string {
  const raio = Math.min(4, altura / 2, largura / 2);
  const base = y + altura;
  return `M${x} ${base}V${y + raio}Q${x} ${y} ${x + raio} ${y}H${x + largura - raio}Q${x + largura} ${y} ${x + largura} ${y + raio}V${base}Z`;
}

export function geometria(
  colunas: readonly ColunaDoGrafico[],
  series: readonly SerieDeColunas[],
  largura: number,
  altura = 220,
  opcoes: { readonly inteiro: boolean; readonly selecionada: number | null; readonly rotular?: (indice: number) => boolean } = { inteiro: false, selecionada: null },
): GeometriaDeColunas {
  const totais = colunas.map((_, indice) => series.reduce((soma, serie) => soma + (serie.valores[indice] ?? 0), 0));
  const topo = Math.max(...totais, .01);
  const passo = passoDaEscala(topo, opcoes.inteiro);
  const maximo = Math.ceil(topo / passo) * passo;
  const interna = Math.max(1, largura - MARGENS.l - MARGENS.r);
  const util = Math.max(1, altura - MARGENS.t - MARGENS.b);
  const bw = interna / Math.max(1, colunas.length);
  const barra = Math.max(6, Math.min(24, bw * .56));
  const passoX = bw >= 46 ? 1 : bw >= 24 ? 2 : 3;
  const y = (valor: number) => MARGENS.t + util * (1 - valor / maximo);
  const base = y(0);
  return {
    viewBox: `0 0 ${largura} ${altura}`,
    largura,
    altura,
    maximo,
    passo,
    grade: Array.from({ length: Math.ceil(maximo / passo) + 1 }, (_, indice) => indice * passo),
    base,
    barras: colunas.map((coluna, indice) => {
      const x = MARGENS.l + bw * indice + (bw - barra) / 2;
      let topoDoSegmento = base;
      const visiveis = series.filter((serie) => (serie.valores[indice] ?? 0) > 0);
      const segmentos = visiveis.map((serie, serieIndice) => {
        const valor = serie.valores[indice] ?? 0;
        const alturaDoSegmento = valor / maximo * util;
        const yTopo = topoDoSegmento - alturaDoSegmento;
        const arredondado = serieIndice === visiveis.length - 1;
        topoDoSegmento = yTopo;
        return {
          cor: serie.corDaColuna?.(indice) ?? serie.cor,
          y: yTopo,
          altura: alturaDoSegmento,
          arredondado,
          caminho: arredondado ? caminhoArredondado(x, yTopo, barra, alturaDoSegmento) : undefined,
        };
      }).filter((segmento) => segmento.altura > 2 || segmento.arredondado);
      return {
        indice,
        x,
        largura: barra,
        total: totais[indice] ?? 0,
        segmentos,
        rotulo: (opcoes.rotular?.(indice) ?? (colunas.length <= 4 || indice === colunas.length - 1 || indice === opcoes.selecionada)) && (totais[indice] ?? 0) > 0,
        xRotulo: (colunas.length - 1 - indice) % passoX === 0 || indice === opcoes.selecionada,
        atual: coluna.atual === true || indice === opcoes.selecionada,
        bandaX: MARGENS.l + bw * indice + 1,
        bandaLargura: Math.max(0, bw - 2),
        hitX: MARGENS.l + bw * indice,
        hitLargura: bw,
      };
    }),
  };
}
