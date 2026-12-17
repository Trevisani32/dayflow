import type { ComponentType } from '@angular/cdk/portal';
import { Injectable, Injector, inject } from '@angular/core';
import { AberturaDePainel } from '../../shared/painel/abertura-de-painel';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import type { CronometroLongo, RegistroDeTempo } from '../../core/tempo/tempo';

@Injectable({ providedIn: 'root' })
export class PaineisDeTempo {
  private readonly abertura = inject(AberturaDePainel);
  private readonly injetor = inject(Injector);
  private readonly selecao = inject(SelecaoDeEspaco);

  abrirRegistro(dados: { readonly espacoId?: number; readonly atividadeId?: number; readonly atividadeTitulo?: string } = {}): void {
    this.abrir({ modo: 'novo', ...dados });
  }

  abrirEdicao(registro: RegistroDeTempo): void { this.abrir({ modo: 'editar', registro }); }
  abrirCorrecao(correcao: CronometroLongo): void { this.abrir({ modo: 'corrigir', correcao }); }

  async iniciarCronometro(): Promise<void> {
    try {
      const modulo = await import('../../core/tempo/cronometro.service');
      await this.injetor.get(modulo.CronometroService).iniciar(this.selecao.espacoPadraoParaNovo(), null);
    } catch { /* o serviço já comunica o erro ao usuário */ }
  }

  private abrir(dados: Record<string, unknown>): void {
    void this.abertura.abrir(
      () => import('./paineis/registrar-tempo/registrar-tempo').then((modulo) => modulo.RegistrarTempoPainel as ComponentType<unknown>),
      dados,
    );
  }
}
