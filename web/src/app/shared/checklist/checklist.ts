import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { sobreCor } from '../../core/aparencia/contraste';
import { ItemDaAtividade } from '../../core/atividades/atividade';
import { Icone } from '../icone/icone';

@Component({
  selector: 'app-checklist',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  templateUrl: './checklist.html',
})
export class Checklist {
  readonly itens = input.required<readonly ItemDaAtividade[]>();
  readonly cor = input.required<string>();
  readonly marcar = output<{ readonly item: ItemDaAtividade; readonly feito: boolean }>();
  readonly remover = output<ItemDaAtividade>();
  readonly adicionar = output<string>();
  readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');

  sobreCor(): string {
    return sobreCor(this.cor());
  }

  aoMarcar(item: ItemDaAtividade, evento: Event): void {
    this.marcar.emit({ item, feito: (evento.target as HTMLInputElement).checked });
  }

  aoAdicionar(valor: string): void {
    const texto = valor.trim();
    if (!texto) return;
    this.adicionar.emit(texto);
    const campo = this.campo()?.nativeElement;
    if (campo) {
      campo.value = '';
      campo.focus();
    }
  }
}
