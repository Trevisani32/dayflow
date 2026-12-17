import { expect, type APIRequestContext, type Locator, type Page, type Response } from '@playwright/test';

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

interface SessaoDaApi {
  readonly tokenAcesso: string;
}

export async function cabecalhosDaSessao(
  request: APIRequestContext,
  emailDaConta = email,
  senhaDaConta = senha,
): Promise<{ readonly Authorization: string }> {
  const sessao = await request.post('/api/auth/entrar', {
    data: { email: emailDaConta, senha: senhaDaConta },
  });
  expect(sessao.ok()).toBe(true);
  const { tokenAcesso } = await sessao.json() as SessaoDaApi;
  return { Authorization: `Bearer ${tokenAcesso}` };
}

interface EspacoDaApi {
  readonly id: number;
  readonly tipo: 'PESSOAL' | 'TRABALHO';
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

export async function acessoDaConta(
  request: APIRequestContext,
  conta: ContaConfirmada,
): Promise<{ readonly cabecalhos: { readonly Authorization: string }; readonly pessoalId: number }> {
  const cabecalhos = await cabecalhosDaSessao(request, conta.email, conta.senha);
  const espacos = await request.get('/api/espacos', { headers: cabecalhos });
  expect(espacos.ok()).toBe(true);
  const pessoal = (await espacos.json() as readonly EspacoDaApi[]).find(
    (espaco) => espaco.tipo === 'PESSOAL',
  );
  if (!pessoal) throw new Error('A conta de teste não recebeu o espaço Pessoal.');
  return { cabecalhos, pessoalId: pessoal.id };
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

export async function abrirNotificacoes(page: Page): Promise<void> {
  await page.goto('/configuracao');
  await expect(page.getByRole('heading', { name: 'Notificações', exact: true })).toBeVisible();
  await expect(page.getByText('Neste aparelho', { exact: true })).toBeVisible();
}

export function respostaDasPreferenciasDeLembretes(page: Page): Promise<Response> {
  return page.waitForResponse((resposta) =>
    resposta.request().method() === 'PUT' &&
    new URL(resposta.url()).pathname === '/api/lembretes/preferencias' &&
    resposta.status() === 200,
  );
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

export function dataPorExtenso(data: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${data}T00:00:00Z`));
}

export async function painelDaNovaAtividadePronto(page: Page): Promise<Locator> {
  const painel = page.getByRole('dialog', { name: 'Nova atividade' });
  await expect(painel.getByLabel('Prioridade')).toHaveValue('MEDIA');
  return painel;
}

export async function painelDaAtividadePronto(page: Page, titulo: string): Promise<Locator> {
  const painel = page.getByRole('dialog', { name: titulo, exact: true });
  await expect(painel.getByRole('heading', { name: titulo, exact: true })).toBeVisible();
  await expect(painel.getByRole('button', { name: 'Cronometrar', exact: true })).toBeVisible();
  return painel;
}

export async function abrirCriar(page: Page): Promise<Locator> {
  if (ehDesktop(page)) await page.getByRole('button', { name: '+ Novo', exact: true }).click();
  else await page.locator('.fab').click();
  const painel = page.getByRole('dialog', { name: 'Criar', exact: true });
  await expect(painel.getByRole('heading', { name: 'Criar', exact: true })).toBeFocused();
  return painel;
}

export async function painelDoLancamentoPronto(
  page: Page,
  titulo: 'Novo lançamento' | 'Editar lançamento' = 'Novo lançamento',
): Promise<Locator> {
  const painel = page.getByRole('dialog', { name: titulo, exact: true });
  await expect(painel.getByRole('heading', { name: titulo, exact: true })).toBeVisible();
  await expect(painel.getByLabel('Data', { exact: true })).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  return painel;
}

export async function criarLancamento(
  page: Page,
  dados: {
    readonly descricao: string;
    readonly valor: string;
    readonly tipo?: 'Despesa' | 'Receita';
    readonly categoria?: string;
    readonly data?: string;
  },
): Promise<void> {
  const criar = await abrirCriar(page);
  await criar
    .getByRole('button', { name: 'Lançamento Receita ou despesa', exact: true })
    .click();
  const painel = await painelDoLancamentoPronto(page);
  await painel.getByLabel('Descrição', { exact: true }).fill(dados.descricao);
  await painel.getByLabel('Valor (R$)', { exact: true }).fill(dados.valor);
  if (dados.tipo) await painel.getByLabel('Tipo', { exact: true }).selectOption({ label: dados.tipo });
  if (dados.categoria) await painel.getByLabel('Categoria', { exact: true }).selectOption({ label: dados.categoria });
  if (dados.data) await painel.getByLabel('Data', { exact: true }).fill(dados.data);
  const criado = page.waitForResponse((resposta) =>
    resposta.request().method() === 'POST' && resposta.url().endsWith('/api/financas/lancamentos') && resposta.status() === 201,
  );
  await painel.getByRole('button', { name: 'Lançar', exact: true }).click();
  await criado;
  await expect(page.locator('.aviso-rapido').last()).toContainText('Lançamento registrado.');
  await expect(painel).toHaveCount(0);
}

export async function criarContaFixa(
  page: Page,
  dados: {
    readonly descricao: string;
    readonly valor: string;
    readonly dia: string;
    readonly varia?: boolean;
    readonly inicio?: 'Este mês' | 'Próximo mês';
  },
): Promise<void> {
  const criar = await abrirCriar(page);
  await criar
    .getByRole('button', { name: 'Conta fixa Despesa que se repete todo mês', exact: true })
    .click();
  const painel = page.getByRole('dialog', { name: 'Nova conta fixa', exact: true });
  await expect(painel.getByRole('heading', { name: 'Nova conta fixa', exact: true })).toBeVisible();
  await painel.getByLabel('Descrição', { exact: true }).fill(dados.descricao);
  await painel.getByLabel('Valor (R$)', { exact: true }).fill(dados.valor);
  await painel.getByLabel('Vence todo dia', { exact: true }).fill(dados.dia);
  if (dados.varia) await painel.getByLabel('O valor muda todo mês (luz, água)', { exact: true }).check();
  if (dados.inicio) await painel.getByRole('radio', { name: dados.inicio, exact: true }).check();
  const criado = page.waitForResponse((resposta) =>
    resposta.request().method() === 'POST' && resposta.url().endsWith('/api/financas/contas-fixas') && resposta.status() === 201,
  );
  await painel.getByRole('button', { name: 'Criar conta fixa', exact: true }).click();
  await criado;
  await expect(painel).toHaveCount(0);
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
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: /^Atividade/ }).click();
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

// O formulário do evento recebe os valores iniciais no ciclo posterior à entrada do diálogo. A
// espera impede que uma digitação precoce seja substituída por esses valores iniciais.
export async function painelDoEventoPronto(
  page: Page,
  titulo: 'Novo evento' | 'Editar evento' = 'Novo evento',
): Promise<Locator> {
  const painel = page.getByRole('dialog', { name: titulo, exact: true });
  if (titulo === 'Novo evento') {
    await expect(painel.getByLabel('Data', { exact: true })).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
    await expect(painel.getByLabel('Repetir').locator('option:checked')).toHaveText('Não repete');
  } else {
    await expect(painel.getByLabel('Título', { exact: true })).not.toHaveValue('');
  }
  return painel;
}

export async function criarTrabalho(page: Page, nomeDoTrabalho: string): Promise<void> {
  await page.goto('/configuracao');
  await page.getByRole('button', { name: 'Adicionar trabalho', exact: true }).click();
  const painel = await painelDoTrabalhoPronto(page, 'Novo trabalho');
  await painel.getByLabel('Nome', { exact: true }).fill(nomeDoTrabalho);
  const criado = page.waitForResponse((resposta) =>
    resposta.request().method() === 'POST' && resposta.url().endsWith('/api/espacos') && resposta.status() === 201,
  );
  await painel.getByRole('button', { name: 'Criar trabalho', exact: true }).click();
  await criado;
  await expect(painel).toHaveCount(0);
}

export async function painelDoAvisoPronto(
  page: Page,
  titulo: 'Novo aviso' | 'Editar aviso' = 'Novo aviso',
): Promise<Locator> {
  const painel = page.getByRole('dialog', { name: titulo, exact: true });
  if (titulo === 'Novo aviso') {
    await expect(painel.getByRole('radio', { name: 'amarelo', exact: true })).toBeChecked();
    await expect(painel.getByRole('heading', { name: titulo, exact: true })).toBeFocused();
  } else await expect(painel.getByLabel('Recado', { exact: true })).not.toHaveValue('');
  return painel;
}

export async function criarAviso(
  page: Page,
  dados: {
    readonly texto: string;
    readonly espaco?: string;
    readonly validade?: string;
    readonly cor?: 'amarelo' | 'rosa' | 'azul' | 'verde';
    readonly fixado?: boolean;
  },
): Promise<number> {
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: /^Aviso/ }).click();
  const painel = await painelDoAvisoPronto(page);
  await painel.getByLabel('Recado', { exact: true }).fill(dados.texto);
  if (dados.espaco) await painel.getByLabel('Espaço', { exact: true }).selectOption({ label: dados.espaco });
  if (dados.validade) await painel.locator('input[type=date]').fill(dados.validade);
  if (dados.cor) await painel.getByRole('radio', { name: dados.cor, exact: true }).check();
  if (dados.fixado) await painel.getByLabel('Fixar no topo e no Hoje', { exact: true }).check();
  const criada = page.waitForResponse((resposta) =>
    resposta.request().method() === 'POST' && resposta.url().endsWith('/api/avisos') && resposta.status() === 201,
  );
  await painel.getByRole('button', { name: 'Publicar aviso', exact: true }).click();
  const resposta = await criada;
  await expect(page.locator('.aviso-rapido').last()).toContainText('Aviso publicado.');
  await expect(painel).toHaveCount(0);
  return Number((await resposta.json() as { id: number }).id);
}

export async function painelDaListaPronto(
  page: Page,
  titulo: 'Nova lista' | 'Editar lista' = 'Nova lista',
): Promise<Locator> {
  const painel = page.getByRole('dialog', { name: titulo, exact: true });
  if (titulo === 'Nova lista') await expect(painel.getByRole('heading', { name: titulo, exact: true })).toBeFocused();
  else await expect(painel.getByLabel('Nome', { exact: true })).not.toHaveValue('');
  return painel;
}

export async function criarLista(
  page: Page,
  dados: { readonly nome: string; readonly espaco?: string; readonly itens?: readonly string[] },
): Promise<number> {
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: /^Checklist/ }).click();
  const painel = await painelDaListaPronto(page);
  await painel.getByLabel('Nome', { exact: true }).fill(dados.nome);
  if (dados.espaco) await painel.getByLabel('Espaço', { exact: true }).selectOption({ label: dados.espaco });
  if (dados.itens) await painel.getByLabel('Itens, um por linha (opcional)', { exact: true }).fill(dados.itens.join('\n'));
  const criada = page.waitForResponse((resposta) =>
    resposta.request().method() === 'POST' && resposta.url().endsWith('/api/listas') && resposta.status() === 201,
  );
  await painel.getByRole('button', { name: 'Criar lista', exact: true }).click();
  const resposta = await criada;
  await expect(page.locator('.aviso-rapido').last()).toContainText('Lista criada.');
  await expect(painel).toHaveCount(0);
  return Number((await resposta.json() as { id: number }).id);
}

export async function painelDaMetaPronto(page: Page): Promise<Locator> {
  const painel = page.getByRole('dialog', { name: 'Nova meta', exact: true });
  await expect(painel.getByRole('radio', { name: 'Por etapas', exact: true })).toBeChecked();
  return painel;
}

export async function criarMetaPorEtapas(
  page: Page,
  dados: { readonly titulo: string; readonly etapas: readonly string[]; readonly espaco?: string; readonly sonho?: string; readonly prazo?: string },
): Promise<number> {
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: /^Meta/ }).click();
  const painel = await painelDaMetaPronto(page);
  await painel.getByLabel('Meta', { exact: true }).fill(dados.titulo);
  await painel.getByLabel('Etapas, uma por linha', { exact: true }).fill(dados.etapas.join('\n'));
  if (dados.espaco) await painel.getByLabel('Espaço', { exact: true }).selectOption({ label: dados.espaco });
  if (dados.sonho) await painel.getByLabel('Sonho (opcional)', { exact: true }).selectOption({ label: dados.sonho });
  if (dados.prazo) await painel.getByLabel('Prazo (opcional)', { exact: true }).fill(dados.prazo);
  const criada = page.waitForResponse((resposta) => resposta.request().method() === 'POST' && resposta.url().endsWith('/api/metas') && resposta.status() === 201);
  await painel.getByRole('button', { name: 'Criar meta', exact: true }).click();
  const resposta = await criada;
  await expect(page.locator('.aviso-rapido').last()).toContainText('Meta criada.');
  return Number((await resposta.json() as { id: number }).id);
}

export async function criarMetaNumerica(
  page: Page,
  dados: { readonly titulo: string; readonly unidade: string; readonly alvo: string; readonly inicial?: string },
): Promise<number> {
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: /^Meta/ }).click();
  const painel = await painelDaMetaPronto(page);
  await painel.getByText('Por número', { exact: true }).click();
  await painel.getByLabel('Meta', { exact: true }).fill(dados.titulo);
  await painel.getByLabel('Unidade', { exact: true }).fill(dados.unidade);
  await painel.getByLabel('Alvo', { exact: true }).fill(dados.alvo);
  if (dados.inicial) await painel.getByLabel('Onde você está hoje (opcional)', { exact: true }).fill(dados.inicial);
  const criada = page.waitForResponse((resposta) => resposta.request().method() === 'POST' && resposta.url().endsWith('/api/metas') && resposta.status() === 201);
  await painel.getByRole('button', { name: 'Criar meta', exact: true }).click();
  const resposta = await criada;
  await expect(page.locator('.aviso-rapido').last()).toContainText('Meta criada.');
  return Number((await resposta.json() as { id: number }).id);
}

export async function criarSonho(
  page: Page,
  dados: { readonly nome: string; readonly ilustracao?: 'Montanha' | 'Casa'; readonly espaco?: string },
): Promise<number> {
  await page.goto('/metas');
  await page.getByRole('button', { name: 'Sonho', exact: true }).click();
  const painel = page.getByRole('dialog', { name: 'Novo sonho', exact: true });
  await expect(painel.getByRole('radio', { name: 'Montanha', exact: true })).toBeChecked();
  await painel.getByLabel('Sonho', { exact: true }).fill(dados.nome);
  if (dados.ilustracao) await painel.getByText(dados.ilustracao, { exact: true }).click();
  if (dados.espaco) await painel.getByLabel('Espaço', { exact: true }).selectOption({ label: dados.espaco });
  const criado = page.waitForResponse((resposta) => resposta.request().method() === 'POST' && resposta.url().endsWith('/api/sonhos') && resposta.status() === 201);
  await painel.getByRole('button', { name: 'Criar sonho', exact: true }).click();
  const resposta = await criado;
  await expect(page.locator('.aviso-rapido').last()).toContainText('Sonho criado. Agora ligue metas a ele.');
  return Number((await resposta.json() as { id: number }).id);
}

export function respostaDosAvisos(page: Page): Promise<Response> {
  return page.waitForResponse((resposta) => new URL(resposta.url()).pathname === '/api/avisos' && resposta.request().method() === 'GET' && resposta.status() === 200);
}

export function respostaDasListas(page: Page): Promise<Response> {
  return page.waitForResponse((resposta) => new URL(resposta.url()).pathname === '/api/listas' && resposta.request().method() === 'GET' && resposta.status() === 200);
}

export function nota(page: Page, texto: string): Locator {
  const textoExato = new RegExp(`^${texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
  return page.locator('article.nota-p').filter({ has: page.locator('p', { hasText: textoExato }) });
}

export async function criarEvento(
  page: Page,
  dados: {
    readonly titulo: string;
    readonly data: string;
    readonly espaco?: string;
    readonly inicio?: string;
    readonly fim?: string;
    readonly local?: string;
    readonly descricao?: string;
    readonly repetir?: 'DIARIA' | 'SEMANAL' | 'MENSAL' | 'ANUAL';
    readonly ate?: string;
  },
): Promise<number> {
  const criar = await abrirCriar(page);
  await criar.getByRole('button', { name: /^Evento/ }).click();
  const painel = await painelDoEventoPronto(page);
  await painel.getByLabel('Título', { exact: true }).fill(dados.titulo);
  await painel.getByLabel('Data', { exact: true }).fill(dados.data);
  if (dados.espaco) await painel.getByLabel('Espaço').selectOption({ label: dados.espaco });
  if (dados.inicio) await painel.getByLabel('Início', { exact: true }).fill(dados.inicio);
  if (dados.fim) await painel.getByLabel('Fim', { exact: true }).fill(dados.fim);
  if (dados.local) await painel.getByLabel('Local', { exact: true }).fill(dados.local);
  if (dados.descricao) await painel.getByLabel('Descrição').fill(dados.descricao);
  if (dados.repetir) {
    const nomesDasRepeticoes = {
      DIARIA: 'Todo dia',
      SEMANAL: 'Toda semana',
      MENSAL: 'Todo mês',
      ANUAL: 'Todo ano',
    } as const;
    await painel.getByLabel('Repetir').selectOption({ label: nomesDasRepeticoes[dados.repetir] });
  }
  if (dados.ate) await painel.getByLabel('Até (opcional)').fill(dados.ate);
  const criado = page.waitForResponse((resposta) =>
    resposta.request().method() === 'POST' && resposta.url().endsWith('/api/eventos') && resposta.status() === 201,
  );
  await painel.getByRole('button', { name: 'Criar evento', exact: true }).click();
  const resposta = await criado;
  await expect(page.locator('.aviso-rapido').last()).toContainText('Evento criado.');
  await expect(painel).toHaveCount(0);
  return Number((await resposta.json() as { id: number }).id);
}

export function respostaDosEventos(page: Page, de: string, ate: string): Promise<Response> {
  return page.waitForResponse((resposta) => {
    const url = new URL(resposta.url());
    return resposta.request().method() === 'GET' &&
      url.pathname === '/api/eventos' &&
      url.searchParams.get('de') === de &&
      url.searchParams.get('ate') === ate &&
      resposta.status() === 200;
  });
}

export async function registrarTempo(
  page: Page,
  dados: { readonly horas: string; readonly minutos: string; readonly espaco: string; readonly atividade?: string },
): Promise<void> {
  const painel = page.getByRole('dialog', { name: 'Registrar tempo', exact: true });
  await expect(painel).toBeVisible();
  await painel.getByLabel('Horas', { exact: true }).fill(dados.horas);
  await painel.getByLabel('Minutos', { exact: true }).fill(dados.minutos);
  await painel.getByLabel('Espaço', { exact: true }).selectOption({ label: dados.espaco });
  if (dados.atividade) await painel.getByLabel('Atividade (opcional)', { exact: true }).selectOption({ label: dados.atividade });
  await painel.getByRole('button', { name: 'Registrar', exact: true }).click();
}

export async function abrirDesempenho(page: Page): Promise<void> {
  await page.goto('/desempenho');
  await expect(page.getByRole('heading', { name: 'Desempenho', exact: true })).toBeVisible();
}

export function pilula(page: Page): Locator {
  return page.getByRole('group', { name: 'Cronômetro', exact: true });
}
