import { expect, test } from '@playwright/test';
import {
  abrirCriar,
  criarAtividade,
  criarEvento,
  dataEmSaoPaulo,
  ehDesktop,
  entrarComContaNova,
  painelDoEventoPronto,
  painelDoTrabalhoPronto,
  respostaDosEventos,
  sair,
} from './apoio';

async function criarTrabalho(page: Parameters<typeof criarEvento>[0], nome: string): Promise<void> {
  await page.goto('/configuracao');
  await page.getByRole('button', { name: 'Adicionar trabalho' }).click();
  const painel = await painelDoTrabalhoPronto(page, 'Novo trabalho');
  await painel.getByLabel('Nome').fill(nome);
  await painel.getByRole('button', { name: 'Criar trabalho' }).click();
}

function rotuloDaCelula(data: string, quantidade: number): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  const dataUtc = new Date(Date.UTC(ano!, mes! - 1, dia!));
  const diaPorExtenso = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(dataUtc);
  return `${diaPorExtenso}, ${quantidade} ${quantidade === 1 ? 'item' : 'itens'}`;
}

test('cria, edita e exclui um evento', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarEvento(page, { titulo: 'Dentista', data: '2030-05-10', inicio: '09:00', fim: '10:00', local: 'Clínica', descricao: 'Consulta anual' });
  await expect(page).toHaveURL(/\/calendario$/);
  const celula = page.getByRole('button', { name: rotuloDaCelula('2030-05-10', 1) });
  await expect(celula).toHaveAttribute('aria-pressed', 'true');
  const bloco = page.locator('.cal > .bloco');
  for (const texto of ['09:00', 'Dentista', 'até 10:00', 'Clínica']) {
    await expect(bloco).toContainText(texto);
  }
  await bloco.getByRole('button', { name: /Dentista/ }).click();
  const painel = await painelDoEventoPronto(page, 'Editar evento');
  await expect(painel.getByLabel('Título', { exact: true })).toHaveValue('Dentista');
  await expect(painel.getByLabel('Data', { exact: true })).toHaveValue('2030-05-10');
  await expect(painel.getByLabel('Início', { exact: true })).toHaveValue('09:00');
  await expect(painel.getByLabel('Fim', { exact: true })).toHaveValue('10:00');
  await expect(painel.getByLabel('Local', { exact: true })).toHaveValue('Clínica');
  await expect(painel.getByLabel('Descrição', { exact: true })).toHaveValue('Consulta anual');
  await painel.getByLabel('Título', { exact: true }).fill('Dentista novo');
  await painel.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText('Evento salvo.');
  await expect(bloco).toContainText('Dentista novo');
  await bloco.getByRole('button', { name: /Dentista novo/ }).click();
  const editar = await painelDoEventoPronto(page, 'Editar evento');
  await editar.getByRole('button', { name: 'Excluir evento', exact: true }).click();
  await editar.getByRole('button', { name: 'Excluir de vez', exact: true }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText('Evento excluído.');
  await expect(bloco).toContainText('Nada marcado neste dia.');
});

test('mensal no dia 31 cai no último dia dos meses curtos', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarEvento(page, { titulo: 'Aluguel', data: '2030-01-31', repetir: 'MENSAL' });
  await page.goto('/calendario?dia=2030-02-01');
  await expect(page.getByRole('button', { name: 'quinta-feira, 28 de fevereiro, 1 item' })).toBeVisible();
  await page.getByRole('button', { name: 'quinta-feira, 28 de fevereiro, 1 item' }).click();
  await expect(page.locator('.cal > .bloco')).toContainText('Aluguel');
  await expect(page.locator('.cal > .bloco')).toContainText('todo mês');
  await page.goto('/calendario?dia=2030-04-01');
  await expect(page.getByRole('button', { name: 'terça-feira, 30 de abril, 1 item' })).toBeVisible();
});

test('Semana e Agenda carregam seus períodos', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarEvento(page, { titulo: 'Evento de maio', data: '2030-05-10' });
  await page.goto('/calendario?dia=2030-05-10');
  await page.getByRole('button', { name: 'Semana', exact: true }).click();
  await expect(page.locator('.cal-topo h2')).toHaveText('5 a 11 de maio de 2030');
  await expect(page.locator('.cel')).toHaveCount(7);
  await page.getByRole('button', { name: 'Próxima semana' }).click();
  await expect(page.locator('.cal-topo h2')).toHaveText('12 a 18 de maio de 2030');
  await criarEvento(page, { titulo: 'Hoje mesmo', data: dataEmSaoPaulo() });
  await page.getByRole('button', { name: 'Agenda', exact: true }).click();
  await expect(page.locator('.cal-topo h2')).toHaveText('Próximos 14 dias');
  await expect(page.locator('.ag h3')).toContainText('hoje');
  await expect(page.locator('.ag')).toContainText('Hoje mesmo');
});

test('prazo da atividade aparece e some ao concluir', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const prazo = dataEmSaoPaulo(2);
  await criarAtividade(page, { titulo: 'Pagar aluguel', prazo });
  await page.goto(`/calendario?dia=${prazo}`);
  const bloco = page.locator('.cal > .bloco');
  await expect(bloco).toContainText('Prazo');
  await expect(bloco).toContainText('Pagar aluguel');
  await bloco.getByRole('button', { name: /Pagar aluguel/ }).click();
  await page.getByRole('group', { name: 'Mover para' }).getByRole('button', { name: 'Feito' }).click();
  await page.keyboard.press('Escape');
  await expect(bloco).toContainText('Nada marcado neste dia.');
});

test('o seletor filtra o calendário', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'o seletor desktop é exercitado no Chromium');
  await entrarComContaNova(page, request);
  await criarTrabalho(page, 'Loja');
  await page.goto('/');
  await criarEvento(page, { titulo: 'Loja aberta', data: '2030-05-10', espaco: 'Loja' });
  await page.goto('/calendario?dia=2030-05-10');
  const antes = respostaDosEventos(page, '2030-04-28', '2030-06-01');
  await page.getByRole('group', { name: 'Espaço' }).getByRole('button', { name: 'Pessoal' }).click();
  await antes;
  await expect(page.locator('.cal > .bloco')).toContainText('Nada marcado neste dia.');
  await expect(page.getByRole('button', { name: 'sexta-feira, 10 de maio, 0 itens' })).toBeVisible();
  const resposta = respostaDosEventos(page, '2030-04-28', '2030-06-01');
  await page.getByRole('group', { name: 'Espaço' }).getByRole('button', { name: 'Trabalho' }).click();
  await resposta;
  await expect(page.getByRole('button', { name: 'sexta-feira, 10 de maio, 1 item' })).toBeVisible();
});

test('busca encontra evento e o abre no calendário', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarEvento(page, { titulo: 'Dentista', data: '2030-05-10' });
  await page.getByRole('button', { name: 'Busca rápida' }).click();
  await page.getByRole('combobox', { name: 'Buscar' }).fill('dentista');
  const encontrado = page.getByRole('option', { name: /Dentista/ });
  await expect(encontrado).toContainText('Pessoal');
  await encontrado.click();
  await expect(page).toHaveURL(/\/calendario$/);
  await expect(page.locator('.cel[aria-pressed="true"]')).toHaveAttribute('aria-label', /10 de maio/);
  await painelDoEventoPronto(page, 'Editar evento');
});

test('a ação Novo evento da busca abre o formulário', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await page.getByRole('button', { name: 'Busca rápida' }).click();
  await page.getByRole('combobox', { name: 'Buscar' }).fill('novo ev');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Novo evento', exact: true })).toBeFocused();
});

test('Hoje mostra próximo, semana e próximos dias', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const amanhã = dataEmSaoPaulo(1);
  await criarEvento(page, { titulo: 'Dentista', data: amanhã, inicio: '09:00' });
  await page.goto('/');
  await expect(page.locator('.proximo')).toContainText('Próximo: amanhã, Dentista às 09:00');
  await expect(page.locator('.bento .ag')).toContainText('amanhã');
  await expect(page.locator('.bento .ag')).toContainText('Dentista');
  await expect(page.locator('.dia-s').nth(1).locator('.pontos i')).toHaveCount(1);
  await page.locator('.dia-s').nth(1).click();
  await expect(page.locator('.cel[aria-pressed="true"]')).toHaveAttribute('aria-label', rotuloDaCelula(amanhã, 1));
});

test('outra conta não vê nem abre o evento', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'duas contas são verificadas no Chromium');
  await entrarComContaNova(page, request);
  const id = await criarEvento(page, { titulo: 'Segredo de A', data: '2030-05-10' });
  await sair(page);
  await entrarComContaNova(page, request);
  const resposta = respostaDosEventos(page, '2030-04-28', '2030-06-01');
  await page.goto('/calendario?dia=2030-05-10');
  await resposta;
  await expect(page.locator('.cal > .bloco')).toContainText('Nada marcado neste dia.');
  await expect(page.getByRole('button', { name: 'sexta-feira, 10 de maio, 0 itens' })).toBeVisible();
  await page.goto(`/calendario?evento=${id}`);
  await expect(page.getByRole('dialog', { name: 'Editar evento', exact: true })).toContainText('Esse evento não existe mais.');
});

test('+ Novo abre Criar no desktop', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'o botão do topo é exercitado no Chromium');
  await entrarComContaNova(page, request);
  const criar = await abrirCriar(page);
  await expect(criar.getByRole('button', { name: /^Atividade/ })).toBeVisible();
  await expect(criar.getByRole('button', { name: /^Evento/ })).toBeVisible();
  await criar.getByRole('button', { name: /^Evento/ }).click();
  const evento = await painelDoEventoPronto(page);
  await expect(evento.getByRole('heading', { name: 'Novo evento', exact: true })).toBeFocused();
  await expect(evento.getByLabel('Data', { exact: true })).toHaveValue(dataEmSaoPaulo());
  await page.keyboard.press('Escape');
  await expect(evento).toHaveCount(0);
  await expect(page.locator('.fab')).toBeHidden();
});

test('o botão flutuante abre Criar no celular', async ({ page, request }) => {
  test.skip(ehDesktop(page), 'o botão flutuante é exercitado no celular');
  await entrarComContaNova(page, request);
  const criar = await abrirCriar(page);
  await expect(criar.getByRole('button', { name: /^Atividade/ })).toBeVisible();
  await expect(criar.getByRole('button', { name: /^Evento/ })).toBeVisible();
  await criar.getByRole('button', { name: /^Evento/ }).click();
  const evento = await painelDoEventoPronto(page);
  await expect(evento.getByRole('heading', { name: 'Novo evento', exact: true })).toBeFocused();
  await expect(evento.getByLabel('Data', { exact: true })).toHaveValue(dataEmSaoPaulo());
  await page.keyboard.press('Escape');
  await expect(evento).toHaveCount(0);
  await expect(page.getByRole('button', { name: '+ Novo', exact: true })).toBeHidden();
});

test('validação local de horário não envia POST', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: /^Evento/ }).click();
  const painel = await painelDoEventoPronto(page);
  await painel.getByLabel('Título', { exact: true }).fill('Horário inválido');
  await painel.getByLabel('Início', { exact: true }).fill('10:00');
  await painel.getByLabel('Fim', { exact: true }).fill('09:00');
  let postou = false;
  page.on('request', (requisicao) => { if (requisicao.method() === 'POST' && new URL(requisicao.url()).pathname === '/api/eventos') postou = true; });
  await painel.getByRole('button', { name: 'Criar evento', exact: true }).click();
  await expect(painel).toContainText('O fim precisa ser depois do início.');
  expect(postou).toBe(false);
});
