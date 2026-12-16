import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { DiaDoItem, Janela } from '../../../core/desempenho/desempenho';
import { dataPorExtenso } from '../../../shared/datas/data-por-extenso';
import { somarDias } from '../../../core/atividades/prazo';

interface CelulaDoMapa { readonly data: string; readonly fora: boolean; readonly nivel: number; readonly valor: number }

// eslint-disable-next-line @angular-eslint/component-selector -- o host semântico é definido pelo contrato da tela.
@Component({ selector: 'section[appMapaDeAtividade]', changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './mapa-de-atividade.html', styleUrl: './mapa-de-atividade.scss' })
export class MapaDeAtividade {
  readonly dias = input.required<readonly DiaDoItem[]>();
  readonly inicioDoPeriodo = input.required<string>();
  readonly hoje = input.required<string>();
  readonly pessoal = input.required<boolean>();
  readonly janela = input<Janela | null>(null);
  readonly dica = signal<number | null>(null);
  readonly celulas = computed<readonly CelulaDoMapa[]>(() => {
    const primeiro = this.inicioDoPeriodo();
    const deslocamento = (new Date(`${primeiro}T00:00:00Z`).getUTCDay() + 6) % 7;
    const segunda = somarDias(primeiro, -deslocamento);
    const valores = this.dias().map((dia) => this.pessoal() ? dia.entregas.length : (dia.minutosRegistrados + dia.minutosDeReuniao) / 60);
    const maximo = Math.max(...valores, 1);
    const porData = new Map(this.dias().map((dia, indice) => [dia.data, valores[indice] ?? 0]));
    const quantidade = Math.ceil((this.dias().length + deslocamento) / 7) * 7;
    return Array.from({ length: quantidade }, (_, indice) => {
      const data = somarDias(segunda, indice);
      const valor = porData.get(data) ?? 0;
      return { data, fora: !porData.has(data), nivel: Math.min(4, Math.ceil(valor / maximo * 4)), valor };
    });
  });
  readonly colunas = computed(() => Math.ceil(this.celulas().length / 7));
  readonly linhas = computed(() => Array.from({ length: 7 }, (_, linha) => Array.from({ length: this.colunas() }, (_, coluna) => this.celulas()[coluna * 7 + linha]!)));
  readonly ativos = computed(() => this.celulas().filter((celula) => !celula.fora && celula.valor > 0).length);
  rotuloDaLinha(indice: number): string { return ['seg', '', 'qua', '', 'sex', '', 'dom'][indice] ?? ''; }
  texto(celula: CelulaDoMapa): string { return `${dataPorExtenso(new Date(`${celula.data}T12:00:00Z`))}: ${celula.valor} ${this.pessoal() ? celula.valor === 1 ? 'concluída' : 'concluídas' : 'horas registradas'}`; }
}
