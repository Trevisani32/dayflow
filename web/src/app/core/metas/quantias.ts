export function lerNumero(texto: string): number | null {
  let normalizado = texto.replace(/[\sR$]/gu, '');
  if (!normalizado) return null;
if (normalizado.includes(',')) normalizado = normalizado.replace(/\./gu, '').replace(',', '.');
else if (/^\d{1,3}(\.\d{3})+$/u.test(normalizado)) normalizado = normalizado.replace(/\./gu, '');
if (!/^\d+(\.\d{1,2})?$/u.test(normalizado)) return null;
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? valor : null;
}

export function textoDaQuantia(unidade: string | null, valor: number): string {
if (unidade === 'R$') return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(valor)}${unidade ? ` ${unidade}` : ''}`;
}

export function quantiaCurta(unidade: string | null, valor: number): string {
  const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  if (unidade === 'R$') return valor >= 1000 ? `R$ ${numero.format(valor / 1000)} mil` : textoDaQuantia(unidade, valor);
  return numero.format(valor);
}

export function textoDoNumero(valor: number): string { return String(valor).replace('.', ','); }
export function dataCurta(data: string): string { return `${data.slice(8, 10)}/${data.slice(5, 7)}`; }
export function dataCompleta(data: string): string { return `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`; }
export function dataPorExtenso(data: string): string { return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${data}T00:00:00Z`)); }
