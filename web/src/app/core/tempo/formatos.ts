const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export function textoDasHoras(horas: number): string {
  return `${numero.format(Math.round(horas * 10) / 10)} h`;
}

export function umaCasa(valor: number): string {
  return numero.format(Math.round(valor * 10) / 10);
}

export function textoDosMinutos(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return `${horas} h${resto ? ` ${resto} min` : ''}`;
}

export function relogioDecorrido(ms: number): string {
  const segundos = Math.max(0, Math.floor(ms / 1000));
  const horas = Math.floor(segundos / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  const resto = segundos % 60;
  const mm = String(minutos).padStart(2, '0');
  const ss = String(resto).padStart(2, '0');
  return horas ? `${horas}:${mm}:${ss}` : `${mm}:${ss}`;
}
