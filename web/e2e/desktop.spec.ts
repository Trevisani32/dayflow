import { expect, test } from '@playwright/test';
import { entrarNoHoje } from './apoio';

test('lateral recolhe e mantém a escolha depois de recarregar', async ({ page }) => {
  await entrarNoHoje(page);
  const botao = page.getByRole('button', { name: 'Recolher a barra lateral' });
  await botao.click();
  await expect(page.getByRole('button', { name: 'Expandir a barra lateral' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Expandir a barra lateral' })).toBeVisible();
});

test.use({ reducedMotion: 'reduce' });
test('reduzir movimento zera a transição das abas', async ({ page }) => {
  await entrarNoHoje(page);
  await expect(page.getByRole('button', { name: 'Tudo' })).toHaveCSS('transition-duration', '0s');
});
