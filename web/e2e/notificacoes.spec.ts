import { expect, test } from '@playwright/test';
import {
  abrirNotificacoes,
  cabecalhosDaSessao,
  entrarNoHoje,
  respostaDasPreferenciasDeLembretes,
} from './apoio';

const preferenciasPadrao = {
  eventos: true,
  eventosMinutos: 15,
  atividades: true,
  atividadesQuando: 'NO_DIA',
  contas: true,
  contasQuando: 'NA_VESPERA',
  metas: true,
  metasQuando: 'NA_VESPERA',
  horaDosLembretes: 8,
  resumo: true,
  horaDoResumo: 7,
};

test.describe('Notificações', () => {
  // Cada caso começa com as preferências padrão, para um projeto não herdar as escolhas do outro.
  test.beforeEach(async ({ request }) => {
    const cabecalhos = await cabecalhosDaSessao(request);
    const resposta = await request.put('/api/lembretes/preferencias', { headers: cabecalhos, data: preferenciasPadrao });
    expect(resposta.ok()).toBe(true);
  });

  test('mostra o estado instalando e a instrução quando o service worker está bloqueado', async ({ page }) => {
    // O Chromium sem interface sempre informa a permissão como negada; aqui ela ainda não foi pedida.
    await page.addInitScript(() => {
      Object.defineProperty(Notification, 'permission', { get: () => 'default' });
    });
    await entrarNoHoje(page);
    await abrirNotificacoes(page);
    // A tela espera até 5 s pelo service worker antes de concluir que ele ainda não está ativo.
    await expect(page.getByText('O DayFlow ainda não terminou de instalar neste navegador.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Espere alguns segundos, recarregue a página/)).toBeVisible();
  });

  test('persiste escolhas de lembretes e restaura os padrões ao final', async ({ page, request }) => {
    await entrarNoHoje(page);
    await abrirNotificacoes(page);
    const contas = page.getByLabel('Contas a vencer', { exact: true });
    const primeiroPut = respostaDasPreferenciasDeLembretes(page);
    await contas.uncheck();
    await primeiroPut;
    const antecedencia = page.getByLabel('Antecedência dos eventos', { exact: true });
    const segundoPut = respostaDasPreferenciasDeLembretes(page);
    await antecedencia.selectOption('60');
    await segundoPut;
    const resumo = page.getByLabel('Horário do resumo do dia', { exact: true });
    const terceiroPut = respostaDasPreferenciasDeLembretes(page);
    await resumo.selectOption('6');
    await terceiroPut;
    await page.reload();
    await expect(contas).not.toBeChecked();
    await expect(antecedencia).toHaveValue('60');
    await expect(resumo).toHaveValue('6');

    const cabecalhos = await cabecalhosDaSessao(request);
    const restaurar = await request.put('/api/lembretes/preferencias', {
      headers: cabecalhos,
      data: preferenciasPadrao,
    });
    expect(restaurar.ok()).toBe(true);
  });

  test('desabilita a antecedência quando Eventos do calendário está desligado', async ({ page }) => {
    await entrarNoHoje(page);
    await abrirNotificacoes(page);
    const eventos = page.getByLabel('Eventos do calendário', { exact: true });
    const antecedencia = page.getByLabel('Antecedência dos eventos', { exact: true });
    await expect(eventos).toBeChecked();
    await expect(antecedencia).toBeEnabled();
    await expect(antecedencia).toHaveValue('15');
    const resposta = respostaDasPreferenciasDeLembretes(page);
    await eventos.uncheck();
    await resposta;
    await expect(antecedencia).toBeDisabled();
  });
});

test.describe('Notificações no iPhone', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' });

  test('orienta instalar o DayFlow na tela de início', async ({ page }) => {
    await entrarNoHoje(page);
    await abrirNotificacoes(page);
    await expect(page.getByText('No iPhone e no iPad, as notificações só funcionam com o DayFlow na tela de início.')).toBeVisible();
    await expect(page.getByText(/Abra o DayFlow no Safari/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ativar neste aparelho' })).toHaveCount(0);
  });
});

test('a busca rápida abre Notificações com o título focado', async ({ page }) => {
  await entrarNoHoje(page);
  await page.keyboard.press('Control+K');
  await page.getByLabel('Buscar').fill('lembretes');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/configuracao$/);
  await expect(page.getByRole('heading', { name: 'Notificações', exact: true })).toBeFocused();
});

test('Mais mostra notificações na descrição de Configuração', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'celular', 'a descrição é conferida no projeto celular');
  await entrarNoHoje(page);
  await page.locator('.inferior').getByRole('link', { name: 'Mais', exact: true }).click();
  await expect(page.locator('.mais-g a', { hasText: 'Configuração' })).toContainText('Conta, espaços e notificações');
});

test('a API do e2e expõe uma chave pública VAPID de 87 caracteres', async ({ request }) => {
  const cabecalhos = await cabecalhosDaSessao(request);
  const resposta = await request.get('/api/lembretes', { headers: cabecalhos });
  expect(resposta.ok()).toBe(true);
  const dados = await resposta.json() as { chavePublica: string | null };
  expect(dados.chavePublica).toMatch(/^B[A-Za-z0-9_-]{86}$/);
});
