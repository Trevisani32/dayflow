import { expect, test, type Page } from '@playwright/test';
import {
  abrirDesempenho,
  criarAtividade,
  criarEvento,
  criarTrabalho,
  dataEmSaoPaulo,
  entrarComContaNova,
} from './apoio';

function graficoSemanal(page: Page) {
  return page
    .locator('section.bloco')
    .filter({ has: page.getByRole('heading', { name: /Concluídas por semana/ }) });
}

test('abre Desempenho pelo menu e mostra Pessoal e trabalhos', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarTrabalho(page, 'Projeto');
  await abrirDesempenho(page);
  await expect(page.getByRole('button', { name: /Pessoal/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Projeto/ })).toBeVisible();
});

test('troca de quatro para doze semanas', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await abrirDesempenho(page);
  await page.getByRole('button', { name: '12 semanas', exact: true }).click();
  await expect(page.getByRole('button', { name: '12 semanas', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.det-cab')).toContainText('últimas 12 semanas');
});

test('teclado seleciona e limpa semana no gráfico', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await abrirDesempenho(page);
  const grafico = graficoSemanal(page);
  const coluna = grafico.locator('.hit').last();
  await page.mouse.move(0, 0);
  await coluna.focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Limpar a seleção', exact: true })).toBeVisible();
  await expect(page.locator('.mp.sel')).toHaveCount(7);
  await page.keyboard.press('Enter');
});

test('alterna o gráfico semanal para tabela e de volta', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await abrirDesempenho(page);
  const grafico = graficoSemanal(page);
  await grafico.getByRole('button', { name: 'Ver tabela', exact: true }).click();
  await expect(grafico.locator('table')).toContainText('Semana');
  await grafico.getByRole('button', { name: 'Ver gráfico', exact: true }).click();
  await expect(grafico.locator('svg')).toBeVisible();
});

test('trabalho novo vazio abre registro já selecionado', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarTrabalho(page, 'Vazio');
  await abrirDesempenho(page);
  await page.getByRole('button', { name: /Vazio/ }).click();
  await expect(page.getByText('Ainda não há nada para medir')).toBeVisible();
  await page.getByRole('button', { name: 'Registrar tempo', exact: true }).last().click();
  await expect(
    page.getByRole('dialog', { name: 'Registrar tempo', exact: true }).getByLabel('Espaço'),
  ).toHaveValue(/./);
});

test('reunião entra como tempo do trabalho', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarTrabalho(page, 'Reuniões');
  await criarEvento(page, {
    titulo: 'Alinhamento',
    // Ontem em São Paulo: a reunião já terminou a qualquer hora em que o teste rode.
    data: dataEmSaoPaulo(-1),
    espaco: 'Reuniões',
    inicio: '09:00',
    fim: '10:00',
  });
  await abrirDesempenho(page);
  const cartao = page.getByRole('button', { name: /Reuniões Trabalho 1 h registradas/ });
  await expect(cartao).toBeVisible();
  await cartao.click();
  await expect(cartao).toHaveAttribute('aria-pressed', 'true');
});

test('concluir uma atividade atualiza Pessoal e Hoje', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const titulo = 'Concluir para painel';
  await criarAtividade(page, { titulo, prazo: dataEmSaoPaulo() });
  await page.goto('/');
  await page.getByRole('checkbox', { name: `Concluir: ${titulo}` }).click();
  await abrirDesempenho(page);
  await expect(page.getByRole('button', { name: /Pessoal.*1 concluídas/ })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Concluídas por semana' })).toBeVisible();
});

test('trabalho arquivado não ganha cartão', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarTrabalho(page, 'Arquivar');
  await page.goto('/configuracao');
  await page.getByRole('button', { name: 'Editar Arquivar', exact: true }).click();
  const painel = page.getByRole('dialog', { name: 'Editar trabalho', exact: true });
  await painel.getByRole('button', { name: 'Arquivar trabalho', exact: true }).click();
  await abrirDesempenho(page);
  await expect(page.locator('.item-des').filter({ hasText: 'Arquivar' })).toHaveCount(0);
});
