import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-alerta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '@if (mensagem()) { <p class="alerta" role="alert">{{ mensagem() }}</p> }',
})
export class Alerta {
  readonly mensagem = input<string | null>(null);
}
