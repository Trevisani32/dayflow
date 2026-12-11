import { expect, test } from '@playwright/test';
import {
  caminhoDoLink,
  criarContaConfirmada,
  emailUnico,
  entrarCom,
  esperarEmails,
  sair,
  telaPronta,
} from './apoio';

test('cadastro, confirmação e primeiro login', async ({ page, request }) => {
  const email = emailUnico('cadastro');
  const senha = 'senha-do-cadastro-123';
  await page.goto('/criar-conta');
  await telaPronta(page, 'Crie sua conta');
  await page.getByLabel('Seu nome', { exact: true }).fill('Ana Cadastro');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Crie uma senha', { exact: true }).fill(senha);
  await page.locator('form').getByRole('button', { name: 'Criar conta', exact: true }).click();
  await telaPronta(page, 'Confira o seu e-mail');
  await expect(page.locator('#tela')).toContainText(email);
  const [mensagem] = await esperarEmails(request, email, 'Confirme seu e-mail no DayFlow');
  await page.goto(caminhoDoLink(mensagem, 'confirmar-email'));
  await telaPronta(page, 'E-mail confirmado');
  await expect(page).toHaveURL(/\/confirmar-email$/);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await telaPronta(page, 'Que bom te ver');
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue(email);
  await page.getByLabel('Senha', { exact: true }).fill(senha);
  await page.locator('form').getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), Ana$/ })).toBeVisible();
  await page.goto('/configuracao');
  await expect(page.getByRole('heading', { name: 'Minha conta' })).toBeVisible();
  await expect(page.locator('.pessoa')).toContainText(email);
  await expect(page.getByText('Pessoal', { exact: true })).toBeVisible();
  await expect(page.getByText('Trabalho, só você', { exact: true })).toHaveCount(1);
});

test('login não confirmado reenvia a confirmação', async ({ page, request }) => {
  const email = emailUnico('nao-confirmado');
  const senha = 'senha-nao-confirmada-123';
  expect((await request.post('/api/auth/cadastrar', { data: { nome: 'Conta Nova', email, senha } })).status()).toBe(202);
  await entrarCom(page, email, 'senha-errada-123');
  await expect(page.getByRole('alert')).toContainText('E-mail ou senha inválidos');
  await entrarCom(page, email, senha);
  await expect(page.getByRole('alert')).toContainText('Confirme seu e-mail para entrar.');
  await page.getByRole('button', { name: 'Reenviar o link' }).click();
  await telaPronta(page, 'Confira o seu e-mail');
  await expect(await esperarEmails(request, email, 'Confirme seu e-mail no DayFlow', 2)).toHaveLength(2);
  await page.getByRole('button', { name: 'reenviar o link' }).click();
  await expect(page.getByRole('status')).toContainText('Mandamos outro link.');
  await expect(page.getByRole('button', { name: /reenviar em \d+ s/ })).toBeDisabled();
});

test('esqueci a senha encerra as outras sessões', async ({ browser, page, request }) => {
  const conta = await criarContaConfirmada(request);
  await entrarCom(page, conta.email, conta.senha);
  await expect(page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), Ana$/ })).toBeVisible();
  const outro = await browser.newContext();
  const outraPagina = await outro.newPage();
  await outraPagina.goto('/entrar');
  await telaPronta(outraPagina, 'Que bom te ver');
  await outraPagina.getByRole('button', { name: 'Esqueci a senha' }).click();
  await telaPronta(outraPagina, 'Esqueceu a senha?');
  await outraPagina.getByLabel('E-mail', { exact: true }).fill(conta.email);
  await outraPagina.getByRole('button', { name: 'Enviar o link', exact: true }).click();
  await telaPronta(outraPagina, 'Confira o seu e-mail');
  const [mensagem] = await esperarEmails(request, conta.email, 'Redefinir sua senha do DayFlow');
  await outraPagina.goto(caminhoDoLink(mensagem, 'redefinir-senha'));
  await telaPronta(outraPagina, 'Crie uma senha nova');
  await expect(outraPagina.locator('form input[autocomplete="username"]')).toHaveValue(conta.email);
  const novaSenha = 'senha-nova-da-jornada-123';
  await outraPagina.getByLabel('Senha nova', { exact: true }).fill(novaSenha);
  await outraPagina.getByRole('button', { name: 'Salvar a senha nova', exact: true }).click();
  await telaPronta(outraPagina, 'Senha alterada');
  await outraPagina.goto(caminhoDoLink(mensagem, 'redefinir-senha'));
  await telaPronta(outraPagina, 'Este link não vale mais');
  await page.reload();
  await telaPronta(page, 'Que bom te ver');
  await entrarCom(page, conta.email, conta.senha);
  await expect(page.getByRole('alert')).toContainText('E-mail ou senha inválidos');
  await entrarCom(page, conta.email, novaSenha);
  await expect(page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), Ana$/ })).toBeVisible();
  await outro.close();
});

test('links inválidos mostram a tela expirada', async ({ page }) => {
  await page.goto(`/confirmar-email#token=${'x'.repeat(43)}`);
  await telaPronta(page, 'Este link não vale mais');
  await page.goto('/redefinir-senha');
  await telaPronta(page, 'Este link não vale mais');
  await page.getByRole('button', { name: 'Pedir outro link', exact: true }).click();
  await telaPronta(page, 'Esqueceu a senha?');
});

test('trocar minha senha', async ({ page, request }) => {
  const conta = await criarContaConfirmada(request);
  await entrarCom(page, conta.email, conta.senha);
  await expect(page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), Ana$/ })).toBeVisible();
  await page.goto('/configuracao');
  await page.getByRole('button', { name: 'Trocar minha senha', exact: true }).click();
  const painel = page.getByRole('dialog', { name: 'Trocar minha senha' });
  await painel.getByLabel('Senha atual', { exact: true }).fill(conta.senha);
  await painel.getByLabel('Nova senha', { exact: true }).fill('senha-trocada-123');
  await painel.getByLabel('Repita a nova senha', { exact: true }).fill('senha-trocada-123');
  await painel.getByRole('button', { name: 'Trocar senha', exact: true }).click();
  await sair(page);
  await entrarCom(page, conta.email, 'senha-trocada-123');
  await expect(page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), Ana$/ })).toBeVisible();
});

test('validação no cliente', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'a validação completa roda uma vez no Chromium');
  await page.goto('/criar-conta');
  await telaPronta(page, 'Crie sua conta');
  await page.locator('form').getByRole('button', { name: 'Criar conta', exact: true }).click();
  await expect(page.locator('#nome-msg')).toHaveText('Informe o seu nome.');
  await expect(page.locator('#email-msg')).toHaveText('Informe o e-mail.');
  await expect(page.locator('#senha-msg')).toHaveText('Informe a senha.');
  const campo = page.getByLabel('E-mail', { exact: true });
  await campo.fill('ana@gmial.com');
  await campo.blur();
  await page.getByRole('button', { name: 'ana@gmail.com', exact: true }).click();
  await expect(campo).toHaveValue('ana@gmail.com');
  await page.getByLabel('Crie uma senha', { exact: true }).fill('curta');
  await expect(page.locator('.forca')).toHaveText('Curta demais');
  await page.getByLabel('Crie uma senha', { exact: true }).fill('Senha-bem-forte-123!');
  await expect(page.locator('.forca')).toHaveText('Forte');
});
