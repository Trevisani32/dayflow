import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icone } from '../icone/icone';
import { NomeIcone } from '../icone/icones';

@Component({
  selector: 'app-estado-vazio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `
    <section class="bloco vazio">
      <app-icone [nome]="icone()" />
      <div>
        <h3>{{ titulo() }}</h3>
        <p><ng-content /></p>
      </div>
    </section>
  `,
})
export class EstadoVazio {
  readonly icone = input.required<NomeIcone>();
  readonly titulo = input.required<string>();
}
