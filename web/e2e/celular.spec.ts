import { expect, test } from '@playwright/test';
import { acessoDaConta, pilula } from './apoio';
import { criarAviso, criarContaFixa, criarLancamento, criarLista, entrarComContaNova, entrarNoHoje, semRolagemHorizontal } from './apoio';

test('Hoje não tem rolagem horizontal e lateral fica escondida', async ({ page }) => {
  await entrarNoHoje(page);
  await semRolagemHorizontal(page);
  await expect(page.locator('.lateral')).toBeHidden();
});

test('pílula do cronômetro fica à esquerda e acima da barra inferior', async ({ page, request }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const conta = await entrarComContaNova(page, request);
  const acesso = await acessoDaConta(request, conta);
  const resposta = await request.post('/api/tempo/cronometro', {
    headers: acesso.cabecalhos,
    data: { espacoId: acesso.pessoalId, atividadeId: null },
  });
  expect(resposta.ok()).toBeTruthy();
  await page.reload();
  const caixa = await pilula(page).boundingBox();
  const barra = await page.locator('.inferior').boundingBox();
  expect(caixa).not.toBeNull(); expect(barra).not.toBeNull();
  expect(caixa!.x).toBeLessThan(page.viewportSize()!.width / 2);
  expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(barra!.y);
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
  await expect(page.locator('.inferior a span')).toHaveText(['Hoje', 'Quadro', 'Agenda', 'Metas', 'Mais']);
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
  await page.getByRole('button', { name: 'Adicionar trabalho', exact: true }).click();
  await expect(page.locator('.painel-baixo')).toBeVisible();
  await expect(page.locator('.painel-baixo')).toHaveCSS('width', '375px');
});
test('navegação inferior com cinco itens não se sobrepõe a 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await entrarNoHoje(page);
  const limites = await page.locator('.inferior a span').evaluateAll((elementos) => elementos.map((elemento) => {
    const retangulo = elemento.getBoundingClientRect();
    return { esquerda: retangulo.left, direita: retangulo.right, cima: retangulo.top, baixo: retangulo.bottom };
  }));
  for (let indice = 1; indice < limites.length; indice += 1) {
    const anterior = limites[indice - 1]!; const atual = limites[indice]!;
    const sobrepoe = atual.esquerda < anterior.direita && atual.direita > anterior.esquerda && atual.cima < anterior.baixo && atual.baixo > anterior.cima;
    expect(sobrepoe).toBe(false);
  }
});
test('Mais leva a Desempenho, Avisos, Checklists, Finanças, Configuração e Aparência', async ({ page }) => {
  await entrarNoHoje(page);
  await page.locator('.inferior').getByRole('link', { name: 'Mais', exact: true }).click();
  await expect(page).toHaveURL(/\/mais$/);
  await expect(page.getByRole('heading', { name: 'Mais', exact: true })).toBeVisible();
  await expect(page.locator('.mais-g a')).toHaveCount(6);
  await expect(page.locator('.mais-g a').first()).toContainText('Tempo e entregas');
  await page.locator('.mais-g a', { hasText: 'Recados do mural' }).click();
  await expect(page).toHaveURL(/\/avisos$/);
  await expect(page.locator('.inferior').getByRole('link', { name: 'Mais', exact: true })).toHaveAttribute('aria-current', 'page');
});
test('Finanças não tem rolagem horizontal', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarLancamento(page, { descricao: 'Mercado', valor: '12,50', categoria: 'Mercado' });
  await criarLancamento(page, { descricao: 'Lazer', valor: '8,50', categoria: 'Lazer' });
  await criarLancamento(page, { descricao: 'Cinema', valor: '25', categoria: 'Lazer' });
  await criarContaFixa(page, { descricao: 'Luz', valor: '120', dia: '10' });
  await criarContaFixa(page, { descricao: 'Internet', valor: '90', dia: '20' });
  await semRolagemHorizontal(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await semRolagemHorizontal(page);
});
test('Configuração com categorias não tem rolagem horizontal', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await page.goto('/configuracao?secao=categorias');
  await expect(page.getByRole('heading', { name: 'Categorias das finanças', exact: true })).toBeVisible();
  await semRolagemHorizontal(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await semRolagemHorizontal(page);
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
test('Avisos não tem rolagem horizontal', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarAviso(page, { texto: 'Sem rolagem um' });
  await criarAviso(page, { texto: 'Sem rolagem dois' });
  await semRolagemHorizontal(page);
});
test('Checklists não tem rolagem horizontal', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarLista(page, { nome: 'Sem rolagem', itens: ['A', 'B', 'C'] });
  await semRolagemHorizontal(page);
});
test('Mais não tem rolagem horizontal', async ({ page }) => {
  await entrarNoHoje(page);
  await page.goto('/mais');
  await semRolagemHorizontal(page);
});
