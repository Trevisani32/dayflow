import { expect, test } from '@playwright/test';
import { entrarNoHoje, painelDoTrabalhoPronto } from './apoio';

test('a bolinha da aba usa a cor do espaço', async ({ page }) => {
  await entrarNoHoje(page);

  const respostaDosEspacos = page.waitForResponse(
    (resposta) => resposta.request().method() === 'GET' && resposta.url().endsWith('/api/espacos'),
  );
  await page.reload();
  const espacos = (await respostaDosEspacos).json() as Promise<
    readonly { tipo: string; cor: string }[]
  >;
  const corDoEspaco = (await espacos).find((espaco) => espaco.tipo === 'PESSOAL')!.cor;
  const aba = page.getByRole('group', { name: 'Espaço' }).getByRole('button', { name: 'Pessoal' });
  const corDaBolinha = await aba.locator('i').evaluate((bolinha) => getComputedStyle(bolinha).backgroundColor);
  const corEsperada = await page.evaluate((cor) => {
    const amostra = document.createElement('i');
    amostra.style.backgroundColor = cor;
    document.body.append(amostra);
    const resolvida = getComputedStyle(amostra).backgroundColor;
    amostra.remove();
    return resolvida;
  }, corDoEspaco);

  expect(corDaBolinha).toBe(corEsperada);
});

test('cria, escolhe, edita, arquiva e reativa um trabalho', async ({ page }) => {
  const nome = `Loja ${Date.now()}`;
  await entrarNoHoje(page);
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
  await expect(page.getByRole('button', { name: `Editar ${nome}` })).toBeVisible();
  await page.getByRole('button', { name: `Editar ${nome}` }).click();
  await painelDoTrabalhoPronto(page, 'Editar trabalho');
  await page.getByRole('radio', { name: 'Laranja' }).check();
  const salvoComCor = page.waitForResponse(
    (resposta) => resposta.request().method() === 'PUT' && resposta.url().includes('/api/espacos/'),
  );
  await page.getByRole('button', { name: 'Salvar' }).click();
  await salvoComCor;
  await page.goto('/');
  await page.getByRole('button', { name: 'Trabalho' }).click();
  await page.getByRole('button', { name: nome, exact: true }).click();
  await expect(page.getByRole('button', { name: nome, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: nome, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/configuracao');
  await page.getByRole('button', { name: `Editar ${nome}` }).click();
  await painelDoTrabalhoPronto(page, 'Editar trabalho');
  const editado = `${nome} nova`;
  await page.getByLabel('Nome').fill(editado);
  const nomeSalvo = page.waitForResponse(
    (resposta) => resposta.request().method() === 'PUT' && resposta.url().includes('/api/espacos/'),
  );
  await page.getByRole('button', { name: 'Salvar' }).click();
  await nomeSalvo;
  await expect(page.locator('.cdk-overlay-pane')).toHaveCount(0);
  await page.getByRole('button', { name: 'Adicionar trabalho' }).click();
  const painelNovo = await painelDoTrabalhoPronto(page, 'Novo trabalho');
  const campoNome = painelNovo.getByLabel('Nome');
  await campoNome.fill(editado);
  await expect(campoNome).toHaveValue(editado);
  await painelNovo.getByRole('button', { name: 'Criar trabalho' }).click();
  await expect(painelNovo.getByText(`Já existe um espaço chamado ${editado}.`)).toBeVisible();
  await page.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: `Editar ${editado}` }).click();
  const arquivado = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' && resposta.url().includes('/arquivar') && resposta.status() === 200,
  );
  await page.getByRole('button', { name: 'Arquivar trabalho' }).click();
  await arquivado;
  await expect(page.getByText('Trabalhos arquivados')).toBeVisible();
  await page.goto('/');
  await page
    .getByRole('group', { name: 'Espaço' })
    .getByRole('button', { name: 'Trabalho', exact: true })
    .click();
  await expect(page.getByRole('button', { name: editado, exact: true })).toBeHidden();
  await page.goto('/configuracao');
  await page.locator('details.arq summary').click();
  const reativado = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' && resposta.url().includes('/reativar') && resposta.status() === 200,
  );
  await page.getByRole('button', { name: `Reativar ${editado}` }).click();
  await reativado;
  await expect(page.getByRole('button', { name: `Editar ${editado}` })).toBeVisible();
});
