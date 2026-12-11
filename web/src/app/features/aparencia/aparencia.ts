import { ChangeDetectionStrategy, Component, ElementRef, ViewChild, inject } from '@angular/core';
import { AparenciaService } from '../../core/aparencia/aparencia.service';
import { CANTOS, DESTAQUES, FONTES, Fundo, Tema } from '../../core/aparencia/aparencia';
import { EspacosService } from '../../core/espacos/espacos.service';
import { Icone } from '../../shared/icone/icone';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  templateUrl: './aparencia.html',
})
export class AparenciaTela {
  readonly aparencia = inject(AparenciaService);
  readonly espacos = inject(EspacosService);
  readonly destaques = DESTAQUES;
  readonly fontes = Object.entries(FONTES);
  readonly cantos = Object.entries(CANTOS);
  readonly fundos: readonly { readonly valor: Fundo; readonly rotulo: string }[] = [
    { valor: 'liso', rotulo: 'Liso' },
    { valor: 'aurora', rotulo: 'Aurora' },
    { valor: 'pontilhado', rotulo: 'Pontilhado' },
  ];
  @ViewChild('arquivo') arquivo?: ElementRef<HTMLInputElement>;

  mudarTema(tema: Tema): void {
    this.aparencia.alterar({ tema });
  }
  enviar(evento: Event): void {
    const arquivo = (evento.target as HTMLInputElement).files?.[0];
    if (arquivo) void this.aparencia.enviarImagem(arquivo);
  }
  abrirArquivo(): void {
    this.arquivo?.nativeElement.click();
  }
}
