import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { sobreCor } from '../../core/aparencia/contraste';
import { Icone } from '../icone/icone';

export interface ItemDeChecklist {
  readonly id: number;
  readonly texto: string;
  readonly feito: boolean;
}

@Component({
  selector: 'app-checklist',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  templateUrl: './checklist.html',
})
export class Checklist {
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private readonly injetor = inject(Injector);
  readonly itens = input.required<readonly ItemDeChecklist[]>();
  readonly cor = input.required<string>();
  readonly idDoCampo = input('novo-item');
  readonly rotuloDoCampo = input('Novo item do checklist');
  readonly textoDoCampo = input('Novo item');
  readonly reordenar = input(false);
  readonly marcar = output<{ readonly item: ItemDeChecklist; readonly feito: boolean }>();
  readonly remover = output<ItemDeChecklist>();
  readonly adicionar = output<string>();
  readonly mover = output<{ readonly item: ItemDeChecklist; readonly antesDe: number | null }>();
  readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');

  sobreCor(): string {
    return sobreCor(this.cor());
  }

  aoMarcar(item: ItemDeChecklist, evento: Event): void {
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

  subir(indice: number): void {
    const item = this.itens()[indice];
    if (!item || indice === 0) return;
    this.mover.emit({ item, antesDe: this.itens()[indice - 1].id });
    this.focarDepois(item.id, 'subir');
  }

  descer(indice: number): void {
    const item = this.itens()[indice];
    if (!item || indice === this.itens().length - 1) return;
    this.mover.emit({ item, antesDe: this.itens()[indice + 2]?.id ?? null });
    this.focarDepois(item.id, 'descer');
  }

  private focarDepois(id: number, botao: 'subir' | 'descer'): void {
    afterNextRender(() => {
      const raiz = this.elemento.nativeElement as HTMLElement;
      const linha = raiz.querySelector<HTMLElement>(`.item-l[data-item="${id}"]`);
      const escolhido = linha?.querySelector<HTMLButtonElement>(`button[data-mover="${botao}"]`);
      const outro = linha?.querySelector<HTMLButtonElement>(
        `button[data-mover="${botao === 'subir' ? 'descer' : 'subir'}"]`,
      );
      (escolhido?.disabled ? outro : escolhido)?.focus();
    }, { injector: this.injetor });
  }
}
