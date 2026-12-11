import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export const email = process.env['E2E_EMAIL'] ?? 'dono@dayflow.local';
export const senha = process.env['E2E_SENHA'] ?? 'troque-esta-senha';
export const nome = process.env['E2E_NOME'] ?? 'Dono';
export const mailpit = process.env['E2E_MAILPIT_URL'] ?? 'http://localhost:8029';

export async function entrar(page: Page): Promise<void> {
  await entrarCom(page, email, senha);
}

export async function entrarCom(
  page: Page,
  emailDaConta: string,
  senhaDaConta: string,
): Promise<void> {
  await page.goto('/entrar');
  await telaPronta(page, 'Que bom te ver');
  await page.getByLabel('E-mail', { exact: true }).fill(emailDaConta);
  await page.getByLabel('Senha', { exact: true }).fill(senhaDaConta);
  await page.locator('form').getByRole('button', { name: 'Entrar', exact: true }).click();
}

export async function entrarNoHoje(page: Page): Promise<void> {
  await entrar(page);
  await expect(
    page.getByRole('heading', { name: new RegExp(`^(Bom dia|Boa tarde|Boa noite), ${nome}$`) }),
  ).toBeVisible();
}

export function ehDesktop(page: Page): boolean {
  return (page.viewportSize()?.width ?? 0) >= 960;
}

export function cartao(page: Page, titulo: string): Locator {
  const tituloExato = new RegExp(`^${titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
  return page.locator('.cartao').filter({ has: page.locator('b', { hasText: tituloExato }) });
}

export async function semRolagemHorizontal(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    )
    .toBe(true);
}

export function emailUnico(prefixo: string): string {
  return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@teste.local`;
}

export async function telaPronta(page: Page, titulo: string): Promise<void> {
  await expect(page.getByRole('heading', { name: titulo, exact: true })).toBeVisible();
  await expect(page.locator('#cartao-corpo')).not.toHaveClass(/animando/);
}

interface ResumoDoMailpit {
  readonly ID: string;
  readonly Subject: string;
  readonly To: readonly { readonly Address: string }[];
}

interface EmailRecebido {
  readonly texto: string;
}

export async function emailsPara(
  request: APIRequestContext,
  para: string,
  assunto: string,
): Promise<readonly EmailRecebido[]> {
  const resposta = await request.get(`${mailpit}/api/v1/search`, { params: { query: `to:"${para}"` } });
  expect(resposta.ok()).toBe(true);
  const { messages } = (await resposta.json()) as { messages: readonly ResumoDoMailpit[] };
  const emails: EmailRecebido[] = [];
  for (const resumo of messages) {
    if (resumo.Subject !== assunto || !resumo.To.some((destino) => destino.Address.toLowerCase() === para.toLowerCase())) continue;
    const mensagem = await request.get(`${mailpit}/api/v1/message/${resumo.ID}`);
    emails.push({ texto: ((await mensagem.json()) as { Text: string }).Text });
  }
  return emails;
}

export async function esperarEmails(
  request: APIRequestContext,
  para: string,
  assunto: string,
  quantos = 1,
): Promise<readonly EmailRecebido[]> {
  let recebidos: readonly EmailRecebido[] = [];
  await expect.poll(async () => {
    recebidos = await emailsPara(request, para, assunto);
    return recebidos.length;
  }, { timeout: 15_000 }).toBeGreaterThanOrEqual(quantos);
  return recebidos;
}

export function caminhoDoLink(email: EmailRecebido, destino: 'confirmar-email' | 'redefinir-senha'): string {
  const achado = new RegExp(`/${destino}#token=([A-Za-z0-9_-]{43})`).exec(email.texto);
  expect(achado, `o e-mail não contém o link de ${destino}`).not.toBeNull();
  return achado?.[0] ?? '';
}

export interface ContaConfirmada {
  readonly nome: string;
  readonly email: string;
  readonly senha: string;
}

export async function criarContaConfirmada(request: APIRequestContext): Promise<ContaConfirmada> {
  const conta = { nome: 'Ana Teste', email: emailUnico('conta'), senha: 'senha-da-jornada-123' };
  const cadastro = await request.post('/api/auth/cadastrar', { data: conta });
  expect(cadastro.status()).toBe(202);
  const [emailDeConfirmacao] = await esperarEmails(request, conta.email, 'Confirme seu e-mail no DayFlow');
  const token = caminhoDoLink(emailDeConfirmacao, 'confirmar-email').match(/#token=(.*)$/)?.[1] ?? '';
  const confirmacao = await request.post('/api/auth/confirmar-email', { data: { token } });
  expect(confirmacao.status()).toBe(200);
  return conta;
}

export async function sair(page: Page): Promise<void> {
  if (ehDesktop(page)) {
    await page.locator('.lateral').getByRole('button', { name: 'Sair da conta' }).click();
  } else {
    await page.goto('/configuracao');
    await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
  }
  await expect(page).toHaveURL(/\/entrar$/);
}

// O formulário do painel só recebe os valores iniciais na primeira detecção de mudanças, que
// roda depois de o diálogo entrar na página; o que for digitado antes disso é apagado. A cor
// marcada é escrita nesse mesmo ciclo: com ela marcada, o painel está pronto para receber texto.
export async function painelDoTrabalhoPronto(
  page: Page,
  titulo: 'Novo trabalho' | 'Editar trabalho',
): Promise<Locator> {
  const painel = page.getByRole('dialog', { name: titulo });
  await expect(
    painel.getByRole('group', { name: 'Cor' }).getByRole('radio', { checked: true }),
  ).toHaveCount(1);
  return painel;
}

export async function entrarComContaNova(
  page: Page,
  request: APIRequestContext,
): Promise<ContaConfirmada> {
  const conta = await criarContaConfirmada(request);
  await entrarCom(page, conta.email, conta.senha);
  await expect(
    page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), Ana/ }),
  ).toBeVisible();
  return conta;
}

export function dataEmSaoPaulo(dias = 0): string {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(new Date())
      .filter((parte) => parte.type !== 'literal')
      .map((parte) => [parte.type, parte.value]),
  );
  const data = new Date(
    Date.UTC(Number(partes['year']), Number(partes['month']) - 1, Number(partes['day']) + dias),
  );
  return data.toISOString().slice(0, 10);
}

export async function painelDaNovaAtividadePronto(page: Page): Promise<Locator> {
  const painel = page.getByRole('dialog', { name: 'Nova atividade' });
  await expect(painel.getByLabel('Prioridade')).toHaveValue('MEDIA');
  return painel;
}

export async function criarAtividade(
  page: Page,
  dados: {
    readonly titulo: string;
    readonly espaco?: string;
    readonly prazo?: string;
    readonly hora?: string;
    readonly prioridade?: 'BAIXA' | 'MEDIA' | 'ALTA';
  },
): Promise<void> {
  if (ehDesktop(page)) await page.getByRole('button', { name: '+ Novo', exact: true }).click();
  else await page.locator('.fab').click();
  const painel = await painelDaNovaAtividadePronto(page);
  await painel.getByLabel('Título').fill(dados.titulo);
  if (dados.espaco) await painel.getByLabel('Espaço').selectOption({ label: dados.espaco });
  if (dados.prazo) await painel.getByLabel('Prazo').fill(dados.prazo);
  if (dados.hora) await painel.getByLabel('Hora').fill(dados.hora);
  if (dados.prioridade) await painel.getByLabel('Prioridade').selectOption(dados.prioridade);
  const criado = page.waitForResponse(
    (resposta) =>
      resposta.request().method() === 'POST' &&
      resposta.url().endsWith('/api/atividades') &&
      resposta.status() === 201,
  );
  await painel.getByRole('button', { name: 'Criar atividade' }).click();
  await criado;
  // Ao trocar um aviso por outro, o snackbar anterior ainda pode estar saindo; o último é o
  // aviso ativo e evita uma correspondência estrita com os dois contêineres temporários.
  await expect(page.locator('.aviso-rapido').last()).toContainText('Atividade criada no quadro.');
  // O painel ainda está saindo depois do aviso; o próximo painel só abre quando ele termina.
  await expect(painel).toHaveCount(0);
}
