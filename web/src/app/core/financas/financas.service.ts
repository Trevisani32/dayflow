import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { EspacosService } from '../espacos/espacos.service';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import type {
  Categoria,
  ContaFixa,
  DadosDaConta,
  DadosDoLancamento,
  FinancaEncontrada,
  Lancamento,
  Limite,
  MovimentoDoMes,
  NovaConta,
  TipoFinanceiro,
} from './financas';
import { somarMes } from './meses';

export type EstadoDasFinancas = 'vazio' | 'carregando' | 'pronto' | 'erro';

interface Janela {
  readonly de: string;
  readonly ate: string;
}

function numero(valor: unknown): number {
  return Number(valor);
}

function categoriaComNumeros(categoria: Categoria): Categoria {
  return {
    ...categoria,
    uso: {
      ...categoria.uso,
      limite: categoria.uso.limite === null ? null : numero(categoria.uso.limite),
    },
  };
}

function lancamentoComNumeros(lancamento: Lancamento): Lancamento {
  return { ...lancamento, valor: numero(lancamento.valor) };
}
function contaComNumeros(conta: ContaFixa): ContaFixa {
  return {
    ...conta,
    valor: numero(conta.valor),
    pagamentos: conta.pagamentos.map((pagamento) => ({
      ...pagamento,
      valor: numero(pagamento.valor),
    })),
  };
}
function limiteComNumero(limite: Limite): Limite {
  return { ...limite, limite: numero(limite.limite) };
}
function movimentoComNumeros(movimento: MovimentoDoMes): MovimentoDoMes {
  return {
    ...movimento,
    receitas: numero(movimento.receitas),
    despesas: numero(movimento.despesas),
  };
}

@Injectable({ providedIn: 'root' })
export class FinancasService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  readonly espacos = inject(EspacosService);
  readonly selecao = inject(SelecaoDeEspaco);
  private readonly categoriasInternas = signal<readonly Categoria[]>([]);
  private readonly estadoDasCategoriasInterno = signal<EstadoDasFinancas>('vazio');
  private readonly mesInterno = signal<string | null>(null);
  private readonly lancamentosInternos = signal<readonly Lancamento[]>([]);
  private readonly contasInternas = signal<readonly ContaFixa[]>([]);
  private readonly limitesInternos = signal<readonly Limite[]>([]);
  private readonly movimento12Interno = signal<readonly MovimentoDoMes[]>([]);
  private readonly estadoDoMesInterno = signal<EstadoDasFinancas>('vazio');
  private readonly contasDaJanelaInternas = signal<readonly ContaFixa[]>([]);
  private readonly janelaDasContasInterna = signal<string | null>(null);
  private readonly estadoDaJanelaInterno = signal<EstadoDasFinancas>('vazio');
  private readonly movimentoDoMesAtualInterno = signal<MovimentoDoMes | null>(null);
  private readonly estadoDoResumoInterno = signal<EstadoDasFinancas>('vazio');
  private categoriasCarregadas = false;
  private ultimoMes: string | null = null;
  private ultimaJanela: Janela | null = null;
  private ultimoResumo: string | null = null;
  private numeroDoPedido = 0;
  private numeroDoPedidoDaJanela = 0;
  private haviaPessoa = false;

  readonly categorias: Signal<readonly Categoria[]> = this.categoriasInternas.asReadonly();
  readonly estadoDasCategorias: Signal<EstadoDasFinancas> =
    this.estadoDasCategoriasInterno.asReadonly();
  readonly mes: Signal<string | null> = this.mesInterno.asReadonly();
  readonly lancamentos: Signal<readonly Lancamento[]> = this.lancamentosInternos.asReadonly();
  readonly contas: Signal<readonly ContaFixa[]> = this.contasInternas.asReadonly();
  readonly limites: Signal<readonly Limite[]> = this.limitesInternos.asReadonly();
  readonly movimento12: Signal<readonly MovimentoDoMes[]> = this.movimento12Interno.asReadonly();
  readonly estadoDoMes: Signal<EstadoDasFinancas> = this.estadoDoMesInterno.asReadonly();
  readonly contasDaJanela: Signal<readonly ContaFixa[]> = this.contasDaJanelaInternas.asReadonly();
  readonly janelaDasContas: Signal<string | null> = this.janelaDasContasInterna.asReadonly();
  readonly estadoDaJanela: Signal<EstadoDasFinancas> = this.estadoDaJanelaInterno.asReadonly();
  readonly movimentoDoMesAtual: Signal<MovimentoDoMes | null> =
    this.movimentoDoMesAtualInterno.asReadonly();
  readonly estadoDoResumo: Signal<EstadoDasFinancas> = this.estadoDoResumoInterno.asReadonly();
  readonly pessoalNaSelecao = computed(() => {
    const pessoal = this.espacos.pessoal();
    const ids = this.selecao.idsSelecionados();
    return !!pessoal && !!ids && ids.includes(pessoal.id);
  });

  constructor() {
    effect(() => {
      const temPessoa = this.auth.usuario() !== null;
      if (this.haviaPessoa && !temPessoa) this.limpar();
      this.haviaPessoa = temPessoa;
    });
  }

  garantirPessoal(): boolean {
    const pessoal = this.espacos.pessoal();
    if (!pessoal || !this.selecao.idsSelecionados()) return false;
    if (!this.pessoalNaSelecao()) this.selecao.selecionar({ tipo: 'tudo' });
    return true;
  }

  /** Para os painéis abertos fora das telas que já carregam as categorias. */
  async garantirCategorias(): Promise<void> {
    const estado = this.estadoDasCategorias();
    if (estado === 'pronto' || estado === 'carregando') return;
    await this.carregarCategorias();
  }

  async carregarCategorias(): Promise<void> {
    const params = this.params();
    if (!params) {
      this.categoriasInternas.set([]);
      this.estadoDasCategoriasInterno.set('pronto');
      return;
    }
    this.estadoDasCategoriasInterno.set('carregando');
    try {
      const categorias = await firstValueFrom(
        this.http.get<readonly Categoria[]>('/api/financas/categorias', { params }),
      );
      this.categoriasInternas.set(categorias.map(categoriaComNumeros));
      this.categoriasCarregadas = true;
      this.estadoDasCategoriasInterno.set('pronto');
    } catch {
      this.estadoDasCategoriasInterno.set('erro');
    }
  }

  async carregarMes(mes: string): Promise<void> {
    this.ultimoMes = mes;
    const params = this.params();
    const pedido = ++this.numeroDoPedido;
    if (!params) {
      this.aplicarMesVazio(mes);
      return;
    }
    this.estadoDoMesInterno.set('carregando');
    try {
      const resposta = await firstValueFrom(
        forkJoin({
          lancamentos: this.http.get<readonly Lancamento[]>('/api/financas/lancamentos', {
            params: params.set('mes', mes),
          }),
          contas: this.http.get<readonly ContaFixa[]>('/api/financas/contas-fixas', {
            params: params.set('de', mes).set('ate', mes),
          }),
          limites: this.http.get<readonly Limite[]>('/api/financas/orcamento', { params }),
          movimento: this.http.get<readonly MovimentoDoMes[]>('/api/financas/movimento', {
            params: params.set('de', somarMes(mes, -11)).set('ate', mes),
          }),
        }),
      );
      if (pedido !== this.numeroDoPedido) return;
      this.mesInterno.set(mes);
      this.lancamentosInternos.set(resposta.lancamentos.map(lancamentoComNumeros));
      this.contasInternas.set(resposta.contas.map(contaComNumeros));
      this.limitesInternos.set(resposta.limites.map(limiteComNumero));
      this.movimento12Interno.set(resposta.movimento.map(movimentoComNumeros));
      this.estadoDoMesInterno.set('pronto');
    } catch {
      if (pedido === this.numeroDoPedido) this.estadoDoMesInterno.set('erro');
    }
  }

  async carregarContas(de: string, ate: string, forcar = false): Promise<void> {
    const chave = `${de}|${ate}`;
    this.ultimaJanela = { de, ate };
    if (!forcar && this.janelaDasContas() === chave && this.estadoDaJanela() === 'pronto') return;
    const pedido = ++this.numeroDoPedidoDaJanela;
    const params = this.params();
    if (!params) {
      if (pedido !== this.numeroDoPedidoDaJanela) return;
      this.contasDaJanelaInternas.set([]);
      this.janelaDasContasInterna.set(chave);
      this.estadoDaJanelaInterno.set('pronto');
      return;
    }
    this.estadoDaJanelaInterno.set('carregando');
    try {
      const contas = await firstValueFrom(
        this.http.get<readonly ContaFixa[]>('/api/financas/contas-fixas', {
          params: params.set('de', de).set('ate', ate),
        }),
      );
      if (pedido !== this.numeroDoPedidoDaJanela) return;
      this.contasDaJanelaInternas.set(contas.map(contaComNumeros));
      this.janelaDasContasInterna.set(chave);
      this.estadoDaJanelaInterno.set('pronto');
    } catch {
      if (pedido === this.numeroDoPedidoDaJanela) this.estadoDaJanelaInterno.set('erro');
    }
  }

  async carregarResumo(mes: string): Promise<void> {
    this.ultimoResumo = mes;
    const params = this.params();
    if (!params) {
      this.movimentoDoMesAtualInterno.set(null);
      this.estadoDoResumoInterno.set('pronto');
      return;
    }
    this.estadoDoResumoInterno.set('carregando');
    try {
      const movimento = await firstValueFrom(
        this.http.get<readonly MovimentoDoMes[]>('/api/financas/movimento', {
          params: params.set('de', mes).set('ate', mes),
        }),
      );
      this.movimentoDoMesAtualInterno.set(
        movimento[0] ? movimentoComNumeros(movimento[0]) : { mes, receitas: 0, despesas: 0 },
      );
      this.estadoDoResumoInterno.set('pronto');
    } catch {
      this.estadoDoResumoInterno.set('erro');
    }
  }

  async recarregar(): Promise<void> {
    await Promise.all([
      this.categoriasCarregadas ? this.carregarCategorias() : Promise.resolve(),
      this.ultimoMes ? this.carregarMes(this.ultimoMes) : Promise.resolve(),
      this.ultimaJanela
        ? this.carregarContas(this.ultimaJanela.de, this.ultimaJanela.ate, true)
        : Promise.resolve(),
      this.ultimoResumo ? this.carregarResumo(this.ultimoResumo) : Promise.resolve(),
    ]);
  }

  obterLancamento(id: number): Promise<Lancamento> {
    return firstValueFrom(this.http.get<Lancamento>(`/api/financas/lancamentos/${id}`)).then(
      lancamentoComNumeros,
    );
  }
  criarLancamento(dados: DadosDoLancamento): Promise<Lancamento> {
    return this.escrever(
      this.http.post<Lancamento>('/api/financas/lancamentos', dados),
      lancamentoComNumeros,
    );
  }
  editarLancamento(id: number, dados: DadosDoLancamento): Promise<Lancamento> {
    return this.escrever(
      this.http.put<Lancamento>(`/api/financas/lancamentos/${id}`, dados),
      lancamentoComNumeros,
    );
  }
  excluirLancamento(id: number): Promise<void> {
    return this.apagar(`/api/financas/lancamentos/${id}`);
  }
  criarConta(dados: NovaConta): Promise<ContaFixa> {
    return this.escrever(
      this.http.post<ContaFixa>('/api/financas/contas-fixas', dados),
      contaComNumeros,
    );
  }
  editarConta(id: number, dados: DadosDaConta): Promise<ContaFixa> {
    return this.escrever(
      this.http.put<ContaFixa>(`/api/financas/contas-fixas/${id}`, dados),
      contaComNumeros,
    );
  }
  excluirConta(id: number): Promise<void> {
    return this.apagar(`/api/financas/contas-fixas/${id}`);
  }
  pagar(contaId: number, mes: string, valor: number): Promise<Lancamento> {
    return this.escrever(
      this.http.post<Lancamento>(`/api/financas/contas-fixas/${contaId}/pagamentos`, {
        mes,
        valor,
      }),
      lancamentoComNumeros,
    );
  }
  salvarOrcamento(
    limites: readonly { readonly categoriaId: number; readonly limite: number }[],
  ): Promise<readonly Limite[]> {
    const pessoal = this.espacos.pessoal();
    if (!pessoal) return Promise.reject(new Error('Espaço pessoal indisponível.'));
    return this.escrever(
      this.http.put<readonly Limite[]>('/api/financas/orcamento', {
        espacoId: pessoal.id,
        limites,
      }),
      (resposta) => resposta.map(limiteComNumero),
    );
  }
  criarCategoria(tipo: TipoFinanceiro, nome: string, maeId: number | null): Promise<Categoria> {
    const pessoal = this.espacos.pessoal();
    if (!pessoal) return Promise.reject(new Error('Espaço pessoal indisponível.'));
    return this.escrever(
      this.http.post<Categoria>('/api/financas/categorias', {
        espacoId: pessoal.id,
        tipo,
        nome,
        maeId,
      }),
      categoriaComNumeros,
    );
  }
  renomearCategoria(id: number, nome: string): Promise<Categoria> {
    return this.escrever(
      this.http.put<Categoria>(`/api/financas/categorias/${id}`, { nome }),
      categoriaComNumeros,
    );
  }
  arquivarCategoria(id: number): Promise<Categoria> {
    return this.escrever(
      this.http.post<Categoria>(`/api/financas/categorias/${id}/arquivar`, null),
      categoriaComNumeros,
    );
  }
  reativarCategoria(id: number): Promise<Categoria> {
    return this.escrever(
      this.http.post<Categoria>(`/api/financas/categorias/${id}/reativar`, null),
      categoriaComNumeros,
    );
  }
  excluirCategoria(id: number): Promise<void> {
    return this.apagar(`/api/financas/categorias/${id}`);
  }
  buscar(termo: string): Promise<readonly FinancaEncontrada[]> {
    return firstValueFrom(
      this.http.get<readonly FinancaEncontrada[]>('/api/financas/busca', { params: { termo } }),
    );
  }

  limpar(): void {
    this.numeroDoPedido++;
    this.numeroDoPedidoDaJanela++;
    this.categoriasCarregadas = false;
    this.ultimoMes = null;
    this.ultimaJanela = null;
    this.ultimoResumo = null;
    this.categoriasInternas.set([]);
    this.estadoDasCategoriasInterno.set('vazio');
    this.mesInterno.set(null);
    this.lancamentosInternos.set([]);
    this.contasInternas.set([]);
    this.limitesInternos.set([]);
    this.movimento12Interno.set([]);
    this.estadoDoMesInterno.set('vazio');
    this.contasDaJanelaInternas.set([]);
    this.janelaDasContasInterna.set(null);
    this.estadoDaJanelaInterno.set('vazio');
    this.movimentoDoMesAtualInterno.set(null);
    this.estadoDoResumoInterno.set('vazio');
  }

  private params() {
    const pessoal = this.espacos.pessoal();
    return pessoal ? this.selecao.paramsDoFiltro([pessoal.id]) : null;
  }

  private aplicarMesVazio(mes: string): void {
    this.mesInterno.set(mes);
    this.lancamentosInternos.set([]);
    this.contasInternas.set([]);
    this.limitesInternos.set([]);
    this.movimento12Interno.set([]);
    this.estadoDoMesInterno.set('pronto');
  }

  private async escrever<T>(
    requisicao: import('rxjs').Observable<T>,
    converter: (valor: T) => T,
  ): Promise<T> {
    const resposta = converter(await firstValueFrom(requisicao));
    void this.recarregar();
    return resposta;
  }

  private async apagar(url: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(url));
    void this.recarregar();
  }
}
