import { expect, test } from '@playwright/test';
import { entrarComContaNova } from './apoio';
import { entrarNoHoje, painelDoTrabalhoPronto } from './apoio';

test('Ctrl+K, barra, Enter e Esc controlam a busca rápida', async ({ page }) => {
  await entrarNoHoje(page);
  await page.keyboard.press('Control+K');
  const busca = page.getByLabel('Buscar');
  await expect(busca).toBeVisible();
  await expect
    .poll(() =>
      page.locator('.mat-mdc-dialog-surface').evaluate((elemento) =>
        elemento.scrollWidth <= elemento.clientWidth,
      ),
    )
    .toBe(true);
  await busca.fill('apar');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/aparencia$/);
  const botaoBusca = page.getByRole('button', { name: 'Busca rápida' });
  await botaoBusca.click();
  await expect(busca).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(busca).toBeHidden();
  await expect(botaoBusca).toBeFocused();
  await expect(page.locator('.cdk-overlay-pane')).toHaveCount(0);
  await page.keyboard.press('/');
  await expect(busca).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.cdk-overlay-pane')).toHaveCount(0);

  const nome = `Busca ${Date.now()}`;
  await page.goto('/configuracao');
  await page.getByRole('button', { name: 'Adicionar trabalho' }).click();
  await painelDoTrabalhoPronto(page, 'Novo trabalho');
  await page.getByLabel('Nome').fill(nome);
  const criado = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' &&
      resposta.url().includes('/api/espacos') &&
      resposta.status() === 201,
  );
  await page.getByRole('button', { name: 'Criar trabalho' }).click();
  await criado;
  await expect(page.locator('.cdk-overlay-pane')).toHaveCount(0);
  await page.goto('/');
  await page.getByRole('button', { name: 'Busca rápida' }).click();
  await expect(busca).toBeVisible();
  await busca.fill(nome);
  const encontrado = page.getByRole('option', { name: new RegExp(`${nome}.*Trabalho`) });
  await expect(encontrado).toBeVisible();
  // O painel entra com animação: as duas caixas são medidas no mesmo quadro.
  const desalinhamento = await encontrado.evaluate((item) => {
    const centro = (seletor: string) => {
      const caixa = item.querySelector(seletor)!.getBoundingClientRect();
      return caixa.top + caixa.height / 2;
    };
    return Math.abs(centro('.bolinha') - centro('.resultado-texto > span'));
  });
  expect(desalinhamento).toBeLessThan(4);
  await encontrado.click();
  await expect(page.getByRole('button', { name: nome, exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('a busca abre o registro de tempo, liga o cronômetro e encontra Desempenho', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await page.goto('/');
  await page.getByRole('button', { name: 'Busca rápida', exact: true }).click();
  const busca = page.getByLabel('Buscar');
  await busca.fill('Registrar tempo');
  await page.getByRole('option', { name: /Registrar tempo/ }).click();
  await expect(page.getByRole('dialog', { name: 'Registrar tempo', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.getByRole('button', { name: 'Busca rápida' }).click(); await busca.fill('Iniciar o cronômetro');
  await page.getByRole('option', { name: /Iniciar o cronômetro/ }).click();
  await expect(page.getByRole('group', { name: 'Cronômetro', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Busca rápida' }).click(); await busca.fill('Desempenho');
  await page.getByRole('option', { name: /Desempenho/ }).click();
  await expect(page).toHaveURL(/\/desempenho$/);
  await expect(page.getByRole('button', { name: 'Registrar tempo', exact: true })).toBeVisible();
});
