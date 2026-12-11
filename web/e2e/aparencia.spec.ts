import { expect, test, type Page } from '@playwright/test';
import { entrarNoHoje } from './apoio';

async function abrirAparencia(page: Page): Promise<void> {
  await page.goto('/aparencia');
  await expect(page.getByRole('button', { name: 'Liso', exact: true })).toBeVisible();
}

async function gravarFundo(page: Page, nome: 'Liso' | 'Aurora' | 'Pontilhado'): Promise<void> {
  const gravou = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'PUT' && resposta.url().includes('/api/aparencia'),
  );
  await page.getByRole('button', { name: nome, exact: true }).click();
  await gravou;
}

// Os pontos do fundo pontilhado têm 1 px a cada 22 px: um pixel só cai no vão. A amostra
// é um quadrado de 44 px, que sempre pega pontos, comparado inteiro com o do fundo liso.
async function amostraDoFundo(page: Page): Promise<string> {
  await page.evaluate(() => document.body.replaceChildren());
  const png = await page.screenshot({ clip: { x: 40, y: 20, width: 44, height: 44 }, scale: 'css' });
  return png.toString('base64');
}

test('pinta aurora, pontilhado e imagem de fundo de fato', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'a amostragem de pixel roda no viewport desktop');
  await entrarNoHoje(page);

  await abrirAparencia(page);
  await gravarFundo(page, 'Liso');
  const liso = await amostraDoFundo(page);

  await abrirAparencia(page);
  await gravarFundo(page, 'Aurora');
  expect(await amostraDoFundo(page)).not.toBe(liso);

  await abrirAparencia(page);
  await gravarFundo(page, 'Pontilhado');
  expect(await amostraDoFundo(page)).not.toBe(liso);

  await abrirAparencia(page);
  const imagem = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const contexto = canvas.getContext('2d')!;
    contexto.fillStyle = '#d92323';
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    return new Uint8Array(
      await new Promise<ArrayBuffer>((ok) =>
        canvas.toBlob(async (blob) => ok(await blob!.arrayBuffer()), 'image/jpeg'),
      ),
    );
  });
  const enviada = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' && resposta.url().includes('/api/aparencia/fundo'),
  );
  await page
    .getByLabel('Escolher imagem de fundo')
    .setInputFiles({ name: 'fundo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(imagem) });
  await enviada;
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage.includes('blob:')),
    )
    .toBe(true);
  expect(await amostraDoFundo(page)).not.toBe(liso);

  await abrirAparencia(page);
  const restaurou = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'PUT' && resposta.url().includes('/api/aparencia'),
  );
  await page.getByRole('button', { name: 'Restaurar o padrão' }).click();
  await restaurou;
});

test('grava tema, fonte, cantos, destaque e imagem', async ({ page }) => {
  await entrarNoHoje(page);
  await page.goto('/aparencia');
  const gravouTema = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'PUT' && resposta.url().includes('/api/aparencia'),
  );
  await page.getByRole('button', { name: 'Escuro', exact: true }).click();
  await gravouTema;
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByLabel('Destaque Azul').click();
  await page.getByRole('button', { name: /Outfit/ }).click();
  const gravouAjustes = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'PUT' &&
      resposta.url().endsWith('/api/aparencia') &&
      resposta.request().postDataJSON()?.cantos === 'retos',
  );
  await page.getByRole('button', { name: 'Retos' }).click();
  await gravouAjustes;
  await expect(page.locator('html')).toHaveCSS('--acc', '#2f80ed');
  await expect(page.locator('html')).toHaveCSS('--r', '6px');
  const imagem = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 1200;
    return new Uint8Array(
      await new Promise<ArrayBuffer>((ok) =>
        canvas.toBlob(async (blob) => ok(await blob!.arrayBuffer()), 'image/jpeg'),
      ),
    );
  });
  const enviada = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' && resposta.url().includes('/api/aparencia/fundo'),
  );
  await page
    .getByLabel('Escolher imagem de fundo')
    .setInputFiles({ name: 'fundo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(imagem) });
  await enviada;
  await expect(page.locator('html')).toHaveAttribute('data-fundo', 'imagem');
  await expect(page.getByText(/Véu sobre a imagem/)).toBeVisible();
  const imagemDepoisDoReload = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'GET' && resposta.url().includes('/api/aparencia/fundo/'),
  );
  await page.reload();
  await imagemDepoisDoReload;
  await expect(page.locator('html')).toHaveAttribute('data-fundo', 'imagem');
  await expect(page.getByRole('slider', { name: /Véu sobre a imagem/ })).toBeVisible();
  const gravouVeu = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'PUT' && resposta.url().includes('/api/aparencia'),
  );
  await page.getByRole('slider', { name: /Véu sobre a imagem/ }).fill('45');
  await gravouVeu;
  const removida = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'DELETE' && resposta.url().includes('/api/aparencia/fundo'),
  );
  await page.getByRole('button', { name: 'Remover' }).click();
  await removida;
  await expect(page.locator('html')).toHaveAttribute('data-fundo', 'aurora');
  const restaurou = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'PUT' && resposta.url().includes('/api/aparencia'),
  );
  await page.getByRole('button', { name: 'Restaurar o padrão' }).click();
  await restaurou;
});

test('uma mudança ainda não gravada não desfaz a imagem enviada', async ({ page }) => {
  await entrarNoHoje(page);
  await abrirAparencia(page);

  let chegouNoServidor!: () => void;
  let liberarResposta!: () => void;
  const chegou = new Promise<void>((resolve) => (chegouNoServidor = resolve));
  const respostaLiberada = new Promise<void>((resolve) => (liberarResposta = resolve));
  await page.route('**/api/aparencia/fundo', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }
    const response = await route.fetch();
    chegouNoServidor();
    await respostaLiberada;
    await route.fulfill({ response });
  });

  const imagem = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 1200;
    return new Uint8Array(
      await new Promise<ArrayBuffer>((ok) =>
        canvas.toBlob(async (blob) => ok(await blob!.arrayBuffer()), 'image/jpeg'),
      ),
    );
  });
  await page
    .getByLabel('Escolher imagem de fundo')
    .setInputFiles({ name: 'fundo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(imagem) });
  await chegou;

  const gravouRetos = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'PUT' &&
      resposta.url().endsWith('/api/aparencia') &&
      resposta.request().postDataJSON()?.cantos === 'retos',
  );
  const imagemCarregada = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'GET' && resposta.url().includes('/api/aparencia/fundo/'),
  );
  await page.getByRole('button', { name: 'Retos' }).click();
  // Passa dos 400 ms do debounceTime; sem a fila, o PUT antigo sai neste intervalo.
  await page.waitForTimeout(800);

  liberarResposta();
  await gravouRetos;
  await page.reload();
  await imagemCarregada;
  await expect(page.locator('html')).toHaveAttribute('data-fundo', 'imagem');
  await expect(page.locator('html')).toHaveCSS('--r', '6px');

  const removida = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'DELETE' && resposta.url().endsWith('/api/aparencia/fundo'),
  );
  await page.getByRole('button', { name: 'Remover' }).click();
  await removida;
  const restaurou = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'PUT' && resposta.url().endsWith('/api/aparencia'),
  );
  await page.getByRole('button', { name: 'Restaurar o padrão' }).click();
  await restaurou;
});
