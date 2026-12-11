import { expect, test } from '@playwright/test';
import { emailUnico, entrarCom, entrarNoHoje, sair, telaPronta } from './apoio';

test('login certo mostra a saudação', async ({ page }) => {
  await entrarNoHoje(page);
});

test('credenciais erradas mostram mensagem', async ({ page }) => {
  await entrarCom(page, emailUnico('inexistente'), 'senha-errada-123');
  await expect(page.getByRole('alert')).toContainText('E-mail ou senha inválidos');
});

test('recarregar mantém a sessão e o cookie de renovação', async ({ page }) => {
  await entrarNoHoje(page);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), Dono$/ }),
  ).toBeVisible();
  expect(
    (await page.context().cookies()).some((cookie) => cookie.name === 'dayflow_renovacao'),
  ).toBe(true);
});

test('token de acesso não aparece nos storages', async ({ page }) => {
  let token = '';
  page.on('response', async (resposta) => {
    if (resposta.url().endsWith('/api/auth/entrar')) token = (await resposta.json()).tokenAcesso;
  });
  await entrarNoHoje(page);
  const storages = await page.evaluate(() =>
    [...Object.values(localStorage), ...Object.values(sessionStorage)].join('|'),
  );
  expect(storages).not.toContain(token);
});

test('sair encerra a sessão depois de recarregar', async ({ page }) => {
  await entrarNoHoje(page);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), Dono$/ }),
  ).toBeVisible();
  await sair(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Que bom te ver' })).toBeVisible();
});

test('rota protegida guarda retorno e mostrar senha alterna sem mudar rótulo', async ({ page }) => {
  await page.goto('/configuracao');
  await expect(page).toHaveURL(/\/entrar\?retorno=/);
  await telaPronta(page, 'Que bom te ver');
  const campo = page.getByLabel('Senha', { exact: true });
  await expect(campo).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Mostrar a senha' }).click();
  await expect(campo).toHaveAttribute('type', 'text');
});

test('formulários ficam no DOM normal para o gerenciador de senhas', async ({ page }) => {
  await page.goto('/entrar');
  await telaPronta(page, 'Que bom te ver');
  expect(await page.evaluate(() => ({
    sombra: [...document.querySelectorAll('*')].some((elemento) => elemento.shadowRoot),
    raizDaSenha: document.querySelector('input[autocomplete="current-password"]')?.getRootNode() === document,
    mesmoForm: document.querySelector('input[autocomplete="current-password"]')?.form?.contains(document.querySelector('input[type="email"][autocomplete="email"]')),
  }))).toEqual({ sombra: false, raizDaSenha: true, mesmoForm: true });

  await page.goto('/criar-conta');
  await telaPronta(page, 'Crie sua conta');
  expect(await page.evaluate(() => {
    const formulario = document.querySelector('form');
    return {
      sombra: [...document.querySelectorAll('*')].some((elemento) => elemento.shadowRoot),
      normal: [...formulario!.querySelectorAll('input')].every((input) => input.getRootNode() === document),
      preenchimento: ['name', 'email', 'new-password'].every((valor) => !!formulario?.querySelector(`input[autocomplete="${valor}"]`)),
    };
  })).toEqual({ sombra: false, normal: true, preenchimento: true });
});
