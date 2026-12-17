import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone/icone';
import { NAVEGACAO } from '../../layout/navegacao';

const DESCRICOES: Readonly<Record<string, string>> = {
  '/desempenho': 'Tempo e entregas',
  '/avisos': 'Recados do mural',
  '/checklists': 'Compras, malas, documentos',
  '/financas': 'Gastos, contas e orçamento',
  '/configuracao': 'Conta, espaços e notificações',
  '/aparencia': 'Tema, cores e fontes',
};

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, RouterLink],
  templateUrl: './mais.html',
  styleUrl: './mais.scss',
})
export class MaisTela {
  readonly itens = NAVEGACAO.filter((item) => !item.naBarraDeBaixo);
  descricao(rota: string): string { return DESCRICOES[rota] ?? ''; }
}
