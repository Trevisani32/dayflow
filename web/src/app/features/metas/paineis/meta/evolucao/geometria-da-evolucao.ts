import { diasEntre } from '../../../../../core/atividades/prazo';
import type { RegistroDaMeta } from '../../../../../core/metas/meta';
import { dataCurta } from '../../../../../core/metas/quantias';

export interface PontoDaEvolucao { readonly data: string; readonly valor: number; readonly x: number; readonly y: number }
export interface GeometriaDaEvolucao {
  readonly pontos: readonly PontoDaEvolucao[];
  readonly linha: string;
  readonly area: string;
  readonly yAlvo: number;
  readonly inicio: { readonly x: number; readonly texto: string };
  readonly fim: { readonly x: number; readonly texto: 'hoje' };
  readonly ultimo: { readonly x: number; readonly y: number; readonly valor: number };
}

export function geometriaDaEvolucao(registros: readonly RegistroDaMeta[], alvo: number, hoje: string, largura: number, altura: number): GeometriaDaEvolucao | null {
  if (!registros.length || largura <= 0) return null;
  const margem = { l: 10, r: 84, t: 26, b: 24 };
  const primeiro = registros[0];
  const dias = Math.max(1, diasEntre(primeiro.data, hoje));
  const x = (data: string) => margem.l + (diasEntre(primeiro.data, data) / dias) * (largura - margem.l - margem.r);
  const y = (valor: number) => margem.t + (1 - Math.min(valor, alvo) / alvo) * (altura - margem.t - margem.b);
  const pontos = registros.map((registro) => ({ ...registro, x: x(registro.data), y: y(registro.valor) }));
  const fimX = x(hoje);
  const ultimo = pontos[pontos.length - 1];
  const linha = `${pontos.map((ponto, indice) => indice ? `H ${ponto.x} V ${ponto.y}` : `M ${ponto.x} ${ponto.y}`).join(' ')} H ${fimX}`;
  const zero = y(0);
  return {
    pontos,
    linha,
    area: `${linha} V ${zero} H ${pontos[0].x} Z`,
    yAlvo: y(alvo),
    inicio: { x: margem.l, texto: dataCurta(primeiro.data) },
    fim: { x: fimX, texto: 'hoje' },
    ultimo: { x: fimX, y: ultimo.y, valor: ultimo.valor },
  };
}
