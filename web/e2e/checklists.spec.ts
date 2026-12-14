import { expect, test } from '@playwright/test';
import { criarAtividade, criarLista, ehDesktop, entrarComContaNova, painelDaListaPronto, sair } from './apoio';

test('cria com itens, marca, desmarca tudo e exclui', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarLista(page, { nome: 'Mercado', itens: ['Arroz', 'Feijão', 'Café'] });
  const secao = page.locator('.listas .bloco', { hasText: 'Mercado' });
  await expect(secao).toContainText('0/3');
  const marcado = page.waitForResponse((resposta) =>
    resposta.request().method() === 'PUT' &&
    /\/api\/listas\/\d+\/itens\/\d+$/.test(new URL(resposta.url()).pathname) &&
    resposta.ok(),
  );
  await secao.getByRole('checkbox', { name: 'Arroz', exact: true }).check();
  await expect(secao).toContainText('1/3');
  await marcado;
  await page.reload();
  await expect(secao).toContainText('1/3');
  const campo = secao.getByLabel('Novo item em Mercado', { exact: true });
  await campo.fill('Sal');
  await campo.press('Enter');
  await expect(secao).toContainText('1/4');
  await expect(campo).toBeFocused();
  await secao.getByRole('button', { name: 'Remover Café', exact: true }).click();
  await secao.getByRole('button', { name: 'Desmarcar tudo', exact: true }).click();
  await expect(secao).toContainText('0/3');
  await secao.getByRole('button', { name: 'Editar lista', exact: true }).click();
  const painel = await painelDaListaPronto(page, 'Editar lista');
  await painel.getByRole('button', { name: 'Excluir lista', exact: true }).click();
  await painel.getByRole('button', { name: 'Excluir de vez', exact: true }).click();
  await expect(page.locator('.listas')).toContainText('Nenhuma lista neste espaço.');
});

test('linha rápida cria a lista no espaço padrão', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await page.goto('/checklists');
  const campo = page.getByLabel('Nova lista em Pessoal', { exact: true });
  await campo.fill('Rápida');
  await page.getByRole('button', { name: 'Criar', exact: true }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText('Lista criada.');
  await expect(page.locator('.listas .bloco')).toContainText('Rápida');
  await expect(page.locator('.listas .bloco')).toContainText('0/0');
  await expect(campo).toHaveValue('');
});

test('reordena itens no painel e a ordem fica', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarLista(page, { nome: 'Ordem', itens: ['A', 'B', 'C'] });
  await page.getByRole('button', { name: 'Editar lista', exact: true }).click();
  const painel = await painelDaListaPronto(page, 'Editar lista');
  await painel.getByRole('button', { name: 'Subir C', exact: true }).click();
  await expect(painel.locator('.item-l .item span')).toHaveText(['A', 'C', 'B']);
  await expect(painel.getByRole('button', { name: 'Subir C', exact: true })).toBeFocused();
  await painel.getByRole('button', { name: 'Subir C', exact: true }).click();
  await expect(painel.getByRole('button', { name: 'Descer C', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.listas .bloco')).toContainText(/C[\s\S]*A[\s\S]*B/);
  await page.reload();
  await expect(page.locator('.listas .bloco')).toContainText(/C[\s\S]*A[\s\S]*B/);
});

test('busca acha a lista e abre o painel com os itens', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarLista(page, { nome: 'Viagem singular', itens: ['Passaporte'] });
  await page.getByRole('button', { name: 'Busca rápida', exact: true }).click();
  await page.getByRole('combobox', { name: 'Buscar', exact: true }).fill('Viagem singular');
  await page.getByRole('option', { name: /Viagem singular/ }).click();
  const painel = await painelDaListaPronto(page, 'Editar lista');
  await expect(painel).toContainText('Passaporte');
  await painel.getByRole('checkbox', { name: 'Passaporte', exact: true }).check();
  await page.keyboard.press('Escape');
  await expect(page.locator('.listas .bloco')).toContainText('1/1');
});

test('a atividade continua com o checklist de sempre', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'o checklist da atividade é exercitado no Chromium');
  await entrarComContaNova(page, request);
  await criarAtividade(page, { titulo: 'Atividade com itens' });
  await page.getByRole('button', { name: 'Atividade com itens', exact: true }).click();
  const painel = page.getByRole('dialog', { name: 'Atividade com itens', exact: true });
  const campo = painel.getByLabel('Novo item do checklist', { exact: true });
  await campo.fill('Item');
  await campo.press('Enter');
  await page.getByRole('checkbox', { name: 'Item', exact: true }).check();
  await expect(campo).toBeVisible();
  await expect(painel.getByRole('button', { name: /^Subir / })).toHaveCount(0);
  await expect(painel.getByRole('button', { name: /^Descer / })).toHaveCount(0);
});

test('outra conta não vê a lista', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'duas contas são verificadas no Chromium');
  await entrarComContaNova(page, request);
  const id = await criarLista(page, { nome: 'Segredo de A' });
  await sair(page);
  await entrarComContaNova(page, request);
  await page.goto('/checklists');
  await expect(page.locator('.listas')).not.toContainText('Segredo de A');
  await page.goto(`/checklists?lista=${id}`);
  await expect(page.getByRole('dialog', { name: 'Editar lista', exact: true })).toContainText('Essa lista não existe mais.');
});
