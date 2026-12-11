export function dataPorExtenso(data: Date): string {
  const texto = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(data);
  return texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1);
}
