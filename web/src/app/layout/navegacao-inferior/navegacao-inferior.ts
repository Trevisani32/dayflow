import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icone } from '../../shared/icone/icone';
import { NAVEGACAO } from '../navegacao';

@Component({
  selector: 'app-navegacao-inferior',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, RouterLink, RouterLinkActive],
  templateUrl: './navegacao-inferior.html',
})
export class NavegacaoInferior {
  readonly navegacao = NAVEGACAO;
}
