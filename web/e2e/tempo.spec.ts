import { expect, test } from '@playwright/test';
import { abrirCriar, acessoDaConta, criarAtividade, criarTrabalho, entrarComContaNova, painelDaAtividadePronto, pilula, registrarTempo } from './apoio';

test('registra tempo de um trabalho e o cartão mostra as horas', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const trabalho = `Tempo ${Date.now()}`;
  await criarTrabalho(page, trabalho);
  await page.goto('/desempenho');
  await page.getByRole('button', { name: 'Registrar tempo', exact: true }).click();
  await registrarTempo(page, { horas: '1', minutos: '30', espaco: trabalho });
  await expect(page.locator('.aviso-rapido').last()).toContainText(`Tempo registrado: 1 h 30 min em ${trabalho}.`);
  await expect(page.getByRole('button', { name: new RegExp(`${trabalho}.*1,5 h`) })).toBeVisible();
});

test('Registrar tempo não impede abrir a busca rápida no Chromium', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'o atalho é exercitado no Chromium');
  let caiu = false;
  page.on('crash', () => {
    caiu = true;
  });
  await entrarComContaNova(page, request);
  await page.goto('/desempenho');
  await page.getByRole('button', { name: 'Registrar tempo', exact: true }).click();
  await registrarTempo(page, { horas: '0', minutos: '45', espaco: 'Pessoal' });
  await expect(page.locator('.aviso-rapido').last()).toContainText('Tempo registrado: 45 min em Pessoal.');
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('combobox', { name: 'Buscar', exact: true })).toBeFocused();
  await page.keyboard.type('Desempenho');
  await expect(page.getByRole('option', { name: /Desempenho/ }).first()).toBeVisible();
  expect(caiu).toBe(false);
});

test('cronometra uma atividade, sobrevive ao recarregamento e registra ao parar', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarAtividade(page, { titulo: 'Cronometrada' });
  await page.goto('/atividades');
  await page.getByRole('button', { name: 'Cronometrada', exact: true }).click();
  const painel = await painelDaAtividadePronto(page, 'Cronometrada');
  await painel.getByRole('button', { name: 'Cronometrar', exact: true }).click();
  await painel.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(pilula(page)).toContainText('Cronometrada');
  await page.reload();
  await expect(pilula(page)).toContainText('Cronometrada');
  await pilula(page).getByRole('button', { name: 'Parar', exact: true }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText('Tempo registrado:');
  await page.goto('/atividades');
  await page.getByRole('button', { name: 'Cronometrada', exact: true }).click();
  const painelReaberto = page.getByRole('dialog', { name: 'Cronometrada', exact: true });
  await expect(painelReaberto).toContainText('1 min registrados');
  await expect(painelReaberto).toContainText('Últimos registros');
});

test('mostra cronômetro ligado em outro aparelho depois da visibilidade', async ({ page, request }) => {
  const conta = await entrarComContaNova(page, request);
  const acesso = await acessoDaConta(request, conta);
  const resposta = await request.post('/api/tempo/cronometro', {
    headers: acesso.cabecalhos,
    data: { espacoId: acesso.pessoalId, atividadeId: null },
  });
  expect(resposta.ok()).toBeTruthy();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(pilula(page)).toBeVisible();
});

test('valida duração e dia futuro no painel de tempo', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const abrir = await abrirCriar(page);
  await abrir.getByRole('button', { name: /^Tempo/ }).click();
  const painel = page.getByRole('dialog', { name: 'Registrar tempo', exact: true });
  await painel.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(painel).toContainText('Informe as horas ou os minutos.');
  await painel.getByLabel('Horas', { exact: true }).fill('24');
  await painel.getByLabel('Minutos', { exact: true }).fill('1');
  await painel.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(painel).toContainText('No máximo 24 horas por registro.');
  await expect(painel.getByLabel('Horas', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(painel.getByLabel('Minutos', { exact: true })).toHaveAttribute('aria-invalid', 'true');
});

test('excluir atividade mantém o tempo sem atividade no desempenho', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const titulo = 'Atividade com tempo';
  await criarAtividade(page, { titulo });
  await page.goto('/atividades');
  await page.getByRole('button', { name: titulo, exact: true }).click();
  const painel = await painelDaAtividadePronto(page, titulo);
  await painel.getByRole('button', { name: 'Informar o tempo', exact: true }).click();
  await registrarTempo(page, { horas: '1', minutos: '0', espaco: 'Pessoal', atividade: titulo });
  await page.goto('/atividades');
  await page.getByRole('button', { name: titulo, exact: true }).click();
  const painelDaAtividade = page.getByRole('dialog', { name: titulo, exact: true });
  await painelDaAtividade.getByRole('button', { name: 'Excluir', exact: true }).click();
  await painelDaAtividade.getByRole('button', { name: 'Excluir de vez', exact: true }).click();
  await page.goto('/desempenho');
  await page.getByText('Sem atividade', { exact: true }).first().waitFor();
});

test('edita e exclui um registro em dois passos', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await page.goto('/desempenho');
  await page.getByRole('button', { name: 'Registrar tempo', exact: true }).click();
  await registrarTempo(page, { horas: '1', minutos: '0', espaco: 'Pessoal' });
  await page.getByRole('button', { name: /^Editar o registro/ }).click();
  const painel = page.getByRole('dialog', { name: 'Editar registro', exact: true });
  await painel.getByLabel('Horas', { exact: true }).fill('0'); await painel.getByLabel('Minutos', { exact: true }).fill('45');
  await painel.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.getByRole('button', { name: /^Editar o registro/ }).click();
  await page.getByRole('button', { name: 'Excluir registro', exact: true }).click();
  await page.getByRole('button', { name: 'Excluir de vez', exact: true }).click();
});

test('excluir atividade cronometrada remove a pílula sem visibilidade', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const titulo = 'Excluir enquanto cronometra';
  await criarAtividade(page, { titulo });
  await page.goto('/atividades'); await page.getByRole('button', { name: titulo, exact: true }).click();
  const painel = await painelDaAtividadePronto(page, titulo); await painel.getByRole('button', { name: 'Cronometrar', exact: true }).click();
  await painel.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(pilula(page)).toBeVisible();
  await page.getByRole('button', { name: titulo, exact: true }).click();
  const painelReaberto = page.getByRole('dialog', { name: titulo, exact: true });
  await painelReaberto.getByRole('button', { name: 'Excluir', exact: true }).click(); await painelReaberto.getByRole('button', { name: 'Excluir de vez', exact: true }).click();
  await expect(pilula(page)).toBeHidden();
});

test('parar um cronômetro desatualizado recarrega o atual', async ({ page, request }) => {
  const conta = await entrarComContaNova(page, request);
  const acesso = await acessoDaConta(request, conta);
  await expect(pilula(page)).toBeHidden();
  const ligado = await request.post('/api/tempo/cronometro', {
    headers: acesso.cabecalhos,
    data: { espacoId: acesso.pessoalId, atividadeId: null },
  });
  expect(ligado.ok()).toBeTruthy();
  await page.reload(); await expect(pilula(page)).toBeVisible();
  const estado = await ligado.json() as { cronometro: { iniciadoEm: string } };
  const parado = await request.post('/api/tempo/cronometro/parar', {
    headers: acesso.cabecalhos,
    data: { iniciadoEm: estado.cronometro.iniciadoEm },
  });
  expect(parado.ok()).toBeTruthy();
  const outro = await request.post('/api/tempo/cronometro', {
    headers: acesso.cabecalhos,
    data: { espacoId: acesso.pessoalId, atividadeId: null },
  });
  expect(outro.ok()).toBeTruthy();
  await pilula(page).getByRole('button', { name: 'Parar', exact: true }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText('O cronômetro já foi parado.');
  await expect(pilula(page)).toBeVisible();
});
