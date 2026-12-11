import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IC, NomeIcone } from './icones';

@Component({
  selector: 'app-icone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
    '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><path [attr.d]="traco()" /></svg>',
})
export class Icone {
  readonly nome = input.required<NomeIcone>();
  traco(): string {
    return IC[this.nome()];
  }
}
