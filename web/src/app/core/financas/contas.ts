import { diasEntre, somarDias } from '../atividades/prazo';
import { mesDe } from '../calendario/datas-do-calendario';
import type { ContaFixa, Ocorrencia } from './financas';
import { mesesEntre, vencimentoNoMes } from './meses';

export function ocorreEm(conta: ContaFixa, mes: string): boolean {
  return conta.primeiroMes <= mes && (!conta.ultimoMes || mes <= conta.ultimoMes);
}

export function ocorrenciasDoPeriodo(
  contas: readonly ContaFixa[],
  de: string,
  ate: string,
): readonly Ocorrencia[] {
  return mesesEntre(mesDe(de), mesDe(ate)).flatMap((mes) =>
    contas
      .filter((conta) => ocorreEm(conta, mes))
      .flatMap((conta) => {
        const vencimento = vencimentoNoMes(mes, conta.diaVencimento);
        if (vencimento < de || vencimento > ate) return [];
        return [
          {
            conta,
            mes,
            vencimento,
            pagamento: conta.pagamentos.find((pagamento) => pagamento.mes === mes) ?? null,
          },
        ];
      }),
  );
}

export function contasDoMes(contas: readonly ContaFixa[], mes: string): readonly Ocorrencia[] {
  return [...ocorrenciasDoPeriodo(contas, `${mes}-01`, vencimentoNoMes(mes, 31))].sort(
    (a, b) =>
      Number(Boolean(a.pagamento)) - Number(Boolean(b.pagamento)) ||
      a.vencimento.localeCompare(b.vencimento) ||
      a.conta.descricao.localeCompare(b.conta.descricao, 'pt-BR'),
  );
}

export function comecamDepois(contas: readonly ContaFixa[], mes: string): readonly ContaFixa[] {
  return [...contas]
    .filter((conta) => conta.primeiroMes > mes)
    .sort(
      (a, b) =>
        a.primeiroMes.localeCompare(b.primeiroMes) ||
        a.diaVencimento - b.diaVencimento ||
        a.descricao.localeCompare(b.descricao, 'pt-BR'),
    );
}

export function contasAVencer(contas: readonly ContaFixa[], hoje: string): readonly Ocorrencia[] {
  return ocorrenciasDoPeriodo(contas, somarDias(hoje, -3), somarDias(hoje, 7))
    .filter((ocorrencia) => !ocorrencia.pagamento)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

export function textoDoVencimento(vencimento: string, hoje: string): string {
  const dias = diasEntre(hoje, vencimento);
  if (dias === 0) return 'Vence hoje';
  if (dias === 1) return 'Vence amanhã';
  if (dias === -1) return 'Vence ontem';
  return dias > 1 ? `Vence em ${dias} dias` : `Vence há ${Math.abs(dias)} dias`;
}

export function vencida(ocorrencia: Ocorrencia, hoje: string): boolean {
  return !ocorrencia.pagamento && ocorrencia.vencimento < hoje;
}
