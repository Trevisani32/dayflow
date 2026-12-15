import { expect, test } from '@playwright/test';
import { abrirCriar, criarMetaPorEtapas, criarSonho, criarTrabalho, dataEmSaoPaulo, dataPorExtenso, ehDesktop, entrarComContaNova, semRolagemHorizontal } from './apoio';

test('meta por etapas: criar, marcar, situação e Encerradas', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  await criarMetaPorEtapas(page, { titulo: 'Ler três livros', etapas: ['Escolher', 'Ler', 'Anotar'] });
  await expect(page).toHaveURL(/\/metas$/);
  await page.getByRole('button', { name: /^Ler três livros\b/ }).click();
  const painel = page.getByRole('dialog', { name: 'Ler três livros', exact: true });
  await painel.getByRole('checkbox', { name: 'Escolher', exact: true }).click();
  await expect(painel.locator('.grande b')).toHaveText('1 de 3');
  await painel.getByLabel('Nova etapa').fill('Compartilhar');
  await painel.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(painel.getByText('Compartilhar', { exact: true })).toBeVisible();
  await painel.getByRole('button', { name: 'Concluída', exact: true }).click();
  await expect(page.locator('.aviso-rapido').last()).toContainText('Meta marcada como concluída.');
  await painel.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(page.locator('.bloco > .meta-l').filter({ hasText: 'Ler três livros' })).toHaveCount(0);
  await page.locator('details.arq summary').click();
  await expect(page.locator('details.arq').getByText('Ler três livros', { exact: true })).toBeVisible();
  await page.locator('details.arq').getByRole('button', { name: /^Ler três livros\b/ }).click();
  await painel.getByRole('button', { name: 'Ativa', exact: true }).click();
});

test('meta numérica: registrar, gráfico e registros', async ({ page, request }) => {
  await entrarComContaNova(page, request);
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: /^Meta/ }).click();
  const formulario = page.getByRole('dialog', { name: 'Nova meta', exact: true });
  await formulario.getByText('Por número', { exact: true }).click();
  await expect(formulario.getByLabel('Unidade', { exact: true })).toBeVisible();
  await expect(formulario.getByRole('radio', { name: 'Por número', exact: true })).toHaveCSS('height', /^(?:[0-9]|1[0-9]|2[0-4])px$/);
  if (ehDesktop(page)) { await formulario.getByRole('radio', { name: 'Por número', exact: true }).press('ArrowLeft'); await expect(formulario.getByRole('radio', { name: 'Por etapas', exact: true })).toBeChecked(); await formulario.getByRole('radio', { name: 'Por etapas', exact: true }).press('ArrowRight'); }
  await formulario.getByLabel('Meta', { exact: true }).fill('Reserva');
  await formulario.getByLabel('Unidade', { exact: true }).fill('R$');
  await formulario.getByLabel('Alvo', { exact: true }).fill('15.000');
  await formulario.getByLabel('Onde você está hoje (opcional)', { exact: true }).fill('7.900,50');
  const criada = page.waitForResponse((resposta) => resposta.request().method() === 'POST' && resposta.url().endsWith('/api/metas') && resposta.status() === 201);
  await formulario.getByRole('button', { name: 'Criar meta', exact: true }).click(); await criada;
  await page.getByRole('button', { name: /^Reserva\b/ }).click();
  const painel = page.getByRole('dialog', { name: 'Reserva', exact: true });
  await expect(painel.locator('.grande b')).toHaveText('R$ 7.900,50');
  await painel.getByLabel(/Total acumulado/).fill('8.000'); await painel.getByLabel('Data', { exact: true }).fill(dataEmSaoPaulo(-1)); const primeiroRegistro = page.waitForResponse((resposta) => resposta.request().method() === 'POST' && /\/api\/metas\/\d+\/registros$/u.test(new URL(resposta.url()).pathname) && resposta.status() === 200); await painel.getByRole('button', { name: 'Registrar', exact: true }).click(); await primeiroRegistro;
  await painel.getByLabel(/Total acumulado/).fill('9.000'); await painel.getByLabel('Data', { exact: true }).fill(dataEmSaoPaulo()); const segundoRegistro = page.waitForResponse((resposta) => resposta.request().method() === 'POST' && /\/api\/metas\/\d+\/registros$/u.test(new URL(resposta.url()).pathname) && resposta.status() === 200); await painel.getByRole('button', { name: 'Registrar', exact: true }).click(); await segundoRegistro;
  await expect(painel.locator('.grande b')).toHaveText('R$ 9.000,00');
  if (ehDesktop(page)) { await page.mouse.move(0, 0); await painel.locator('rect.hit').last().focus(); await painel.locator('rect.hit').last().press('ArrowLeft'); await expect(painel.locator('.dica.on')).toContainText(dataPorExtenso(dataEmSaoPaulo(-1))); }
  const registroDeOntem = painel.locator('tbody tr').filter({ hasText: dataEmSaoPaulo(-1).slice(5).split('-').reverse().join('/') }); const removido = page.waitForResponse((resposta) => resposta.request().method() === 'DELETE' && /\/api\/metas\/\d+\/registros\/\d+$/u.test(new URL(resposta.url()).pathname) && resposta.status() === 200); await registroDeOntem.getByRole('button', { name: /^Remover o registro de / }).click(); await removido; await expect(registroDeOntem).toHaveCount(0);
});

test('sonho: ligar meta, progresso, mover e excluir solta as metas', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'O cenário de seleção e capa é exercitado no Chromium.');
  await entrarComContaNova(page, request); await criarTrabalho(page, 'Loja');
  await criarSonho(page, { nome: 'Casa própria', ilustracao: 'Casa' });
  await expect(page.locator('.capa rect.c3[width="112"]')).toBeVisible();
  await expect(page.locator('.capa .ilu .c3').first()).not.toHaveCSS('fill', 'rgb(0, 0, 0)'); await expect(page.locator('.capa .ilu .ceu').first()).not.toHaveCSS('fill', 'rgb(0, 0, 0)');
  await page.mouse.move(0, 0); await expect(page.locator('.sonho .nome-c .ic').first()).toHaveCSS('opacity', '0'); await expect(page.locator('.sonho .nome-c .ic').first()).toHaveCSS('width', '14px');
  await page.locator('.sonho').first().hover(); await expect(page.locator('.sonho .nome-c .ic').first()).toHaveCSS('opacity', '1');
  const criar = await abrirCriar(page); await criar.getByRole('button', { name: /^Meta/ }).click(); const novaMeta = page.getByRole('dialog', { name: 'Nova meta', exact: true }); await novaMeta.getByLabel('Espaço', { exact: true }).selectOption({ label: 'Loja' }); await expect(novaMeta.getByLabel('Sonho (opcional)', { exact: true }).getByRole('option', { name: 'Casa própria', exact: true })).toHaveCount(0); await novaMeta.getByLabel('Espaço', { exact: true }).selectOption({ label: 'Pessoal' }); await novaMeta.getByLabel('Meta', { exact: true }).fill('Entrada'); await novaMeta.getByLabel('Etapas, uma por linha', { exact: true }).fill('Guardar\nPesquisar'); await novaMeta.getByLabel('Sonho (opcional)', { exact: true }).selectOption({ label: 'Casa própria' }); const metaCriada = page.waitForResponse((resposta) => resposta.request().method() === 'POST' && resposta.url().endsWith('/api/metas') && resposta.status() === 201); await novaMeta.getByRole('button', { name: 'Criar meta', exact: true }).click(); await metaCriada;
  await expect(page.locator('.sonho .prog b')).toHaveText('0%');
  await page.getByRole('button', { name: /^Entrada\b/ }).click(); const meta = page.getByRole('dialog', { name: 'Entrada', exact: true }); await meta.getByRole('checkbox').first().click(); await meta.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(page.locator('.sonho .prog b')).toHaveText('50%');
  await page.getByRole('button', { name: 'Editar o sonho Casa própria', exact: true }).click(); const sonho = page.getByRole('dialog', { name: 'Editar sonho', exact: true }); await sonho.getByLabel('Espaço', { exact: true }).selectOption({ label: 'Loja' }); await expect(sonho.getByText('A meta deste sonho vai junto para o novo espaço.')).toBeVisible(); const sonhoSalvo = page.waitForResponse((resposta) => resposta.request().method() === 'PUT' && /\/api\/sonhos\/\d+$/u.test(new URL(resposta.url()).pathname) && resposta.status() === 200); await sonho.getByRole('button', { name: 'Salvar', exact: true }).click(); await sonhoSalvo;
  const seletor = page.getByRole('group', { name: 'Espaço', exact: true }); await seletor.getByRole('button', { name: 'Tudo', exact: true }).click(); await expect(page.locator('.sonho .capa .chip')).toHaveText('Loja'); await expect(page.locator('.sonho .meta-l .chip')).toHaveCount(0); await seletor.getByRole('button', { name: 'Pessoal', exact: true }).click(); await expect(page.locator('.sonho')).toHaveCount(0); await seletor.getByRole('button', { name: 'Trabalho', exact: true }).click(); await expect(page.locator('.sonho')).toHaveCount(1);
  await page.getByRole('button', { name: 'Editar o sonho Casa própria', exact: true }).click(); await sonho.getByRole('button', { name: 'Excluir sonho', exact: true }).click(); const sonhoExcluido = page.waitForResponse((resposta) => resposta.request().method() === 'DELETE' && /\/api\/sonhos\/\d+$/u.test(new URL(resposta.url()).pathname) && resposta.status() === 204); await sonho.getByRole('button', { name: 'Excluir de vez', exact: true }).click(); await sonhoExcluido;
  await expect(page.locator('.aviso-rapido').last()).toContainText('Sonho excluído. As metas dele viraram metas soltas.'); await expect(page.getByRole('heading', { name: 'Outras metas', exact: true })).toBeVisible(); await expect(page.locator('.bloco > .meta-l').filter({ hasText: 'Entrada' })).toBeVisible();
});

test('Hoje mostra as metas ativas em anéis', async ({ page, request }) => {
  await entrarComContaNova(page, request); await criarMetaPorEtapas(page, { titulo: 'Ativa', etapas: ['A'] }); await criarMetaPorEtapas(page, { titulo: 'Pausada', etapas: ['B'] });
  await page.getByRole('button', { name: /^Pausada\b/ }).click(); const situacaoAlterada = page.waitForResponse((resposta) => resposta.request().method() === 'PUT' && /\/api\/metas\/\d+\/situacao$/u.test(new URL(resposta.url()).pathname) && resposta.status() === 200); await page.getByRole('dialog', { name: 'Pausada', exact: true }).getByRole('button', { name: 'Pausada', exact: true }).click(); await situacaoAlterada;
  await page.goto('/'); await expect(page.locator('button.meta-an')).toHaveCount(1); await expect(page.locator('button.meta-an .anel')).toHaveAttribute('role', 'img'); await expect(page.locator('button.meta-an .anel')).toHaveAccessibleName('0% concluído'); await page.locator('button.meta-an').click(); await expect(page.getByRole('dialog', { name: 'Ativa', exact: true })).toBeVisible();
});

test('prazo da meta no calendário', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'O calendário de prazo da meta é exercitado no Chromium.');
  await entrarComContaNova(page, request); await criarMetaPorEtapas(page, { titulo: 'Meta com prazo', etapas: ['A'], prazo: dataEmSaoPaulo(2) }); await page.goto('/calendario'); await page.getByRole('button', { name: 'Agenda', exact: true }).click(); await expect(page.getByText('Meta', { exact: true })).toBeVisible(); await page.getByText('Meta com prazo', { exact: true }).click(); const painel = page.getByRole('dialog', { name: 'Meta com prazo', exact: true }); await painel.getByRole('button', { name: 'Concluída', exact: true }).click(); await painel.getByRole('button', { name: 'Fechar', exact: true }).click(); await expect(page.getByText('Meta com prazo', { exact: true })).toHaveCount(0);
});

test('Ctrl+K logo depois de criar a meta abre a busca sem derrubar a página', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'A corrida da paleta é específica do Chromium.');
  let caiu = false; page.on('crash', () => { caiu = true; }); await entrarComContaNova(page, request); await criarMetaPorEtapas(page, { titulo: 'Encontrar depois', etapas: ['A'] }); await page.keyboard.press('Control+k'); const paleta = page.getByRole('dialog'); await expect(paleta.getByRole('combobox', { name: 'Buscar' })).toBeFocused(); await paleta.getByRole('combobox', { name: 'Buscar' }).fill('Encontrar depois'); await expect(paleta.getByRole('option', { name: /^Encontrar depois\b/ })).toBeVisible(); await paleta.getByRole('combobox', { name: 'Buscar' }).press('Enter'); await expect(page.getByRole('dialog', { name: 'Encontrar depois', exact: true })).toBeVisible(); expect(caiu).toBe(false);
});

test('a busca acha o sonho e abre o painel', async ({ page, request }) => {
  test.skip(!ehDesktop(page), 'A busca sob demanda é exercitada no Chromium.');
  await entrarComContaNova(page, request); await criarSonho(page, { nome: 'Japão' }); await page.keyboard.press('Control+k'); const paleta = page.getByRole('dialog'); await paleta.getByRole('combobox', { name: 'Buscar' }).fill('Japão'); await expect(paleta.getByRole('option', { name: /^Japão.*· sonho$/ })).toBeVisible(); await paleta.getByRole('combobox', { name: 'Buscar' }).press('Enter'); await expect(page.getByRole('dialog', { name: 'Editar sonho', exact: true })).toBeVisible();
});

test('meta que não existe por URL', async ({ page, request }) => {
  await entrarComContaNova(page, request); await page.goto('/metas?meta=999999'); await expect(page.getByRole('dialog').getByText('Essa meta não existe mais.')).toBeVisible(); await expect(page).toHaveURL(/\/metas$/);
});

test('Metas e sonhos não tem rolagem horizontal', async ({ page, request }) => {
  test.skip(ehDesktop(page), 'A verificação de rolagem desta tela é exclusiva do celular.');
  await entrarComContaNova(page, request); await criarSonho(page, { nome: 'Viagem' }); await criarMetaPorEtapas(page, { titulo: 'Uma', etapas: ['A'], sonho: 'Viagem' }); await criarMetaPorEtapas(page, { titulo: 'Duas', etapas: ['B'] }); await page.goto('/metas'); await semRolagemHorizontal(page);
});
