import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SelecaoDeEspaco } from '../espacos/selecao-de-espaco';
import type { DadosDoRegistro, RegistroDeTempo, TempoDaAtividade } from './tempo';

@Injectable({ providedIn: 'root' })
export class TempoService {
  private readonly http = inject(HttpClient);
  private readonly selecao = inject(SelecaoDeEspaco);
  readonly versao = signal(0);

  avisarMudanca(): void { this.versao.update((versao) => versao + 1); }

  doPeriodo(ids: readonly number[], de: string, ate: string): Promise<readonly RegistroDeTempo[]> {
    return firstValueFrom(this.http.get<readonly RegistroDeTempo[]>('/api/tempo/registros', { params: this.selecao.paramsDoFiltro(ids).set('de', de).set('ate', ate) }));
  }

  daAtividade(id: number): Promise<TempoDaAtividade> {
    return firstValueFrom(this.http.get<TempoDaAtividade>(`/api/tempo/registros/da-atividade/${id}`));
  }

  async registrar(dados: DadosDoRegistro): Promise<RegistroDeTempo> {
    const resposta = await firstValueFrom(this.http.post<RegistroDeTempo>('/api/tempo/registros', dados));
    this.avisarMudanca();
    return resposta;
  }

  async editar(id: number, dados: DadosDoRegistro): Promise<RegistroDeTempo> {
    const resposta = await firstValueFrom(this.http.put<RegistroDeTempo>(`/api/tempo/registros/${id}`, dados));
    this.avisarMudanca();
    return resposta;
  }

  async excluir(id: number): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`/api/tempo/registros/${id}`));
    this.avisarMudanca();
  }
}
