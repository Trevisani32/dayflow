export function deBase64Url(texto: string): Uint8Array<ArrayBuffer> {
  const base64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const preenchido = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const decodificado = atob(preenchido);
  const bytes = new Uint8Array(new ArrayBuffer(decodificado.length));
  for (let indice = 0; indice < decodificado.length; indice += 1) {
    bytes[indice] = decodificado.charCodeAt(indice);
  }
  return bytes;
}

export function mesmosBytes(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a || a.byteLength !== b.byteLength) return false;
  const primeiro = new Uint8Array(a);
  return primeiro.every((valor, indice) => valor === b[indice]);
}
