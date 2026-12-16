import { expect, test, type Page, type Route } from '@playwright/test';
import { telaPronta } from './apoio';

const TOKEN = 'a'.repeat(43);
const EMAIL = 'ana@exemplo.com.br';
const SENHA = 'senha-valida-123';
const DETALHE_DO_LIMITE = 'Muitas tentativas. Tente de novo em alguns minutos.';

type ResultadoDoLink = 'sucesso' | 'invalido' | 'falha' | 'preso';

interface Modo {
  entrar: 401 | 403 | 429;
  cadastrar: 202 | 429;
  esqueci: 202 | 429;
  confirmar: ResultadoDoLink;
  conferir: ResultadoDoLink;
  redefinir: 204 | 429;
}

interface Medidas {
  readonly topoDoCartao: number;
  readonly baseDoCartao: number;
  readonly alturaDaJanela: number;
  readonly rolagemDoPalco: number;
  readonly clienteDoPalco: number;
  readonly rolagemDoFormulario: number;
  readonly clienteDoFormulario: number;
  readonly rolagemDoDocumento: number;
  readonly clienteDoDocumento: number;
  readonly larguraDoDocumento: number;
  readonly clienteDaJanela: number;
}

const modoPadrao = (): Modo => ({
  entrar: 401,
  cadastrar: 202,
  esqueci: 202,
  confirmar: 'sucesso',
  conferir: 'sucesso',
  redefinir: 204,
});

async function responderErro(route: Route, status: number, extra: Record<string, string> = {}): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/problem+json',
    body: JSON.stringify({ status, ...extra }),
  });
}

async function prepararRotas(page: Page, modo: Modo): Promise<() => Promise<void>> {
  const pendencias: (() => void)[] = [];

  const responderLink = async (route: Route, resultado: ResultadoDoLink): Promise<void> => {
    if (resultado === 'preso') {
      await new Promise<void>((resolver) => pendencias.push(resolver));
      await route.abort();
      return;
    }
    if (resultado === 'sucesso') {
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ email: EMAIL }) });
      return;
    }
    if (resultado === 'invalido') {
      await responderErro(route, 422, { codigo: 'LINK_INVALIDO' });
      return;
    }
    await responderErro(route, 500, { detail: 'Erro inesperado.' });
  };

  await page.route('**/api/auth/**', async (route) => {
    const caminho = new URL(route.request().url()).pathname;
    if (caminho.endsWith('/renovar')) {
      await responderErro(route, 401);
      return;
    }
    if (caminho.endsWith('/entrar')) {
      if (modo.entrar === 403) {
        await responderErro(route, 403, { codigo: 'EMAIL_NAO_CONFIRMADO' });
      } else if (modo.entrar === 429) {
        await responderErro(route, 429, { detail: DETALHE_DO_LIMITE });
      } else {
        await responderErro(route, 401);
      }
      return;
    }
    if (caminho.endsWith('/cadastrar')) {
      if (modo.cadastrar === 429) await responderErro(route, 429, { detail: DETALHE_DO_LIMITE });
      else await route.fulfill({ status: 202 });
      return;
    }
    if (caminho.endsWith('/esqueci-a-senha')) {
      if (modo.esqueci === 429) await responderErro(route, 429, { detail: DETALHE_DO_LIMITE });
      else await route.fulfill({ status: 202 });
      return;
    }
    if (caminho.endsWith('/confirmar-email')) {
      await responderLink(route, modo.confirmar);
      return;
    }
    if (caminho.endsWith('/redefinir-senha/conferir')) {
      await responderLink(route, modo.conferir);
      return;
    }
    if (caminho.endsWith('/redefinir-senha')) {
      if (modo.redefinir === 429) await responderErro(route, 429, { detail: DETALHE_DO_LIMITE });
      else await route.fulfill({ status: 204 });
      return;
    }
    await route.fallback();
  });

  return async () => {
    for (const resolver of pendencias.splice(0)) resolver();
    if (!page.isClosed()) await page.waitForTimeout(0);
  };
}

async function abrir(page: Page, caminho: string, titulo: string): Promise<void> {
  // Uma navegação de documento zera os sinais do componente entre as 19 telas.
  await page.goto('/entrar');
  await telaPronta(page, 'Que bom te ver');
  if (caminho !== '/entrar') await page.goto(caminho);
  await telaPronta(page, titulo);
}

async function preencherCadastro(page: Page): Promise<void> {
  await page.getByLabel('Seu nome', { exact: true }).fill('Ana Teste');
  await page.getByLabel('E-mail', { exact: true }).fill(EMAIL);
  await page.getByLabel('Crie uma senha', { exact: true }).fill(SENHA);
}

async function preencherEntrar(page: Page): Promise<void> {
  await page.getByLabel('E-mail', { exact: true }).fill(EMAIL);
  await page.getByLabel('Senha', { exact: true }).fill(SENHA);
}

async function preencherEsqueci(page: Page): Promise<void> {
  await page.getByLabel('E-mail', { exact: true }).fill(EMAIL);
}

async function medirSemRolagem(page: Page, tela: string, largura: number, altura: number): Promise<void> {
  const medidas = await page.evaluate<Medidas>(() => {
    const cartao = document.querySelector<HTMLElement>('.cartao')!;
    const palco = document.querySelector<HTMLElement>('#palco')!;
    const formulario = document.querySelector<HTMLElement>('.lado-form')!;
    const caixa = cartao.getBoundingClientRect();
    return {
      topoDoCartao: caixa.top,
      baseDoCartao: caixa.bottom,
      alturaDaJanela: window.innerHeight,
      rolagemDoPalco: palco.scrollHeight,
      clienteDoPalco: palco.clientHeight,
      rolagemDoFormulario: formulario.scrollHeight,
      clienteDoFormulario: formulario.clientHeight,
      rolagemDoDocumento: document.documentElement.scrollHeight,
      clienteDoDocumento: document.documentElement.clientHeight,
      larguraDoDocumento: document.documentElement.scrollWidth,
      clienteDaJanela: document.documentElement.clientWidth,
    };
  });
  const caso = `${tela} em ${largura}×${altura}`;
  expect(medidas.topoDoCartao, `${caso}: o cartão começa dentro da janela`).toBeGreaterThanOrEqual(0);
  expect(medidas.baseDoCartao, `${caso}: o cartão termina dentro da janela`).toBeLessThanOrEqual(medidas.alturaDaJanela);
  expect(medidas.rolagemDoPalco, `${caso}: #palco não rola verticalmente`).toBeLessThanOrEqual(medidas.clienteDoPalco + 1);
  expect(medidas.rolagemDoFormulario, `${caso}: .lado-form não rola verticalmente`).toBeLessThanOrEqual(medidas.clienteDoFormulario + 1);
  expect(medidas.rolagemDoDocumento, `${caso}: o documento não rola verticalmente`).toBeLessThanOrEqual(medidas.alturaDaJanela + 1);
  expect(medidas.larguraDoDocumento, `${caso}: o documento não rola horizontalmente`).toBeLessThanOrEqual(medidas.clienteDaJanela);
}

async function conferirTodasAsTelas(page: Page, modo: Modo, largura: number, altura: number): Promise<void> {
  const liberarPendencias = await prepararRotas(page, modo);
  const medir = async (nome: string): Promise<void> => medirSemRolagem(page, nome, largura, altura);

  try {
    modo.entrar = 401;
    await abrir(page, '/entrar', 'Que bom te ver');
    await medir('entrar');

    await preencherEntrar(page);
    await page.locator('form').getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('E-mail ou senha inválidos.');
    await medir('entrar com erro');

    await abrir(page, '/entrar', 'Que bom te ver');
    modo.entrar = 403;
    await preencherEntrar(page);
    await page.locator('form').getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Confirme seu e-mail para entrar.');
    await medir('entrar não confirmado');

    await abrir(page, '/entrar', 'Que bom te ver');
    modo.entrar = 429;
    await preencherEntrar(page);
    await page.locator('form').getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.locator('.erro-geral')).toBeVisible();
    await medir('entrar com limite');

    await abrir(page, '/criar-conta', 'Crie sua conta');
    await medir('cadastro');

    await page.locator('form').getByRole('button', { name: 'Criar conta', exact: true }).click();
    await expect(page.locator('#nome-msg')).toHaveText('Informe o seu nome.');
    await expect(page.locator('#email-msg')).toHaveText('Informe o e-mail.');
    await expect(page.locator('#senha-msg')).toHaveText('Informe a senha.');
    await medir('cadastro com três erros');

    await abrir(page, '/criar-conta', 'Crie sua conta');
    modo.cadastrar = 429;
    await preencherCadastro(page);
    await page.locator('form').getByRole('button', { name: 'Criar conta', exact: true }).click();
    await expect(page.locator('.erro-geral')).toBeVisible();
    await medir('cadastro com limite');

    await abrir(page, '/esqueci-a-senha', 'Esqueceu a senha?');
    await medir('esqueci');

    modo.esqueci = 429;
    await preencherEsqueci(page);
    await page.locator('form').getByRole('button', { name: 'Enviar o link', exact: true }).click();
    await expect(page.locator('.erro-geral')).toBeVisible();
    await medir('esqueci com limite');

    await abrir(page, '/criar-conta', 'Crie sua conta');
    modo.cadastrar = 202;
    await preencherCadastro(page);
    await page.locator('form').getByRole('button', { name: 'Criar conta', exact: true }).click();
    await telaPronta(page, 'Confira o seu e-mail');
    await medir('enviado-cadastro');

    await abrir(page, '/esqueci-a-senha', 'Esqueceu a senha?');
    modo.esqueci = 202;
    await preencherEsqueci(page);
    await page.locator('form').getByRole('button', { name: 'Enviar o link', exact: true }).click();
    await telaPronta(page, 'Confira o seu e-mail');
    await medir('enviado-senha');

    modo.confirmar = 'preso';
    await abrir(page, `/confirmar-email#token=${TOKEN}`, 'Confirmando o seu e-mail');
    await medir('confirmando');
    await liberarPendencias();

    modo.confirmar = 'sucesso';
    await abrir(page, `/confirmar-email#token=${TOKEN}`, 'E-mail confirmado');
    await medir('confirmado');

    modo.conferir = 'preso';
    await abrir(page, `/redefinir-senha#token=${TOKEN}`, 'Abrindo o link');
    await medir('conferindo');
    await liberarPendencias();

    modo.conferir = 'sucesso';
    await abrir(page, `/redefinir-senha#token=${TOKEN}`, 'Crie uma senha nova');
    await medir('nova-senha');

    modo.redefinir = 429;
    await page.getByLabel('Senha nova', { exact: true }).fill(SENHA);
    await page.locator('form').getByRole('button', { name: 'Salvar a senha nova', exact: true }).click();
    await expect(page.locator('.erro-geral')).toBeVisible();
    await medir('nova-senha com limite');

    modo.redefinir = 204;
    await abrir(page, `/redefinir-senha#token=${TOKEN}`, 'Crie uma senha nova');
    await page.getByLabel('Senha nova', { exact: true }).fill(SENHA);
    await page.locator('form').getByRole('button', { name: 'Salvar a senha nova', exact: true }).click();
    await telaPronta(page, 'Senha alterada');
    await medir('senha-alterada');

    modo.confirmar = 'invalido';
    await abrir(page, `/confirmar-email#token=${TOKEN}`, 'Este link não vale mais');
    await medir('expirado');

    modo.confirmar = 'falha';
    await abrir(page, `/confirmar-email#token=${TOKEN}`, 'Não deu para abrir o link');
    await medir('falha');
  } finally {
    await liberarPendencias();
  }
}

const tamanhos = [
  { projeto: 'chromium', largura: 1366, altura: 768 },
  { projeto: 'chromium', largura: 1280, altura: 720 },
  { projeto: 'chromium', largura: 1024, altura: 640 },
  { projeto: 'chromium', largura: 901, altura: 640 },
  { projeto: 'chromium', largura: 900, altura: 640 },
  { projeto: 'celular', largura: 360, altura: 640 },
  { projeto: 'celular', largura: 375, altura: 812 },
  { projeto: 'celular', largura: 412, altura: 915 },
] as const;

for (const tamanho of tamanhos) {
  test(`as 19 telas de acesso cabem sem rolagem em ${tamanho.largura}×${tamanho.altura}`, async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    test.skip(testInfo.project.name !== tamanho.projeto, `este tamanho pertence ao projeto ${tamanho.projeto}`);
    await page.setViewportSize({ width: tamanho.largura, height: tamanho.altura });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await conferirTodasAsTelas(page, modoPadrao(), tamanho.largura, tamanho.altura);
  });
}
