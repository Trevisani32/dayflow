import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { sobreCor } from '../../core/aparencia/contraste';
import { EspacosService } from '../../core/espacos/espacos.service';
import { Selecao, SelecaoDeEspaco } from '../../core/espacos/selecao-de-espaco';

@Component({
  selector: 'app-seletor-de-espaco',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seletor-de-espaco.html',
})
export class SeletorDeEspaco {
  readonly espacos = inject(EspacosService);
  readonly selecao = inject(SelecaoDeEspaco);

  ativa(tipo: Selecao['tipo']): boolean {
    const atual = this.selecao.selecao();
    return tipo === 'trabalhos'
      ? atual.tipo === 'trabalhos' || atual.tipo === 'trabalho'
      : atual.tipo === tipo;
  }

  trabalhoAtivo(id: number): boolean {
    const atual = this.selecao.selecao();
    return atual.tipo === 'trabalho' && atual.id === id;
  }

  corDoTexto(cor: string): string {
    return sobreCor(cor);
  }
}
