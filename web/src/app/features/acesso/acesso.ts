import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  ViewEncapsulation,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { mensagemDoCampo } from '../../core/http/erros-http';
import { dataPorExtenso } from '../../shared/datas/data-por-extenso';
import { saudacao } from '../../shared/datas/saudacao';
import { IC } from '../../shared/icone/icones';
import { ContaPublicaService } from './conta-publica.service';
import {
  type AcaoDoAcesso,
  type CampoDoAcesso,
  medirSenha,
  primeiroNome,
  regraDoCampo,
  sugerirEmail,
} from './regras-do-acesso';
import { tokenDoFragmento } from './token-do-fragmento';

type Tela =
  | 'entrar'
  | 'cadastro'
  | 'esqueci'
  | 'enviado-cadastro'
  | 'enviado-senha'
  | 'confirmando'
  | 'conferindo'
  | 'confirmado'
  | 'nova-senha'
  | 'senha-alterada'
  | 'expirado'
  | 'falha';

type Erros = Partial<Record<CampoDoAcesso, string>>;

@Component({
  selector: 'app-acesso',
  imports: [RouterOutlet],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acesso.html',
  styleUrl: './acesso.css',
  host: {
    id: 'acesso',
    '[attr.data-tela]': 'alvo()',
    '(window:pointermove)': 'inclinar($event)',
  },
})
export class Acesso {
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly conta = inject(ContaPublicaService);
  private readonly documento = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reduz =
    this.documento.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
  private token: string | null = null;
  private ultimoTokenDeConfirmacao: string | null = null;
  private ultimoTokenDeRedefinicao: string | null = null;
  private limpandoFragmento: 'confirmar-email' | 'redefinir-senha' | null = null;
  private confirmouSemToken = false;
  private conferiuSemToken = false;
  private timerDoToast: ReturnType<typeof setTimeout> | null = null;
  private timerDoReenvio: ReturnType<typeof setInterval> | null = null;

  protected readonly IC = IC;
  readonly alvo = signal<Tela>('entrar');
  readonly tela = signal<Tela>('entrar');
  readonly nome = signal('');
  readonly email = signal('');
  readonly senha = signal('');
  readonly erros = signal<Erros>({});
  readonly validos = signal<Partial<Record<CampoDoAcesso, boolean>>>({});
  readonly sugestao = signal<string | null>(null);
  readonly mostrarSenha = signal(false);
  readonly caps = signal(false);
  readonly carregando = signal(false);
  readonly erroGeral = signal('');
  readonly naoConfirmado = signal(false);
  readonly reenvioEmSegundos = signal(0);
  readonly toastTexto = signal('');
  readonly toastVisivel = signal(false);
  readonly rx = signal<string | null>(null);
  readonly ry = signal<string | null>(null);
  readonly saudacaoAgora = signal(saudacao(new Date()));
  readonly data = signal(dataPorExtenso(new Date()));
  readonly comAbas = computed(() => this.alvo() === 'entrar' || this.alvo() === 'cadastro');
  readonly nomeNaVitrine = computed(() =>
    this.alvo() === 'cadastro' && this.nome().trim() ? `, ${primeiroNome(this.nome())}` : '',
  );
  readonly forca = computed(() => medirSenha(this.senha()));

  constructor() {
    this.router.events
      .pipe(
        filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.daRota());
    queueMicrotask(() => this.daRota());
    const relogio = () => {
      const agora = new Date();
      this.saudacaoAgora.set(saudacao(agora));
      this.data.set(dataPorExtenso(agora));
    };
    const intervalo = setInterval(relogio, 60_000);
    this.destroyRef.onDestroy(() => {
      clearInterval(intervalo);
      if (this.timerDoToast) clearTimeout(this.timerDoToast);
      if (this.timerDoReenvio) clearInterval(this.timerDoReenvio);
    });
  }

  irPara(destino: 'entrar' | 'cadastro' | 'esqueci'): void {
    const url = destino === 'entrar' ? '/entrar' : destino === 'cadastro' ? '/criar-conta' : '/esqueci-a-senha';
    if (this.router.url.split(/[?#]/)[0] === url) {
      this.ir(destino);
      return;
    }
    void this.router.navigateByUrl(url);
  }

  aoDigitar(campo: CampoDoAcesso, evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    if (campo === 'nome') this.nome.set(valor);
    if (campo === 'email') {
      this.email.set(valor);
      this.sugestao.set(sugerirEmail(valor));
    }
    if (campo === 'senha') this.senha.set(valor);
    this.erroGeral.set('');
    this.erros.update((erros) => ({ ...erros, [campo]: undefined }));
    if (campo !== 'senha') {
      const acao = this.acaoAtual();
      this.validos.update((validos) => ({ ...validos, [campo]: !regraDoCampo(campo, valor, acao) }));
    }
  }

  aoSair(campo: CampoDoAcesso, evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    if (valor) this.validarCampo(campo, valor, this.acaoAtual());
  }

  usarSugestao(): void {
    const sugestao = this.sugestao();
    if (!sugestao) return;
    this.email.set(sugestao);
    this.sugestao.set(null);
    this.validos.update((validos) => ({ ...validos, email: true }));
    queueMicrotask(() => (this.documento.querySelector('#email') as HTMLInputElement | null)?.focus());
  }

  alternarSenha(evento: Event): void {
    const botao = evento.currentTarget as HTMLButtonElement;
    this.mostrarSenha.update((mostra) => !mostra);
    queueMicrotask(() => (botao.parentElement?.querySelector('input') as HTMLInputElement | null)?.focus());
  }

  atualizarCaps(evento: KeyboardEvent): void {
    this.caps.set(evento.getModifierState?.('CapsLock') ?? false);
  }

  enviar(evento: SubmitEvent, acao: AcaoDoAcesso): void {
    evento.preventDefault();
    if (this.carregando()) return;
    const formulario = evento.currentTarget as HTMLFormElement;
    const valores = new FormData(formulario);
    this.nome.set(String(valores.get('nome') ?? this.nome()));
    this.email.set(String(valores.get('email') ?? this.email()));
    this.senha.set(String(valores.get('senha') ?? this.senha()));
    const campos = acao === 'cadastro' ? (['nome', 'email', 'senha'] as const) : acao === 'entrar' ? (['email', 'senha'] as const) : acao === 'esqueci' ? (['email'] as const) : (['senha'] as const);
    const erros: Erros = {};
    for (const campo of campos) {
      const erro = regraDoCampo(campo, this.valorDoCampo(campo), acao);
      if (erro) erros[campo] = erro;
    }
    this.erros.set(erros);
    this.validos.set(Object.fromEntries(campos.filter((campo) => !erros[campo]).map((campo) => [campo, true])));
    if (Object.keys(erros).length) {
      const primeiro = campos.find((campo) => erros[campo]);
      queueMicrotask(() => (formulario.querySelector(`#${primeiro}`) as HTMLInputElement | null)?.focus());
      this.tremer();
      return;
    }
    this.carregando.set(true);
    this.erroGeral.set('');
    if (acao === 'entrar') this.entrar();
    if (acao === 'cadastro') this.cadastrar();
    if (acao === 'esqueci') this.esqueci();
    if (acao === 'nova-senha') this.redefinir();
  }

  reenviarLink(): void {
    const pedido = this.tela() === 'enviado-senha' ? this.conta.esqueciASenha(this.email()) : this.conta.reenviarConfirmacao(this.email());
    pedido.subscribe({
      next: () => {
        if (this.tela() === 'entrar' && this.naoConfirmado()) {
          this.ir('enviado-cadastro');
          return;
        }
        this.toast('Mandamos outro link.');
        this.iniciarReenvio();
      },
      error: (erro: unknown) => this.toast(this.mensagemDeErro(erro)),
    });
  }

  inclinar(evento: PointerEvent): void {
    if (this.reduz || this.documento.defaultView?.matchMedia?.('(max-width: 900px)').matches) return;
    const largura = this.documento.defaultView?.innerWidth ?? 1;
    const altura = this.documento.defaultView?.innerHeight ?? 1;
    const x = evento.clientX / largura - 0.5;
    const y = evento.clientY / altura - 0.5;
    this.rx.set(`${8 - y * 12}deg`);
    this.ry.set(`${-12 + x * 22}deg`);
  }

  private daRota(): void {
    const tela = this.rota.snapshot.firstChild?.data['tela'];
    if (tela === 'cadastro') {
      this.ir('cadastro');
    } else if (tela === 'esqueci') {
      this.ir('esqueci');
    }
    else if (tela === 'confirmar-email') this.confirmar();
    else if (tela === 'redefinir-senha') this.conferir();
    else {
      this.ir('entrar');
    }
  }

  private ir(tela: Tela, opcoes: { naoConfirmado?: boolean; erro?: string } = {}): void {
    this.alvo.set(tela);
    this.tela.set(tela);
    this.senha.set('');
    this.erros.set({});
    this.validos.set({});
    this.sugestao.set(null);
    this.mostrarSenha.set(false);
    this.caps.set(false);
    this.carregando.set(false);
    this.erroGeral.set(opcoes.erro ?? '');
    this.naoConfirmado.set(!!opcoes.naoConfirmado);
    this.pararReenvio();
  }

  private entrar(): void {
    this.auth.entrar(this.email(), this.senha()).subscribe({
      next: () => {
        const retorno = this.rota.snapshot.queryParamMap.get('retorno');
        void this.router.navigateByUrl(retorno?.startsWith('/') && !retorno.startsWith('//') ? retorno : '/');
      },
      error: (erro: unknown) => {
        const resposta = erro as HttpErrorResponse;
        if (resposta.status === 403 && resposta.error?.codigo === 'EMAIL_NAO_CONFIRMADO') {
          this.ir('entrar', { naoConfirmado: true });
          return;
        }
        this.erroGeral.set(
          resposta.status === 401 ? 'E-mail ou senha inválidos.' : this.mensagemDeErro(resposta, 'Não foi possível entrar. Tente novamente.'),
        );
        this.carregando.set(false);
        this.tremer();
        if (resposta.status === 401) queueMicrotask(() => (this.documento.querySelector('#senha') as HTMLInputElement | null)?.select());
      },
      complete: () => this.carregando.set(false),
    });
  }

  private cadastrar(): void {
    this.conta.cadastrar({ nome: this.nome(), email: this.email(), senha: this.senha() }).subscribe({
      next: () => this.ir('enviado-cadastro'),
      error: (erro: unknown) => this.tratarErroDeFormulario(erro, 'Não foi possível criar a conta.'),
    });
  }

  private esqueci(): void {
    this.conta.esqueciASenha(this.email()).subscribe({
      next: () => this.ir('enviado-senha'),
      error: (erro: unknown) => this.tratarErroDeFormulario(erro, 'Não foi possível enviar o link.'),
    });
  }

  private confirmar(): void {
    const token = tokenDoFragmento(this.rota.snapshot.fragment);
    if (!token) {
      if (this.limpandoFragmento === 'confirmar-email') {
        this.limpandoFragmento = null;
        return;
      }
      if (this.confirmouSemToken) return;
      this.confirmouSemToken = true;
      this.ir('expirado');
      return;
    }
    this.confirmouSemToken = false;
    if (this.ultimoTokenDeConfirmacao === token) return;
    this.ultimoTokenDeConfirmacao = token;
    this.limpandoFragmento = 'confirmar-email';
    void this.router.navigateByUrl('/confirmar-email', { replaceUrl: true });
    this.ir('confirmando');
    this.conta.confirmarEmail(token).subscribe({
      next: ({ email }) => {
        this.email.set(email);
        this.ir('confirmado');
      },
      error: (erro: unknown) => this.ir(this.ehLinkInvalido(erro) ? 'expirado' : 'falha'),
    });
  }

  private conferir(): void {
    const token = tokenDoFragmento(this.rota.snapshot.fragment);
    if (!token) {
      if (this.limpandoFragmento === 'redefinir-senha') {
        this.limpandoFragmento = null;
        return;
      }
      if (this.conferiuSemToken) return;
      this.conferiuSemToken = true;
      this.ir('expirado');
      return;
    }
    this.conferiuSemToken = false;
    if (this.ultimoTokenDeRedefinicao === token) {
      if (this.token === null) this.ir('expirado');
      return;
    }
    this.ultimoTokenDeRedefinicao = token;
    this.limpandoFragmento = 'redefinir-senha';
    void this.router.navigateByUrl('/redefinir-senha', { replaceUrl: true });
    this.token = token;
    this.ir('conferindo');
    this.conta.conferirRedefinicao(token).subscribe({
      next: ({ email }) => {
        this.email.set(email);
        this.ir('nova-senha');
      },
      error: (erro: unknown) => this.ir(this.ehLinkInvalido(erro) ? 'expirado' : 'falha'),
    });
  }

  private redefinir(): void {
    if (!this.token) {
      this.ir('expirado');
      return;
    }
    this.conta.redefinirSenha(this.token, this.senha()).subscribe({
      next: () => {
        this.token = null;
        this.auth.limparSessao();
        this.ir('senha-alterada');
      },
      error: (erro: unknown) => {
        if (this.ehLinkInvalido(erro)) this.ir('expirado');
        else this.tratarErroDeFormulario(erro, 'Não foi possível salvar a senha nova.');
      },
    });
  }

  private tratarErroDeFormulario(erro: unknown, padrao: string): void {
    const campos: Erros = {};
    for (const campo of ['nome', 'email', 'senha'] as const) {
      const mensagem = mensagemDoCampo(erro, campo === 'senha' && this.tela() === 'nova-senha' ? 'novaSenha' : campo);
      if (mensagem) campos[campo] = mensagem;
    }
    if (Object.keys(campos).length) {
      this.erros.set(campos);
      this.tremer();
    } else {
      this.erroGeral.set(this.mensagemDeErro(erro, padrao));
      this.tremer();
    }
    this.carregando.set(false);
  }

  private mensagemDeErro(erro: unknown, padrao = 'Sem conexão com o servidor. Confira a internet e tente de novo.'): string {
    const resposta = erro as HttpErrorResponse;
    if (resposta instanceof HttpErrorResponse && [0, 502, 503, 504].includes(resposta.status)) return padrao;
    return resposta instanceof HttpErrorResponse && typeof resposta.error?.detail === 'string' ? resposta.error.detail : padrao;
  }

  private ehLinkInvalido(erro: unknown): boolean {
    return erro instanceof HttpErrorResponse && (erro.status === 400 || erro.status === 422);
  }

  private valorDoCampo(campo: CampoDoAcesso): string {
    return campo === 'nome' ? this.nome() : campo === 'email' ? this.email() : this.senha();
  }

  private acaoAtual(): AcaoDoAcesso {
    return this.tela() === 'cadastro' ? 'cadastro' : this.tela() === 'esqueci' ? 'esqueci' : this.tela() === 'nova-senha' ? 'nova-senha' : 'entrar';
  }

  private validarCampo(campo: CampoDoAcesso, valor: string, acao: AcaoDoAcesso): void {
    const erro = regraDoCampo(campo, valor, acao);
    this.erros.update((erros) => ({ ...erros, [campo]: erro || undefined }));
    this.validos.update((validos) => ({ ...validos, [campo]: !erro && campo !== 'senha' }));
  }

  private tremer(): void {
    const cartao = this.documento.querySelector('.cartao');
    cartao?.classList.remove('treme');
    void (cartao as HTMLElement | null)?.offsetWidth;
    cartao?.classList.add('treme');
  }

  private toast(texto: string): void {
    this.toastTexto.set(texto);
    this.toastVisivel.set(true);
    if (this.timerDoToast) clearTimeout(this.timerDoToast);
    this.timerDoToast = setTimeout(() => this.toastVisivel.set(false), 2600);
  }

  private iniciarReenvio(): void {
    this.pararReenvio();
    this.reenvioEmSegundos.set(60);
    this.timerDoReenvio = setInterval(() => {
      this.reenvioEmSegundos.update((segundos) => {
        if (segundos <= 1) {
          this.pararReenvio();
          return 0;
        }
        return segundos - 1;
      });
    }, 1000);
  }

  private pararReenvio(): void {
    if (this.timerDoReenvio) clearInterval(this.timerDoReenvio);
    this.timerDoReenvio = null;
    this.reenvioEmSegundos.set(0);
  }
}
