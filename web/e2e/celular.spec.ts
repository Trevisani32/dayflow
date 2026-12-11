import { expect, test } from '@playwright/test';
import { entrarNoHoje, semRolagemHorizontal } from './apoio';

test('Hoje não tem rolagem horizontal e lateral fica escondida', async ({ page }) => {
  await entrarNoHoje(page);
  await semRolagemHorizontal(page);
  await expect(page.locator('.lateral')).toBeHidden();
});
test('Configuração não tem rolagem horizontal', async ({ page }) => {
  await entrarNoHoje(page);
  await page.goto('/configuracao');
  await semRolagemHorizontal(page);
});
test('Aparência não tem rolagem horizontal', async ({ page }) => {
  await entrarNoHoje(page);
  await page.goto('/aparencia');
  await semRolagemHorizontal(page);
});
test('navegação inferior tem quatro itens e painel abre como folha', async ({ page }) => {
  await entrarNoHoje(page);
  await expect(page.locator('.inferior a')).toHaveCount(4);
  await page.goto('/configuracao');
  await page.getByRole('button', { name: 'Adicionar trabalho' }).click();
  await expect(page.locator('.painel-baixo')).toBeVisible();
  await expect(page.locator('.painel-baixo')).toHaveCSS('width', '375px');
});
test('Atividades não tem rolagem horizontal', async ({ page }) => {
  await entrarNoHoje(page);
  await page.goto('/atividades');
  await semRolagemHorizontal(page);
});
