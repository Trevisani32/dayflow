import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { ItemDoCalendario, GrupoDaAgenda, textoDaRepeticao } from '../../core/calendario/itens-do-calendario';
import { EspacosService } from '../../core/espacos/espacos.service';

@Component({
  selector: 'app-agenda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './agenda.html',
  styleUrl: './agenda.scss',
})
export class Agenda {
  readonly espacos = inject(EspacosService);
  readonly grupos = input.required<readonly GrupoDaAgenda[]>();
  readonly escolher = output<ItemDoCalendario>();

  hora(item: ItemDoCalendario): string {
    if (item.tipo === 'meta') return 'Meta';
    if (item.tipo === 'prazo') return 'Prazo';
    return item.hora ?? 'Dia todo';
  }

  cor(item: ItemDoCalendario): string {
    return this.espacos.espacos().find((espaco) => espaco.id === item.espacoId)?.cor ?? 'var(--acc)';
  }

  nomeDoEspaco(item: ItemDoCalendario): string {
    return this.espacos.espacos().find((espaco) => espaco.id === item.espacoId)?.nome ?? '';
  }

  textoDaRepeticao = textoDaRepeticao;
}
