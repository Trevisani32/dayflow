import { expect, test } from '@playwright/test';

test('manifesto, ícones e service worker são publicados sem API em cache', async ({
  page,
  request,
}) => {
  const manifesto = await request.get('/manifest.webmanifest');
  expect(manifesto.headers()['content-type']).toContain('application/manifest+json');
  const dados = await manifesto.json();
  expect(dados.name).toBe('DayFlow');
  expect(dados.icons).toHaveLength(3);
  for (const icone of ['icone-192.png', 'icone-512.png', 'icone-maskable-512.png'])
    expect((await request.get(`/icons/${icone}`)).ok()).toBe(true);
  await page.goto('/entrar');
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  const sw = await request.get('/ngsw.json');
  expect(sw.ok()).toBe(true);
  const configuracao = await sw.json();
  expect(JSON.stringify(configuracao)).not.toContain('/api/');
  expect(configuracao.dataGroups ?? []).toHaveLength(0);
});
