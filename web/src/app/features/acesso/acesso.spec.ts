import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { routes } from '../../app.routes';

describe('Acesso', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    harness = await RouterTestingHarness.create();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
  });

  function raiz(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  async function estabilizar(): Promise<void> {
    harness.fixture.detectChanges();
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }

  function preencher(seletor: string, valor: string): void {
    const campo = raiz().querySelector(seletor) as HTMLInputElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  }

  function submeter(): void {
    raiz().querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  it('mantém o hospedeiro e os formulários no DOM normal', async () => {
    await harness.navigateByUrl('/entrar');

    expect(raiz().id).toBe('acesso');
    expect([...document.querySelectorAll('*')].some((elemento) => elemento.shadowRoot)).toBe(false);
    expect(raiz().querySelector('form')?.getRootNode()).toBe(document);
  });

  it('mostra entrar com abas visíveis e a aba pressionada', async () => {
    await harness.navigateByUrl('/entrar');

    expect(raiz().textContent).toContain('Que bom te ver');
    expect(raiz().querySelector('.abas')).not.toBeNull();
    expect(raiz().querySelector('.abas button[aria-pressed="true"]')?.textContent).toContain('Entrar');
  });

  it('esconde a mensagem do campo sem erro', async () => {
    await harness.navigateByUrl('/entrar');

    expect(getComputedStyle(raiz().querySelector('#email-msg') as Element).display).toBe('none');
  });

  it('marca os dois campos do login vazios sem chamar a API', async () => {
    await harness.navigateByUrl('/entrar');
    submeter();
    await estabilizar();

    expect(raiz().querySelectorAll('input[aria-invalid="true"]')).toHaveLength(2);
    expect(http.match(() => true)).toHaveLength(0);
  });

  it('alterna a visibilidade e os atributos da senha', async () => {
    await harness.navigateByUrl('/entrar');
    const botao = raiz().querySelector('button.olho') as HTMLButtonElement;
    const campo = raiz().querySelector('#senha') as HTMLInputElement;

    botao.click();
    await estabilizar();

    expect(campo.type).toBe('text');
    expect(botao.getAttribute('aria-label')).toBe('Esconder a senha');
    expect(botao.getAttribute('aria-pressed')).toBe('true');
  });

  it('mostra o aviso de credenciais inválidas no 401', async () => {
    await harness.navigateByUrl('/entrar');
    preencher('#email', 'ana@teste.local');
    preencher('#senha', 'senha-de-teste-123');
    submeter();
    const requisicao = http.expectOne('/api/auth/entrar');
    requisicao.flush({ detail: 'E-mail ou senha inválidos.' }, { status: 401, statusText: 'Unauthorized' });
    await estabilizar();

    expect(raiz().querySelector('.erro-geral')?.textContent).toContain('E-mail ou senha inválidos.');
  });

  it('mostra a caixa de confirmação no 403 EMAIL_NAO_CONFIRMADO', async () => {
    await harness.navigateByUrl('/entrar');
    preencher('#email', 'ana@teste.local');
    preencher('#senha', 'senha-de-teste-123');
    submeter();
    const requisicao = http.expectOne('/api/auth/entrar');
    requisicao.flush(
      { codigo: 'EMAIL_NAO_CONFIRMADO', detail: 'Confirme seu e-mail para entrar.' },
      { status: 403, statusText: 'Forbidden' },
    );
    await estabilizar();

    expect(raiz().querySelector('.caixa-aviso')?.textContent).toContain('ana@teste.local');
  });

  it('navega para o retorno seguro depois de entrar', async () => {
    await harness.navigateByUrl('/entrar?retorno=%2Fconfirmar-email');
    preencher('#email', 'ana@teste.local');
    preencher('#senha', 'senha-de-teste-123');
    submeter();
    const requisicao = http.expectOne('/api/auth/entrar');
    requisicao.flush({ tokenAcesso: 'token', usuario: { id: 1, nome: 'Ana', email: 'ana@teste.local' } });
    await estabilizar();

    expect(router.url).toBe('/confirmar-email');
  });

  it('mostra cadastro e o primeiro nome na vitrine', async () => {
    await harness.navigateByUrl('/criar-conta');
    preencher('#nome', 'Ana Maria');
    await estabilizar();

    expect(raiz().querySelector('.abas button[aria-pressed="true"]')?.textContent).toContain('Criar conta');
    expect(raiz().querySelector('.nome-v')?.textContent).toContain(', Ana');
  });

  it('mostra Caps Lock ao digitar a senha do login', async () => {
    await harness.navigateByUrl('/entrar');
    const evento = new KeyboardEvent('keyup');
    Object.defineProperty(evento, 'getModifierState', { value: (tecla: string) => tecla === 'CapsLock' });
    (raiz().querySelector('#senha') as HTMLInputElement).dispatchEvent(evento);
    await estabilizar();

    expect(raiz().textContent).toContain('Caps Lock ligado');
  });

  it('mostra o link expirado sem fragmento e não chama a API', async () => {
    await harness.navigateByUrl('/confirmar-email');
    await estabilizar();

    expect(raiz().textContent).toContain('Este link não vale mais');
    expect(http.match(() => true)).toHaveLength(0);
  });

  it('confere o link de redefinição e mostra a senha nova', async () => {
    await harness.navigateByUrl('/redefinir-senha#token=abc');
    const requisicao = http.expectOne('/api/auth/redefinir-senha/conferir');
    expect(requisicao.request.body).toEqual({ token: 'abc' });
    requisicao.flush({ email: 'ana@teste.local' });
    await estabilizar();

    expect(raiz().textContent).toContain('Crie uma senha nova');
    expect(raiz().textContent).toContain('ana@teste.local');
    expect(router.url).toBe('/redefinir-senha');
  });

  it('mostra o link expirado quando conferir devolve 422', async () => {
    await harness.navigateByUrl('/redefinir-senha#token=abc');
    const requisicao = http.expectOne('/api/auth/redefinir-senha/conferir');
    requisicao.flush({ codigo: 'LINK_INVALIDO' }, { status: 422, statusText: 'Unprocessable Entity' });
    await estabilizar();

    expect(raiz().textContent).toContain('Este link não vale mais');
  });

  it('processa dois links novos na mesma rota e ignora a repetição do mesmo token', async () => {
    await harness.navigateByUrl('/confirmar-email#token=primeiro');
    http.expectOne('/api/auth/confirmar-email').flush({ email: 'ana@teste.local' });
    await estabilizar();

    await harness.navigateByUrl('/confirmar-email#token=segundo');
    const segundo = http.expectOne('/api/auth/confirmar-email');
    expect(segundo.request.body).toEqual({ token: 'segundo' });
    segundo.flush({ email: 'ana@teste.local' });
    await estabilizar();

    await harness.navigateByUrl('/confirmar-email#token=segundo');
    await estabilizar();
    expect(http.match('/api/auth/confirmar-email')).toHaveLength(0);
  });

  it('mostra expirado ao reabrir o link de redefinição já consumido na mesma aba', async () => {
    await harness.navigateByUrl('/redefinir-senha#token=abc');
    http.expectOne('/api/auth/redefinir-senha/conferir').flush({ email: 'ana@teste.local' });
    await estabilizar();
    preencher('#senha', 'senha-nova-de-teste-123');
    submeter();
    http.expectOne('/api/auth/redefinir-senha').flush(null);
    await estabilizar();

    await harness.navigateByUrl('/redefinir-senha#token=abc');
    await estabilizar();

    expect(raiz().textContent).toContain('Este link não vale mais');
    expect(http.match('/api/auth/redefinir-senha/conferir')).toHaveLength(0);
  });

  it('impede duas submissões enquanto o primeiro envio está em andamento', async () => {
    await harness.navigateByUrl('/criar-conta');
    preencher('#nome', 'Ana');
    preencher('#email', 'ana@teste.local');
    preencher('#senha', 'senha-de-teste-123');
    submeter();
    submeter();

    const requisicoes = http.match('/api/auth/cadastrar');
    expect(requisicoes).toHaveLength(1);
    requisicoes[0].flush(null);
    await estabilizar();
  });
});
