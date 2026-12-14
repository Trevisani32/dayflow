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
test('navegação inferior tem cinco itens sem sobreposição e painel abre como folha', async ({ page }) => {
  await entrarNoHoje(page);
  await expect(page.locator('.inferior a')).toHaveCount(5);
  const limites = await page.locator('.inferior a span').evaluateAll((elementos) =>
    elementos.map((elemento) => {
      const retangulo = elemento.getBoundingClientRect();
      return { left: retangulo.left, right: retangulo.right };
    }),
  );
  for (let indice = 1; indice < limites.length; indice += 1) {
    expect(limites[indice]!.left).toBeGreaterThanOrEqual(limites[indice - 1]!.right);
  }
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
test('Calendário não tem rolagem horizontal', async ({ page }) => {
  await entrarNoHoje(page);
  await page.goto('/calendario');
  await semRolagemHorizontal(page);
});
