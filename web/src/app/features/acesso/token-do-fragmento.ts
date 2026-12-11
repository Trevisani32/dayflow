export function tokenDoFragmento(fragmento: string | null): string | null {
  const token = new URLSearchParams(fragmento ?? '').get('token');
  return token?.trim() || null;
}
