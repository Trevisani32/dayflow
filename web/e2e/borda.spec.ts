import { expect, test } from '@playwright/test';
import { entrarNoHoje, telaPronta } from './apoio';

test('sessão vencida faz a pagina passar novamente pela borda', async ({ page }) => {
  await entrarNoHoje(page);
  await page.route('**/api/**', (rota) => rota.abort());
  await page.route('**/?ngsw-bypass=true', async (rota) => {
    if (rota.request().resourceType() === 'fetch') await rota.fulfill({ status: 401 });
    else await rota.fulfill({ status: 200, contentType: 'text/html', body: '<p id="reentrou">ok</p>' });
  });

  await page.reload();

  await expect(page).toHaveURL(/\/?ngsw-bypass=true$/);
  await expect(page.locator('#reentrou')).toBeVisible();
});

test('falha comum nao navega pela borda', async ({ page }) => {
  await entrarNoHoje(page);
  let sondas = 0;
  await page.route('**/api/**', (rota) => rota.abort());
  await page.route('**/?ngsw-bypass=true', async (rota) => {
    sondas++;
    await rota.fulfill({ status: 200, contentType: 'text/html', body: '<p>normal</p>' });
  });

  await page.reload();

  await telaPronta(page, 'Que bom te ver');
  await page.waitForTimeout(3000);
  expect(sondas).toBe(1);
  await expect(page).not.toHaveURL(/ngsw-bypass/);
});
