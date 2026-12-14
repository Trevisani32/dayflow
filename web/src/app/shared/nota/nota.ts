import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { Relogio } from '../../core/tempo/relogio';
import { Aviso, CORES_DO_AVISO } from '../../core/avisos/aviso';
import { quandoFoiPublicado, rotacao, textoDaValidade } from '../../core/avisos/datas-do-aviso';

@Component({
  selector: 'app-nota',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nota.html',
  styleUrl: './nota.scss',
  host: { '[class.nota-mini]': 'mini()' },
})
export class Nota {
  private readonly relogio = inject(Relogio);
  readonly aviso = input.required<Aviso>();
  readonly nomeDoEspaco = input.required<string>();
  readonly cor = input.required<string>();
  readonly mini = input(false);
  readonly fixar = output<boolean>();
  readonly editar = output<void>();
  readonly nomeDaCor = computed(
    () => CORES_DO_AVISO.find((cor) => cor.chave === this.aviso().cor)?.nome ?? 'amarelo',
  );
  readonly rotacao = computed(() => rotacao(this.aviso().id));

  quando(): string {
    return quandoFoiPublicado(this.aviso().criadoEm, this.relogio.agora());
  }

  validadeEmTexto(validade: string): string {
    return textoDaValidade(validade);
  }
}
