import { expect, test } from '@playwright/test';
import {
  criarContaFixa,
  criarLancamento,
  criarTrabalho,
  dataEmSaoPaulo,
  ehDesktop,
  entrarComContaNova,
  abrirCriar,
  painelDoLancamentoPronto,
} from './apoio';

function mesAtual(): string {
  return dataEmSaoPaulo().slice(0, 7);
}

function mesAnterior(): string {
  const [ano, mes] = mesAtual().split('-').map(Number);
  const data = new Date(Date.UTC(mes === 1 ? ano - 1 : ano, mes === 1 ? 11 : mes - 2, 1));
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, '0')}`;
}

function diaDoAmanha(): { dia: string; inicio: 'Este mês' | 'Próximo mês' } {
  const hoje = dataEmSaoPaulo();
  const amanha = dataEmSaoPaulo(1);
  return {
    dia: amanha.slice(8),
    inicio: hoje.slice(0, 7) === amanha.slice(0, 7) ? 'Este mês' : 'Próximo mês',
  };
}

async function abrirMesDaConta(
  page: import('@playwright/test').Page,
  inicio: 'Este mês' | 'Próximo mês',
): Promise<void> {
  if (inicio === 'Próximo mês')
    await page.getByRole('button', { name: 'Próximo mês', exact: true }).click();
}

test('lança uma despesa nova e a vê no mês', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: 'Lançamento Receita ou despesa', exact: true }).click();
  const painel = await painelDoLancamentoPronto(page);
  await painel.getByLabel('Descrição', { exact: true }).fill('Supermercado');
  await painel.getByLabel('Valor (R$)', { exact: true }).fill('412,35');
  await painel
    .getByLabel('Categoria', { exact: true })
    .selectOption({ label: '+ Nova categoria…' });
  await painel.getByLabel('Nome da nova categoria', { exact: true }).fill('Feira livre');
  await painel.getByRole('button', { name: 'Lançar', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/financas\\?mes=${mesAtual()}$`));
  await expect(page.locator('.aviso-rapido').last()).toContainText('Lançamento registrado.');
  await expect(page.locator('table.stack')).toContainText('Feira livre');
  await expect(page.locator('table.stack')).toContainText('−R$ 412,35');
  await expect(page.locator('.numeros')).toContainText('R$ 412,35');
  await expect(
    page.getByRole('heading', { name: /^Despesas por categoria\b/u }).locator('..'),
  ).toContainText('Feira livre');
});

test('paga uma conta fixa e desfaz o pagamento ao excluir o lançamento', async ({
  page,
  request,
}) => {
  await entrarComContaNova(page, request);
  const quando = diaDoAmanha();
  await criarContaFixa(page, {
    descricao: 'Aluguel',
    valor: '2100',
    dia: quando.dia,
    inicio: quando.inicio,
  });
  await abrirMesDaConta(page, quando.inicio);
  await expect(page.locator('.aviso-rapido').last()).toContainText(
    'Aluguel entrou nas contas fixas',
  );
  const linha = page.locator('app-conta-linha').filter({ hasText: 'Aluguel' });
  await linha.getByRole('button', { name: 'Paguei', exact: true }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText(
    'Aluguel paga. O lançamento entrou no mês.',
  );
  await expect(linha.locator('.ok-t')).toContainText('Paga');
  await expect(
    page.locator('.numeros .num').filter({ hasText: 'Contas a pagar no mês' }),
  ).toContainText('R$ 0,00');
  await expect(page.locator('.numeros .num').filter({ hasText: 'Despesas' })).toContainText(
    'R$ 2.100,00',
  );
  await page.getByRole('button', { name: 'Editar Aluguel', exact: true }).last().click();
  const painel = await painelDoLancamentoPronto(page, 'Editar lançamento');
  await painel.getByRole('button', { name: 'Excluir lançamento', exact: true }).click();
  await expect(
    page
      .locator('app-conta-linha')
      .filter({ hasText: 'Aluguel' })
      .getByRole('button', { name: 'Paguei', exact: true }),
  ).toBeVisible();
});

test('abre a busca logo depois de lançar sem derrubar o Chromium', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'o atalho Ctrl+K é exercitado no desktop');
  let caiu = false;
  page.on('crash', () => {
    caiu = true;
  });
  await entrarComContaNova(page, request);
  await criarLancamento(page, { descricao: 'Supermercado', valor: '12,50', categoria: 'Mercado' });
  await page.keyboard.press('Control+k');
  const campo = page.getByRole('combobox', { name: 'Buscar', exact: true });
  await expect(campo).toBeFocused();
  await campo.fill('Supermercado');
  await expect(page.getByRole('option', { name: /^Supermercado\b/u }).first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Editar lançamento', exact: true })).toBeVisible();
  expect(caiu).toBe(false);
});

test('abre a busca logo depois de criar conta fixa', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'o atalho Ctrl+K é exercitado no desktop');
  let caiu = false;
  page.on('crash', () => {
    caiu = true;
  });
  await entrarComContaNova(page, request);
  await criarContaFixa(page, { descricao: 'Academia', valor: '99', dia: '10' });
  await page.keyboard.press('Control+k');
  const campo = page.getByRole('combobox', { name: 'Buscar', exact: true });
  await expect(campo).toBeFocused();
  await campo.fill('Academia');
  await expect(page.getByRole('option', { name: /^Academia\b/u }).first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Editar conta fixa', exact: true })).toBeVisible();
  expect(caiu).toBe(false);
});

test('paga conta cujo valor varia', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const quando = diaDoAmanha();
  await criarContaFixa(page, {
    descricao: 'Luz',
    valor: '238,40',
    dia: quando.dia,
    varia: true,
    inicio: quando.inicio,
  });
  await abrirMesDaConta(page, quando.inicio);
  await page
    .locator('app-conta-linha')
    .filter({ hasText: 'Luz' })
    .getByRole('button', { name: 'Paguei', exact: true })
    .click();
  const painel = page.getByRole('dialog', { name: 'Pagar Luz', exact: true });
  await painel.getByLabel('Quanto veio este mês (R$)', { exact: true }).fill('251,30');
  await painel.getByRole('button', { name: 'Marcar como paga', exact: true }).click();
  await expect(page.locator('app-conta-linha').filter({ hasText: 'Luz' })).toContainText(
    'R$ 251,30',
  );
});

test('gerencia categorias na Configuração pela busca', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await page.keyboard.press('Control+k');
  const busca = page.getByRole('combobox', { name: 'Buscar', exact: true });
  await busca.fill('Categorias das finanças');
  await expect(
    page.getByRole('option', { name: /^Categorias das finanças/u }).first(),
  ).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/configuracao/);
  await expect(
    page.getByRole('heading', { name: 'Categorias das finanças', exact: true }),
  ).toBeFocused();
  const tipoDeCategoria = page.getByRole('group', {
    name: 'Tipo de categoria',
    exact: true,
  });
  await tipoDeCategoria.getByRole('button', { name: /^Receitas/u }).click();
  await expect(tipoDeCategoria.getByRole('button', { name: /^Receitas/u })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.cats')).toContainText('Salário');
  await tipoDeCategoria.getByRole('button', { name: /^Despesas/u }).click();
  await page.getByRole('button', { name: 'Nova categoria', exact: true }).click();
  const painel = page.getByRole('dialog', { name: 'Nova categoria', exact: true });
  await painel.getByLabel('Nome', { exact: true }).fill('Aluguel');
  await painel
    .getByLabel('Dentro de (opcional)', { exact: true })
    .selectOption({ label: 'Moradia' });
  await painel.getByRole('button', { name: 'Criar categoria', exact: true }).click();
  await expect(page.locator('.cats')).toContainText('Moradia › Aluguel');
  await page.getByRole('button', { name: 'Editar Moradia', exact: true }).click();
  const editar = page.getByRole('dialog', { name: 'Editar categoria', exact: true });
  await editar.getByRole('button', { name: 'Arquivar', exact: true }).click();
  const arquivadas = page.locator('details.arq');
  await expect(arquivadas).toContainText('Moradia');
  await expect(arquivadas).toContainText('Moradia › Aluguel');
  await arquivadas.locator('summary').click();
  await arquivadas.getByRole('button', { name: 'Editar Moradia', exact: true }).click();
  const arquivada = page.getByRole('dialog', { name: 'Categoria arquivada', exact: true });
  await arquivada.getByRole('button', { name: 'Reativar', exact: true }).click();
  await expect(page.locator('details.arq')).toHaveCount(0);
  await expect(page.locator('.cats')).toContainText('Moradia › Aluguel');
});

test('destaca orçamento estourado sem ficar invisível', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await page.goto('/financas');
  await page.getByRole('button', { name: 'Definir limites', exact: true }).click();
  const painel = page.getByRole('dialog', { name: 'Orçamento do mês', exact: true });
  await painel.getByLabel('Lazer', { exact: true }).fill('100');
  await painel.getByRole('button', { name: 'Salvar orçamento', exact: true }).click();
  await criarLancamento(page, { descricao: 'Cinema', valor: '150', categoria: 'Lazer' });
  const linha = page
    .locator('app-barras-com-tabela')
    .filter({ hasText: 'Orçamento' })
    .locator('.r.acima')
    .filter({ hasText: 'Lazer' });
  await expect(linha).toBeVisible();
  await expect(linha).toContainText('R$ 100,00');
  await expect(
    linha.evaluate((elemento) => {
      const estilo = getComputedStyle(elemento);
      return (
        estilo.position === 'static' &&
        estilo.opacity === '1' &&
        estilo.animationName === 'none' &&
        elemento.getBoundingClientRect().height > 9
      );
    }),
  ).resolves.toBe(true);
});

test('trabalho não tem finanças e volta ao Pessoal', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarTrabalho(page, 'Loja');
  await page.goto('/');
  await page
    .getByRole('group', { name: 'Espaço', exact: true })
    .getByRole('button', { name: 'Trabalho', exact: true })
    .click();
  await page
    .getByRole('group', { name: 'Qual trabalho', exact: true })
    .getByRole('button', { name: 'Loja', exact: true })
    .click();
  await page.goto('/financas');
  await expect(page.locator('body')).toContainText('Finanças ficam no Pessoal');
  await page.getByRole('button', { name: 'Ver as finanças do Pessoal', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Finanças', exact: true })).toBeVisible();
});

test('mostra e paga conta no Hoje', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const quando = diaDoAmanha();
  await criarContaFixa(page, {
    descricao: 'Internet',
    valor: '120',
    dia: quando.dia,
    inicio: quando.inicio,
  });
  const pago = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' &&
      /\/api\/financas\/contas-fixas\/\d+\/pagamentos$/u.test(resposta.url()),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Contas a vencer', exact: true })).toBeVisible();
  const linha = page.locator('app-conta-linha').filter({ hasText: 'Internet' });
  await linha.getByRole('button', { name: 'Paguei', exact: true }).click();
  await pago;
  await expect(linha).toHaveCount(0);
  const ateAgora = page.locator('section.b-3').last();
  await expect(ateAgora).toContainText('Despesas');
  await expect(ateAgora).toContainText('R$ 120,00');
});

test('mostra conta no calendário e abre sua edição', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const quando = diaDoAmanha();
  await criarContaFixa(page, {
    descricao: 'Aluguel',
    valor: '2100',
    dia: quando.dia,
    inicio: quando.inicio,
  });
  await page.goto('/calendario');
  if (quando.inicio === 'Próximo mês')
    await page.getByRole('button', { name: 'Próximo mês', exact: true }).click();
  await page
    .locator('.cal .cel')
    .filter({ has: page.locator('.n', { hasText: new RegExp(`^${Number(quando.dia)}$`) }) })
    .filter({ hasText: 'Aluguel' })
    .click();
  const agendaDoDia = page.locator('.cal > section.bloco');
  await expect(agendaDoDia).toContainText('Conta');
  await expect(agendaDoDia).toContainText('R$ 2.100,00');
  await agendaDoDia
    .getByRole('button', { name: 'Aluguel Pessoal R$ 2.100,00', exact: true })
    .click();
  await expect(page.getByRole('dialog', { name: 'Editar conta fixa', exact: true })).toBeVisible();
});

test('opera os três gráficos pelo teclado e pela tabela', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarLancamento(page, { descricao: 'Mercado', valor: '100', categoria: 'Mercado' });
  await criarLancamento(page, { descricao: 'Lazer', valor: '50', categoria: 'Lazer' });
  await page.mouse.move(0, 0);
  const grafico = page.locator('app-grafico-de-meses');
  await grafico.locator('rect.hit').last().focus();
  await page.keyboard.press('ArrowLeft');
  await expect(grafico.locator('.dica.on')).toContainText('Novembro');
  await expect(grafico.locator('.dica.on')).toHaveCSS('opacity', '1');
  await grafico.getByRole('button', { name: 'Ver tabela', exact: true }).click();
  await expect(grafico.locator('table.t-des tbody tr')).toHaveCount(12);
  await grafico.getByRole('button', { name: 'Ver gráfico', exact: true }).click();
  const despesas = page
    .locator('app-barras-com-tabela')
    .filter({ hasText: 'Despesas por categoria' });
  await despesas.locator('.r[role=listitem]').first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(despesas.locator('.dica.on')).toContainText('Lazer');
  await expect(despesas.locator('.dica.on')).toHaveCSS('opacity', '1');
  await despesas.getByRole('button', { name: 'Ver tabela', exact: true }).click();
  await expect(despesas.locator('table.t-des tbody tr')).toHaveCount(2);
  await page.getByRole('button', { name: 'Definir limites', exact: true }).click();
  const painel = page.getByRole('dialog', { name: 'Orçamento do mês', exact: true });
  await painel.getByLabel('Lazer', { exact: true }).fill('40');
  await painel.getByRole('button', { name: 'Salvar orçamento', exact: true }).click();
  const orcamento = page.locator('app-barras-com-tabela').filter({ hasText: 'Orçamento' });
  await orcamento.locator('.r[role=listitem]').first().focus();
  await expect(orcamento.locator('.dica.on')).toContainText('acima do limite');
  await orcamento.getByRole('button', { name: 'Ver tabela', exact: true }).click();
  await expect(orcamento.locator('table.t-des')).toContainText('Gasto');
  await expect(orcamento.locator('table.t-des')).toContainText('Limite');
});

test('busca lançamento pela paleta e abre no mês correto', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'a busca por teclado é exercitada no desktop');
  await entrarComContaNova(page, request);
  await criarLancamento(page, { descricao: 'Pizza de sexta', valor: '42', categoria: 'Lazer' });
  await page.keyboard.press('Control+k');
  const busca = page.getByRole('combobox', { name: 'Buscar', exact: true });
  await busca.fill('pizza');
  await expect(page.getByRole('option', { name: /^Pizza de sexta\b/u }).first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Editar lançamento', exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/financas\\?mes=${mesAtual()}$`));
});

test('navega para o mês anterior vazio', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarLancamento(page, { descricao: 'No mês atual', valor: '1', categoria: 'Lazer' });
  await page.getByRole('button', { name: 'Mês anterior', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/financas\\?mes=${mesAnterior()}$`));
  await expect(
    page.getByRole('heading', { name: 'Lançamentos do mês 0', exact: true }),
  ).toBeVisible();
});

test('busca no Trabalho selecionado volta para Tudo antes de abrir lançamento', async ({
  page,
  request,
}) => {
  test.skip(!ehDesktop(page), 'a busca por teclado é exercitada no desktop');
  await entrarComContaNova(page, request);
  await criarTrabalho(page, 'Loja');
  await criarLancamento(page, { descricao: 'Pizza de sexta', valor: '42', categoria: 'Lazer' });
  await page
    .getByRole('group', { name: 'Espaço', exact: true })
    .getByRole('button', { name: 'Trabalho', exact: true })
    .click();
  await page
    .getByRole('group', { name: 'Qual trabalho', exact: true })
    .getByRole('button', { name: 'Loja', exact: true })
    .click();
  await page.keyboard.press('Control+k');
  const busca = page.getByRole('combobox', { name: 'Buscar', exact: true });
  await busca.fill('pizza');
  await expect(page.getByRole('option', { name: /^Pizza de sexta\b/u }).first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Editar lançamento', exact: true })).toBeVisible();
  await expect(
    page
      .getByRole('group', { name: 'Espaço', exact: true })
      .getByRole('button', { name: 'Tudo', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page).not.toHaveURL(/lancamento=/);
  await page
    .getByRole('dialog', { name: 'Editar lançamento', exact: true })
    .getByRole('button', { name: 'Fechar', exact: true })
    .click();
  await expect(page.locator('table.stack')).toContainText('Pizza de sexta');
});

test('criar lançamento no Trabalho selecionado muda para Tudo e persiste', async ({
  page,
  request,
}) => {
  await entrarComContaNova(page, request);
  await criarTrabalho(page, 'Loja');
  await page.goto('/');
  await page
    .getByRole('group', { name: 'Espaço', exact: true })
    .getByRole('button', { name: 'Trabalho', exact: true })
    .click();
  await page
    .getByRole('group', { name: 'Qual trabalho', exact: true })
    .getByRole('button', { name: 'Loja', exact: true })
    .click();
  await page.goto('/atividades');
  await criarLancamento(page, { descricao: 'Café', valor: '8,50', categoria: 'Lazer' });
  await expect(page).toHaveURL(new RegExp(`/financas\\?mes=${mesAtual()}$`));
  await expect(page.locator('.aviso-rapido').last()).toContainText('Lançamento registrado.');
  await expect(page.locator('table.stack')).toContainText('Café');
  const tudo = page
    .getByRole('group', { name: 'Espaço', exact: true })
    .getByRole('button', { name: 'Tudo', exact: true });
  await expect(tudo).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(
    page
      .getByRole('group', { name: 'Espaço', exact: true })
      .getByRole('button', { name: 'Tudo', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});
