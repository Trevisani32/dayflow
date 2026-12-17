import { expect, test } from '@playwright/test';
import {
  abrirCriar,
  criarAviso,
  criarTrabalho,
  dataEmSaoPaulo,
  ehDesktop,
  entrarComContaNova,
  nota,
  painelDoAvisoPronto,
  sair,
} from './apoio';

test('seleciona cada cor pela amostra e pelo teclado', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'as cores são exercitadas no Chromium');
  await entrarComContaNova(page, request);
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: /^Aviso/ }).click();
  const painel = await painelDoAvisoPronto(page);

  for (const cor of ['amarelo', 'rosa', 'azul', 'verde']) {
    const radio = painel.getByRole('radio', { name: cor, exact: true });
    const amostra = radio.locator('xpath=following-sibling::span');
    await expect(amostra).toBeVisible();
    const caixa = await amostra.boundingBox();
    if (caixa === null) throw new Error(`A amostra ${cor} não tem caixa visível.`);
    await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await expect(radio).toBeChecked();
  }

  await painel.getByRole('radio', { name: 'amarelo', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(painel.getByRole('radio', { name: 'rosa', exact: true })).toBeChecked();
});

test('publica, fixa, edita e exclui um aviso', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarAviso(page, { texto: 'Comprar presente', cor: 'rosa' });
  await expect(page).toHaveURL(/\/avisos$/);
  const cartao = nota(page, 'Comprar presente');
  await expect(cartao).toHaveClass(/rosa/);
  await expect(cartao).toContainText('Hoje');
  const fixado = page.waitForResponse((resposta) =>
    resposta.request().method() === 'PUT' &&
    resposta.url().endsWith('/fixado') &&
    resposta.ok(),
  );
  await cartao.getByRole('button', { name: 'Fixar', exact: true }).click();
  await expect(cartao.getByRole('button', { name: 'Desafixar', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(cartao.locator('.alfinete')).toBeVisible();
  await fixado;
  await page.reload();
  await expect(nota(page, 'Comprar presente').getByRole('button', { name: 'Desafixar', exact: true })).toBeVisible();
  await nota(page, 'Comprar presente').getByRole('button', { name: 'Editar o aviso', exact: true }).click();
  const painel = await painelDoAvisoPronto(page, 'Editar aviso');
  await painel.getByLabel('Recado', { exact: true }).fill('Comprar flores');
  await painel.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText('Aviso salvo.');
  await nota(page, 'Comprar flores').getByRole('button', { name: 'Editar o aviso', exact: true }).click();
  const editar = await painelDoAvisoPronto(page, 'Editar aviso');
  await editar.getByRole('button', { name: 'Excluir aviso', exact: true }).click();
  await editar.getByRole('button', { name: 'Excluir de vez', exact: true }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText('Aviso excluído.');
  await expect(page.locator('.mural')).toContainText('Nenhum aviso neste espaço.');
});

test('fixados primeiro e no Hoje', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarAviso(page, { texto: 'Aviso alfa' });
  await criarAviso(page, { texto: 'Aviso beta' });
  await expect(page.locator('article.nota-p').first()).toContainText('Aviso beta');
  await nota(page, 'Aviso alfa').getByRole('button', { name: 'Fixar', exact: true }).click();
  await expect(page.locator('article.nota-p').first()).toContainText('Aviso alfa');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /^Avisos fixados/ })).toBeVisible();
  await expect(page.locator('.mural.mini')).toContainText('Aviso alfa');
  await expect(page.locator('.mural.mini')).not.toContainText('Aviso beta');
  await page.locator('.mural.mini').getByRole('button', { name: 'Desafixar', exact: true }).click();
  await expect(page.locator('section.b-3').filter({ has: page.getByRole('heading', { name: /^Avisos fixados/ }) })).toContainText('Nenhum aviso fixado.');
});

test('validade aparece na nota', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const validade = dataEmSaoPaulo(3);
  await criarAviso(page, { texto: 'Válido', validade });
  await expect(nota(page, 'Válido')).toContainText(`até ${validade.slice(8)}/${validade.slice(5, 7)}`);
  const criar = page.getByRole('button', { name: 'Aviso', exact: true });
  await criar.click();
  const painel = await painelDoAvisoPronto(page);
  await painel.getByLabel('Recado', { exact: true }).fill('Passado');
  await painel.locator('input[type=date]').fill(dataEmSaoPaulo(-1));
  await painel.getByRole('button', { name: 'Publicar aviso', exact: true }).click();
  await expect(painel.locator('#erro-validade-aviso')).toContainText('Escolha hoje ou uma data futura.');
});

test('busca acha o aviso e abre o painel', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarAviso(page, { texto: 'Termo único de aviso' });
  await page.getByRole('button', { name: 'Busca rápida', exact: true }).click();
  await page.getByRole('combobox', { name: 'Buscar', exact: true }).fill('Termo único');
  const resultado = page.getByRole('option', { name: /Termo único de aviso/ });
  await expect(resultado).toContainText('Pessoal');
  await resultado.click();
  await painelDoAvisoPronto(page, 'Editar aviso');
  await expect(page).toHaveURL(/\/avisos$/);
});

test('Ctrl+K logo depois de publicar abre a busca sem derrubar a página', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'o atalho de teclado é exercitado no Chromium');
  let caiu = false;
  page.on('crash', () => {
    caiu = true;
  });
  await entrarComContaNova(page, request);
  await criarAviso(page, { texto: 'Recado rápido' });
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('combobox', { name: 'Buscar', exact: true })).toBeFocused();
  await page.keyboard.type('Recado rápido');
  await expect(page.getByRole('option', { name: /Recado rápido/ })).toBeVisible();
  expect(caiu).toBe(false);
});

test('a ação Novo aviso da busca abre o formulário', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'a busca de ações é exercitada no Chromium');
  await entrarComContaNova(page, request);
  await page.getByRole('button', { name: 'Busca rápida', exact: true }).click();
  await page.getByRole('combobox', { name: 'Buscar', exact: true }).fill('novo av');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Novo aviso', exact: true })).toBeFocused();
});

test('o seletor filtra o quadro de avisos', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'o seletor desktop é exercitado no Chromium');
  await entrarComContaNova(page, request);
  await criarTrabalho(page, 'Loja');
  await criarAviso(page, { texto: 'Recado exclusivo pessoal' });
  await criarAviso(page, { texto: 'Recado exclusivo loja', espaco: 'Loja' });
  await page.getByRole('group', { name: 'Espaço', exact: true }).getByRole('button', { name: 'Pessoal', exact: true }).click();
  await expect(nota(page, 'Recado exclusivo pessoal')).toBeVisible();
  await expect(nota(page, 'Recado exclusivo loja')).toHaveCount(0);
  await page.getByRole('group', { name: 'Espaço', exact: true }).getByRole('button', { name: 'Trabalho', exact: true }).click();
  await expect(nota(page, 'Recado exclusivo loja')).toBeVisible();
  await expect(nota(page, 'Recado exclusivo pessoal')).toHaveCount(0);
});

test('outra conta não vê o aviso', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'duas contas são verificadas no Chromium');
  await entrarComContaNova(page, request);
  const id = await criarAviso(page, { texto: 'Segredo de A' });
  await sair(page);
  await entrarComContaNova(page, request);
  await page.goto('/avisos');
  await expect(page.locator('.mural')).not.toContainText('Segredo de A');
  await page.goto(`/avisos?aviso=${id}`);
  await expect(page.getByRole('dialog', { name: 'Editar aviso', exact: true })).toContainText('Esse aviso não existe mais.');
});
