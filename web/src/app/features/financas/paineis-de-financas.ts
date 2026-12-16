import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { AberturaDePainel } from '../../shared/painel/abertura-de-painel';

@Injectable({ providedIn: 'root' })
export class PaineisDeFinancas {
  private readonly abertura = inject(AberturaDePainel);

  abrirNovoLancamento(mes?: string): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/lancamento/lancamento').then(
          (modulo) => modulo.LancamentoPainel as ComponentType<unknown>,
        ),
      { mes },
    );
  }
  abrirLancamento(id: number): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/lancamento/lancamento').then(
          (modulo) => modulo.LancamentoPainel as ComponentType<unknown>,
        ),
      { id },
    );
  }
  abrirNovaConta(): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/conta/conta').then(
          (modulo) => modulo.ContaPainel as ComponentType<unknown>,
        ),
      {},
    );
  }
  abrirConta(id: number): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/conta/conta').then(
          (modulo) => modulo.ContaPainel as ComponentType<unknown>,
        ),
      { id },
    );
  }
  abrirPagamento(contaId: number, mes: string): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/pagar/pagar').then(
          (modulo) => modulo.PagarPainel as ComponentType<unknown>,
        ),
      { contaId, mes },
    );
  }
  abrirOrcamento(): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/orcamento/orcamento').then(
          (modulo) => modulo.OrcamentoPainel as ComponentType<unknown>,
        ),
      {},
    );
  }
  abrirNovaCategoria(tipo: 'DESPESA' | 'RECEITA'): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/categoria/categoria').then(
          (modulo) => modulo.CategoriaPainel as ComponentType<unknown>,
        ),
      { tipo },
    );
  }
  abrirCategoria(id: number): void {
    void this.abertura.abrir(
      () =>
        import('./paineis/categoria/categoria').then(
          (modulo) => modulo.CategoriaPainel as ComponentType<unknown>,
        ),
      { id },
    );
  }
}
