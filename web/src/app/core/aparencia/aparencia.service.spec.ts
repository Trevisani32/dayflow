import { BreakpointObserver } from '@angular/cdk/layout';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { AuthService } from '../auth/auth.service';
import { EspacosService } from '../espacos/espacos.service';
import { APARENCIA_PADRAO, Aparencia } from './aparencia';
import { AparenciaService } from './aparencia.service';

describe('AparenciaService', () => {
  const usuario = { id: 1, nome: 'Dono', email: 'dono@dayflow.local' };
  let http: HttpTestingController;
  let auth: AuthService;
  let aviso: { mostrar: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    aviso = { mostrar: vi.fn() };
    const espacos = signal([]);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AvisoRapido, useValue: aviso },
        {
          provide: BreakpointObserver,
          useValue: { observe: () => of({ matches: false }), isMatched: () => true },
        },
        {
          provide: EspacosService,
          useValue: { pessoal: computed(() => null), trabalhosAtivos: computed(() => espacos()) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth.aplicarSessao({ tokenAcesso: 'token', usuario });
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function criar(): AparenciaService {
    return TestBed.inject(AparenciaService);
  }

  function cache() {
    return JSON.parse(localStorage.getItem('dayflow:aparencia') ?? 'null') as {
      pendente: boolean;
      usuarioId: number;
      aparencia: Aparencia;
    };
  }

  function imagem(chave = 'chave-1') {
    return { chave, largura: 1200, altura: 800 };
  }

  function respostaComImagem(parcial: Partial<Aparencia> = {}): Aparencia {
    return { ...APARENCIA_PADRAO, fundo: 'imagem', imagem: imagem(), ...parcial };
  }

  function prepararReducaoDaImagem(): void {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:entrada'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    vi.stubGlobal(
      'Image',
      class {
        naturalWidth = 1200;
        naturalHeight = 800;
        src = '';
        decode = () => Promise.resolve();
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((receber) =>
      receber(new Blob(['imagem'], { type: 'image/jpeg' })),
    );
  }

  async function iniciarEnvioDaImagem(
    aparencia: AparenciaService,
  ): Promise<{ envio: Promise<void> }> {
    prepararReducaoDaImagem();
    const envio = aparencia.enviarImagem(
      new File(['imagem'], 'fundo.jpg', { type: 'image/jpeg' }),
    );
    for (let tentativa = 0; tentativa < 6; tentativa += 1) await Promise.resolve();
    return { envio };
  }

  async function esperarProximaGravacao(): Promise<void> {
    for (let tentativa = 0; tentativa < 4; tentativa += 1) await Promise.resolve();
  }

  it('agrupa três mudanças seguidas em um único PUT', () => {
    vi.useFakeTimers();
    const aparencia = criar();
    aparencia.alterar({ tema: 'claro' });
    aparencia.alterar({ tema: 'escuro' });
    aparencia.alterar({ fonte: 'outfit' });

    vi.advanceTimersByTime(400);
    const pedido = http.expectOne({ method: 'PUT', url: '/api/aparencia' });
    expect(pedido.request.body).toMatchObject({ tema: 'escuro', fonte: 'outfit' });
    pedido.flush({ ...APARENCIA_PADRAO, tema: 'escuro', fonte: 'outfit' });
  });

  it('marca o cache como pendente antes de salvar', () => {
    vi.useFakeTimers();
    criar().alterar({ tema: 'claro' });

    expect(cache().pendente).toBe(true);
    vi.runOnlyPendingTimers();
    http.expectOne('/api/aparencia').flush({ ...APARENCIA_PADRAO, tema: 'claro' });
  });

  it('limpa a pendência do cache depois do PUT', () => {
    vi.useFakeTimers();
    criar().alterar({ cantos: 'redondos' });
    vi.advanceTimersByTime(400);
    http.expectOne('/api/aparencia').flush({ ...APARENCIA_PADRAO, cantos: 'redondos' });

    expect(cache().pendente).toBe(false);
  });

  it('avisa e mantém o cache pendente quando o PUT falha', () => {
    vi.useFakeTimers();
    criar().alterar({ fundo: 'liso' });
    vi.advanceTimersByTime(400);
    http.expectOne('/api/aparencia').flush(null, { status: 500, statusText: 'Erro' });

    expect(cache().pendente).toBe(true);
    expect(aviso.mostrar).toHaveBeenCalledWith(
      'Não foi possível salvar a aparência. Tente de novo.',
    );
  });

  it('reenvia a pendência da mesma pessoa sem fazer GET', async () => {
    localStorage.setItem(
      'dayflow:aparencia',
      JSON.stringify({
        usuarioId: usuario.id,
        aparencia: { ...APARENCIA_PADRAO, tema: 'escuro' },
        pendente: true,
      }),
    );
    const aparencia = criar();
    const carga = aparencia.carregar();
    const pedido = http.expectOne({ method: 'PUT', url: '/api/aparencia' });
    expect(pedido.request.body.tema).toBe('escuro');
    http.expectNone('/api/aparencia');
    pedido.flush({ ...APARENCIA_PADRAO, tema: 'escuro' });
    await carga;
  });

  it('ignora cache pendente de outra pessoa e faz GET', async () => {
    localStorage.setItem(
      'dayflow:aparencia',
      JSON.stringify({
        usuarioId: 2,
        aparencia: { ...APARENCIA_PADRAO, tema: 'escuro' },
        pendente: true,
      }),
    );
    const carga = criar().carregar();
    http.expectNone({ method: 'PUT', url: '/api/aparencia' });
    http
      .expectOne({ method: 'GET', url: '/api/aparencia' })
      .flush({ ...APARENCIA_PADRAO, tema: 'claro' });
    await carga;
  });

  it('faz GET quando a repetição do cache recebe 422', async () => {
    localStorage.setItem(
      'dayflow:aparencia',
      JSON.stringify({ usuarioId: usuario.id, aparencia: APARENCIA_PADRAO, pendente: true }),
    );
    const carga = criar().carregar();
    http
      .expectOne({ method: 'PUT', url: '/api/aparencia' })
      .flush(null, { status: 422, statusText: 'Inválido' });
    await Promise.resolve();
    http
      .expectOne({ method: 'GET', url: '/api/aparencia' })
      .flush({ ...APARENCIA_PADRAO, tema: 'claro' });
    await carga;
  });

  it('busca a imagem por chave e a transforma em URL blob', () => {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:imagem'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const aparencia = criar();
    (
      aparencia as unknown as { aplicarResposta: (valor: Aparencia, pendente: boolean) => void }
    ).aplicarResposta(
      { ...APARENCIA_PADRAO, imagem: { chave: 'chave-1', largura: 1200, altura: 800 } },
      false,
    );
    http
      .expectOne('/api/aparencia/fundo/chave-1')
      .flush(new Blob(['imagem'], { type: 'image/jpeg' }));

    expect(URL.createObjectURL).toHaveBeenCalledOnce();
    expect(aparencia.imagemUrl()).toBe('blob:imagem');
  });

  it('revoga a URL anterior antes de aplicar outra imagem', () => {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn().mockReturnValueOnce('blob:antiga').mockReturnValueOnce('blob:nova'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const aparencia = criar() as unknown as {
      aplicarResposta: (valor: Aparencia, pendente: boolean) => void;
    };
    aparencia.aplicarResposta(
      { ...APARENCIA_PADRAO, imagem: { chave: 'antiga', largura: 1, altura: 1 } },
      false,
    );
    http.expectOne('/api/aparencia/fundo/antiga').flush(new Blob());
    aparencia.aplicarResposta(
      { ...APARENCIA_PADRAO, imagem: { chave: 'nova', largura: 1, altura: 1 } },
      false,
    );
    http.expectOne('/api/aparencia/fundo/nova').flush(new Blob());

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:antiga');
  });

  it('aplicar a resposta do envio da imagem não agenda PUT', () => {
    vi.useFakeTimers();
    const aparencia = criar() as unknown as {
      aplicarResposta: (valor: Aparencia, pendente: boolean) => void;
    };
    aparencia.aplicarResposta({ ...APARENCIA_PADRAO, imagem: null }, false);
    vi.advanceTimersByTime(500);

    http.expectNone({ method: 'PUT', url: '/api/aparencia' });
  });

  it('espera o envio da imagem antes de gravar uma mudança pendente', async () => {
    vi.useFakeTimers();
    const aparencia = criar();
    aparencia.alterar({ cantos: 'retos' });
    const { envio } = await iniciarEnvioDaImagem(aparencia);
    const post = http.expectOne({ method: 'POST', url: '/api/aparencia/fundo' });

    vi.advanceTimersByTime(400);
    const putsAntesDaImagem = http.match({ method: 'PUT', url: '/api/aparencia' });
    if (putsAntesDaImagem.length) {
      post.flush(respostaComImagem({ cantos: 'suaves' }));
      await Promise.resolve();
      http.match('/api/aparencia/fundo/chave-1').forEach((pedido) => pedido.flush(new Blob()));
      putsAntesDaImagem.forEach((pedido) => pedido.flush(respostaComImagem({ cantos: 'retos' })));
      await Promise.resolve();
      http.match('/api/aparencia/fundo/chave-1').forEach((pedido) => pedido.flush(new Blob()));
      await envio;
    }
    expect(putsAntesDaImagem).toHaveLength(0);

    post.flush(respostaComImagem({ cantos: 'suaves' }));
    await Promise.resolve();
    http.expectOne('/api/aparencia/fundo/chave-1').flush(new Blob());
    await esperarProximaGravacao();
    const put = http.expectOne({ method: 'PUT', url: '/api/aparencia' });
    expect(put.request.body).toMatchObject({ cantos: 'retos', fundo: 'imagem' });
    put.flush(respostaComImagem({ cantos: 'retos' }));
    http.expectOne('/api/aparencia/fundo/chave-1').flush(new Blob());
    await envio;

    expect(aparencia.aparencia()).toMatchObject({ cantos: 'retos', fundo: 'imagem' });
  });

  it('mantém a mudança pendente quando a resposta da imagem chega', async () => {
    vi.useFakeTimers();
    const aparencia = criar();
    aparencia.alterar({ cantos: 'retos' });
    const { envio } = await iniciarEnvioDaImagem(aparencia);
    const post = http.expectOne({ method: 'POST', url: '/api/aparencia/fundo' });

    vi.advanceTimersByTime(400);
    post.flush(respostaComImagem({ cantos: 'suaves' }));
    await Promise.resolve();
    const estadoDepoisDoPost = aparencia.aparencia();
    const pendenteDepoisDoPost = cache().pendente;
    http.match('/api/aparencia/fundo/chave-1').forEach((pedido) => pedido.flush(new Blob()));
    await esperarProximaGravacao();
    http
      .match({ method: 'PUT', url: '/api/aparencia' })
      .forEach((pedido) => pedido.flush(respostaComImagem({ cantos: 'retos' })));
    http.match('/api/aparencia/fundo/chave-1').forEach((pedido) => pedido.flush(new Blob()));
    await envio;

    expect(estadoDepoisDoPost).toMatchObject({ cantos: 'retos', fundo: 'imagem' });
    expect(pendenteDepoisDoPost).toBe(true);
  });

  it('espera o PUT em voo antes de enviar a imagem', async () => {
    vi.useFakeTimers();
    const aparencia = criar();
    aparencia.alterar({ fonte: 'outfit' });
    vi.advanceTimersByTime(400);
    const put = http.expectOne({ method: 'PUT', url: '/api/aparencia' });

    const { envio } = await iniciarEnvioDaImagem(aparencia);
    const postsAntesDoPut = http.match({ method: 'POST', url: '/api/aparencia/fundo' });
    if (postsAntesDoPut.length) {
      postsAntesDoPut.forEach((pedido) => pedido.flush(respostaComImagem()));
      await Promise.resolve();
      http.match('/api/aparencia/fundo/chave-1').forEach((pedido) => pedido.flush(new Blob()));
    }
    put.flush({ ...APARENCIA_PADRAO, fonte: 'outfit' });
    expect(postsAntesDoPut).toHaveLength(0);

    await esperarProximaGravacao();
    const post = http.expectOne({ method: 'POST', url: '/api/aparencia/fundo' });
    post.flush(respostaComImagem());
    await Promise.resolve();
    http.expectOne('/api/aparencia/fundo/chave-1').flush(new Blob());
    await envio;
  });

  it('não deixa uma resposta antiga do PUT sobrescrever uma mudança nova', async () => {
    vi.useFakeTimers();
    const aparencia = criar();
    aparencia.alterar({ fonte: 'outfit' });
    vi.advanceTimersByTime(400);
    const primeiroPut = http.expectOne({ method: 'PUT', url: '/api/aparencia' });
    aparencia.alterar({ cantos: 'retos' });

    primeiroPut.flush({ ...APARENCIA_PADRAO, fonte: 'outfit', cantos: 'suaves' });
    await esperarProximaGravacao();
    expect(aparencia.aparencia()).toMatchObject({ fonte: 'outfit', cantos: 'retos' });

    vi.advanceTimersByTime(400);
    const segundoPut = http.expectOne({ method: 'PUT', url: '/api/aparencia' });
    expect(segundoPut.request.body).toMatchObject({ fonte: 'outfit', cantos: 'retos' });
    segundoPut.flush({ ...APARENCIA_PADRAO, fonte: 'outfit', cantos: 'retos' });
  });

  it('leva a remoção da imagem para o PUT que estava pendente', async () => {
    vi.useFakeTimers();
    prepararReducaoDaImagem();
    const aparencia = criar() as unknown as {
      aplicarResposta: (valor: Aparencia, pendente: boolean) => void;
      alterar: AparenciaService['alterar'];
      removerImagem: AparenciaService['removerImagem'];
    };
    aparencia.aplicarResposta(respostaComImagem(), false);
    http.expectOne('/api/aparencia/fundo/chave-1').flush(new Blob());
    aparencia.alterar({ veu: 45 });
    const remocao = aparencia.removerImagem();
    const deleteRequest = http.expectOne({ method: 'DELETE', url: '/api/aparencia/fundo' });

    vi.advanceTimersByTime(400);
    const putsAntesDaRemocao = http.match({ method: 'PUT', url: '/api/aparencia' });
    if (putsAntesDaRemocao.length) {
      deleteRequest.flush({ ...APARENCIA_PADRAO, fundo: 'aurora', imagem: null });
      putsAntesDaRemocao.forEach((pedido) =>
        pedido.flush({ ...APARENCIA_PADRAO, fundo: 'aurora', veu: 45, imagem: null }),
      );
      await remocao;
    }
    expect(putsAntesDaRemocao).toHaveLength(0);
    deleteRequest.flush({ ...APARENCIA_PADRAO, fundo: 'aurora', imagem: null });

    await esperarProximaGravacao();
    const put = http.expectOne({ method: 'PUT', url: '/api/aparencia' });
    expect(put.request.body).toMatchObject({ fundo: 'aurora', veu: 45 });
    put.flush({ ...APARENCIA_PADRAO, fundo: 'aurora', veu: 45, imagem: null });
    await remocao;
  });

  it('continua a fila depois que o envio da imagem falha', async () => {
    vi.useFakeTimers();
    const aparencia = criar();
    const { envio } = await iniciarEnvioDaImagem(aparencia);
    http
      .expectOne({ method: 'POST', url: '/api/aparencia/fundo' })
      .flush(null, { status: 500, statusText: 'Erro' });
    await envio;
    await esperarProximaGravacao();

    aparencia.alterar({ fonte: 'outfit' });
    vi.advanceTimersByTime(400);
    const put = http.expectOne({ method: 'PUT', url: '/api/aparencia' });
    expect(put.request.body).toMatchObject({ fonte: 'outfit' });
    put.flush({ ...APARENCIA_PADRAO, fonte: 'outfit' });
    expect(aviso.mostrar).toHaveBeenCalledWith('Não foi possível enviar a imagem. Tente de novo.');
  });

  it('busca uma única vez a imagem aplicada sem mudança pendente', async () => {
    vi.useFakeTimers();
    const aparencia = criar();
    const { envio } = await iniciarEnvioDaImagem(aparencia);
    http.expectOne({ method: 'POST', url: '/api/aparencia/fundo' }).flush(respostaComImagem());
    await Promise.resolve();
    const buscas = http.match('/api/aparencia/fundo/chave-1');
    buscas.forEach((pedido) => pedido.flush(new Blob()));
    await envio;

    expect(buscas).toHaveLength(1);
    expect(aparencia.aparencia()).toMatchObject({ fundo: 'imagem', imagem: imagem() });
  });
});
