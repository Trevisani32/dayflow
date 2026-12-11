export function sobreCor(hex: string): '#ffffff' | '#16161b' {
  const componentes = hex
    .replace('#', '')
    .match(/.{2}/g)
    ?.map((valor) => Number.parseInt(valor, 16)) ?? [0, 0, 0];
  const [vermelho, verde, azul] = componentes.map((valor) => {
    const normalizado = valor / 255;
    return normalizado <= 0.03928 ? normalizado / 12.92 : ((normalizado + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * vermelho + 0.7152 * verde + 0.0722 * azul > 0.22 ? '#16161b' : '#ffffff';
}
