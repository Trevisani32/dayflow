import { expect, test } from '@playwright/test';
import { cartao, criarAtividade, dataEmSaoPaulo, ehDesktop, entrarComContaNova } from './apoio';

function titulosDaColuna(page: Parameters<typeof cartao>[0], coluna: string) {
  return page.locator(`.coluna[data-coluna="${coluna}"] .cartao b`).allTextContents();
}

test('cria pelo campo rápido, edita, marca a checklist e exclui', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await page.goto('/atividades');

  const rapido = page.locator('#nova-rapida');
  for (const titulo of ['A', 'B', 'C']) {
    await rapido.fill(titulo);
    await rapido.press('Enter');
  }
  await expect.poll(() => titulosDaColuna(page, 'A_FAZER')).toEqual(['A', 'B', 'C']);

  await cartao(page, 'A').click();
  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Descrição').fill('Linha da atividade');
  await page.getByLabel('Prazo').fill(dataEmSaoPaulo());
  await page.getByLabel('Hora').fill('14:30');
  await page.getByLabel('Etiquetas').fill('Casa, Urgente');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(cartao(page, 'A').locator('.tag')).toContainText(['Casa']);

  await page.getByLabel('Novo item do checklist').fill('Primeiro');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await page.getByLabel('Novo item do checklist').fill('Segundo');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await page.getByRole('checkbox').first().check();
  await expect(cartao(page, 'A').locator('.mini')).toContainText('1/2');
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('button', { name: 'Excluir de vez' }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText('Atividade excluída.');
  await expect(cartao(page, 'A')).toHaveCount(0);
});

test('arrasta entre colunas e dentro da coluna; a ordem fica depois de recarregar', async ({
  page,
  request,
}) => {
  test.skip(!ehDesktop(page), 'arrastar HTML5 é exercitado no Chromium desktop');
  await entrarComContaNova(page, request);
  for (const titulo of ['A', 'B', 'C']) await criarAtividade(page, { titulo });

  const reordena = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' &&
      resposta.url().endsWith('/mover') &&
      resposta.status() === 200,
  );
  await cartao(page, 'C').dragTo(cartao(page, 'A'));
  await reordena;
  await expect.poll(() => titulosDaColuna(page, 'A_FAZER')).toEqual(['C', 'A', 'B']);

  const paraFazendo = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' &&
      resposta.url().endsWith('/mover') &&
      resposta.status() === 200,
  );
  await cartao(page, 'A').dragTo(page.locator('.coluna[data-coluna="FAZENDO"] h2'));
  await paraFazendo;
  const paraFeito = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' &&
      resposta.url().endsWith('/mover') &&
      resposta.status() === 200,
  );
  await cartao(page, 'B').dragTo(page.locator('.coluna[data-coluna="FEITO"] h2'));
  await paraFeito;
  await expect.poll(() => titulosDaColuna(page, 'FAZENDO')).toEqual(['A']);
  await expect.poll(() => titulosDaColuna(page, 'FEITO')).toEqual(['B']);
  await expect(cartao(page, 'B').locator('.feito-t')).toHaveText('B');
  await expect(cartao(page, 'B')).toContainText('Concluída hoje');

  await page.reload();
  await expect.poll(() => titulosDaColuna(page, 'A_FAZER')).toEqual(['C']);
  await expect.poll(() => titulosDaColuna(page, 'FAZENDO')).toEqual(['A']);
  await expect.poll(() => titulosDaColuna(page, 'FEITO')).toEqual(['B']);
});

test('Shift e as setas movem, anunciam e Esc fecha o painel', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'atalhos de teclado são exercitados no Chromium desktop');
  await entrarComContaNova(page, request);
  await criarAtividade(page, { titulo: 'A' });
  await criarAtividade(page, { titulo: 'B' });
  const primeiro = cartao(page, 'A');
  await primeiro.focus();
  await page.keyboard.press('Shift+ArrowDown');
  await expect.poll(() => titulosDaColuna(page, 'A_FAZER')).toEqual(['B', 'A']);
  await expect(page.locator('main [aria-live="polite"]')).toHaveText('A: A fazer, posição 2 de 2.');
  await expect(primeiro).toBeFocused();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(cartao(page, 'A')).toHaveCount(1);
  await expect.poll(() => titulosDaColuna(page, 'FAZENDO')).toEqual(['A']);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'A', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'A', exact: true })).toHaveCount(0);
});

test('Mover para leva ao Feito', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarAtividade(page, { titulo: 'Concluir' });
  await cartao(page, 'Concluir').click();
  await page
    .getByRole('group', { name: 'Mover para' })
    .getByRole('button', { name: 'Feito' })
    .click();
  await expect(page.locator('.coluna[aria-label="Feito"] .cartao b')).toHaveText('Concluir');
  await expect(
    page.getByRole('group', { name: 'Mover para' }).getByRole('button', { name: 'Feito' }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('reduzir movimento não solta confete', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await entrarComContaNova(page, request);
  await criarAtividade(page, { titulo: 'Silenciosa' });
  await page.evaluate(() => {
    let adicionados = 0;
    new MutationObserver((mutacoes) => {
      for (const mutacao of mutacoes) {
        adicionados += Array.from(mutacao.addedNodes).filter(
          (no) => no instanceof Element && no.matches('.confete'),
        ).length;
      }
    }).observe(document.body, { childList: true, subtree: true });
    (window as Window & { confetesAdicionados?: () => number }).confetesAdicionados = () =>
      adicionados;
  });
  await cartao(page, 'Silenciosa').click();
  await page
    .getByRole('group', { name: 'Mover para' })
    .getByRole('button', { name: 'Feito' })
    .click();
  await expect(cartao(page, 'Silenciosa').locator('.feito-t')).toHaveText('Silenciosa');
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as Window & { confetesAdicionados: () => number }).confetesAdicionados(),
      ),
    )
    .toBe(0);
});

test('Hoje: de hoje e atrasada, conclui pelo Hoje e o anel conta', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarAtividade(page, { titulo: 'Pagar luz', prazo: dataEmSaoPaulo() });
  await criarAtividade(page, { titulo: 'Ligar para o banco', prazo: dataEmSaoPaulo(-1) });
  await criarAtividade(page, { titulo: 'Viagem', prazo: dataEmSaoPaulo(1) });
  await page.goto('/');
  await expect(page.getByText('2 atividades pedem atenção hoje.')).toBeVisible();
  await expect(page.locator('.linha b')).toHaveText(['Ligar para o banco', 'Pagar luz']);
  await expect(page.getByText('Atrasada 1 dia')).toBeVisible();
  await expect(page.locator('.linha').filter({ hasText: 'Viagem' })).toHaveCount(0);
  await expect(page.locator('.anel b')).toHaveText('0/2');
  await page.getByRole('checkbox', { name: 'Concluir: Pagar luz' }).click();
  await expect(page.getByRole('checkbox', { name: 'Concluir: Pagar luz' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.locator('.anel b')).toHaveText('1/2');
  await expect(page.locator('.anel')).toHaveAttribute('aria-label', '50% concluído');
  await expect(page.locator('.aviso-rapido').last()).toContainText('Atividade concluída.');
  await expect(page.getByText('1 atividade pede atenção hoje.')).toBeVisible();
  await page.reload();
  await expect(page.locator('.anel b')).toHaveText('1/2');
});

test('busca acha e abre; a ação Nova atividade abre o formulário', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarAtividade(page, { titulo: 'Revisar orçamento' });
  await expect(page.locator('.aviso-rapido').last()).toContainText('Atividade criada no quadro.');
  await page.getByRole('button', { name: 'Busca rápida' }).click();
  await page.getByRole('combobox', { name: 'Buscar' }).fill('orcamento');
  const resultado = page.getByRole('option', { name: /Revisar orçamento/ });
  await expect(resultado).toBeVisible();
  await expect(resultado).toContainText('Pessoal');
  await resultado.click();
  await expect(page).toHaveURL(/\/atividades$/);
  await expect(page.getByRole('dialog', { name: 'Revisar orçamento' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Busca rápida' }).click();
  await page.getByRole('combobox', { name: 'Buscar' }).fill('nova ativ');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Nova atividade' })).toBeFocused();
});

test('+ Novo ou o botão flutuante criam no espaço escolhido; o seletor filtra', async ({
  page,
  request,
}) => {
  await entrarComContaNova(page, request);
  await page.goto('/configuracao');
  await page.getByRole('button', { name: 'Adicionar trabalho' }).click();
  await page.getByLabel('Nome').fill('Loja');
  await page.getByRole('button', { name: 'Criar trabalho' }).click();
  await page.goto('/');
  await criarAtividade(page, { titulo: 'No trabalho', espaco: 'Loja' });
  await expect(cartao(page, 'No trabalho')).toBeVisible();
  const seletor = page.getByRole('group', { name: 'Espaço' });
  await seletor.getByRole('button', { name: 'Pessoal' }).click();
  await expect(cartao(page, 'No trabalho')).toHaveCount(0);
  await seletor.getByRole('button', { name: 'Trabalho' }).click();
  await expect(cartao(page, 'No trabalho')).toBeVisible();
  if (ehDesktop(page)) await expect(page.locator('.fab')).toBeHidden();
  else await expect(page.getByRole('button', { name: '+ Novo' })).toBeHidden();
});

test('trocar o espaço pelo painel tira o cartão do filtro', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'a jornada usa o seletor desktop');
  await entrarComContaNova(page, request);
  await page.goto('/configuracao');
  await page.getByRole('button', { name: 'Adicionar trabalho' }).click();
  await page.getByLabel('Nome').fill('Loja');
  await page.getByRole('button', { name: 'Criar trabalho' }).click();
  await page.goto('/');
  await criarAtividade(page, { titulo: 'Mover espaço' });
  await page
    .getByRole('group', { name: 'Espaço' })
    .getByRole('button', { name: 'Pessoal' })
    .click();
  await cartao(page, 'Mover espaço').click();
  await page.getByRole('group', { name: 'Espaço' }).getByRole('button', { name: 'Loja' }).click();
  await expect(
    page.getByRole('group', { name: 'Espaço' }).getByRole('button', { name: 'Loja' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(cartao(page, 'Mover espaço')).toHaveCount(0);
});
