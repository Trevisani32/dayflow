import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { sobreCor } from '../../core/aparencia/contraste';
import { AtividadesService } from '../../core/atividades/atividades.service';
import { Atividade } from '../../core/atividades/atividade';
import { atrasada, paraHoje as filtrarParaHoje, textoDoAtraso } from '../../core/atividades/prazo';
import { SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../core/espacos/espacos.service';
import { Relogio } from '../../core/tempo/relogio';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Confete } from '../../shared/confete/confete';
import { dataPorExtenso } from '../../shared/datas/data-por-extenso';
import { saudacao } from '../../shared/datas/saudacao';
import { Icone } from '../../shared/icone/icone';
import { Alerta } from '../../shared/alerta/alerta';
import { PaineisDeAtividade } from '../atividades/paineis-de-atividade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Icone],
  templateUrl: './hoje.html',
})
export class Hoje {
  private readonly auth = inject(AuthService);
  private readonly relogio = inject(Relogio);
  readonly atividades = inject(AtividadesService);
  readonly paineis = inject(PaineisDeAtividade);
  private readonly confete = inject(Confete);
  private readonly aviso = inject(AvisoRapido);
  readonly selecao = inject(SelecaoDeEspaco);
  private readonly espacosService = inject(EspacosService);
  readonly agora = this.relogio.agora;
  readonly data = computed(() => dataPorExtenso(this.agora()));
  readonly cumprimento = computed(() => saudacao(this.agora()));
  readonly visiveis = computed(() => {
    const ids = this.selecao.idsSelecionados();
    return ids?.length
      ? this.atividades.atividades().filter((atividade) => ids.includes(atividade.espacoId))
      : [];
  });
  readonly paraHoje = computed(() => filtrarParaHoje(this.visiveis(), this.agora()));
  readonly feitas = computed(
    () => this.paraHoje().filter((atividade) => atividade.coluna === 'FEITO').length,
  );
  readonly total = computed(() => this.paraHoje().length);
  readonly pendentes = computed(() => this.total() - this.feitas());
  readonly percentual = computed(() =>
    this.total() ? Math.round((this.feitas() / this.total()) * 100) : 0,
  );
  readonly resumo = computed(() => {
    const pendentes = this.pendentes();
    if (!pendentes) return 'Nenhuma atividade pendente para hoje.';
    return `${pendentes} ${pendentes === 1 ? 'atividade pede' : 'atividades pedem'} atenção hoje.`;
  });

  constructor() {
    effect(() => {
      const ids = this.selecao.idsSelecionados();
      if (ids?.length) untracked(() => void this.atividades.carregar(ids));
    });
  }

  primeiroNome(): string {
    return this.auth.usuario()?.nome.split(/\s+/)[0] ?? '';
  }

  nomeDoEspaco(id: number): string {
    return this.espacosService.espacos().find((espaco) => espaco.id === id)?.nome ?? '';
  }

  cor(atividade: Atividade): string {
    return (
      this.espacosService.espacos().find((espaco) => espaco.id === atividade.espacoId)?.cor ??
      'var(--acc)'
    );
  }

  sobreCor(atividade: Atividade): string {
    return sobreCor(this.cor(atividade));
  }

  textoAtraso(atividade: Atividade): string {
    return textoDoAtraso(atividade, this.agora());
  }
  atrasada(atividade: Atividade): boolean {
    return atrasada(atividade, this.agora());
  }
  itensFeitos(atividade: Atividade): number {
    return atividade.itens.filter((item) => item.feito).length;
  }

  async alternar(atividade: Atividade, evento: Event): Promise<void> {
    const destino = atividade.coluna === 'FEITO' ? 'A_FAZER' : 'FEITO';
    if (destino === 'FEITO') this.confete.soltar(evento.currentTarget as Element);
    const resposta = await this.atividades.mover(atividade.id, destino, null);
    if (resposta && destino === 'FEITO') this.aviso.mostrar('Atividade concluída.');
  }
}
