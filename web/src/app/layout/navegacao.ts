import { NomeIcone } from '../shared/icone/icones';

export interface ItemDeNavegacao {
  readonly rota: string;
  readonly rotulo: string;
  readonly rotuloCurto?: string;
  readonly icone: NomeIcone;
  readonly lugar: 'principal' | 'rodape';
  readonly palavras: readonly string[];
}

export const NAVEGACAO: readonly ItemDeNavegacao[] = [
  { rota: '/', rotulo: 'Hoje', icone: 'hoje', lugar: 'principal', palavras: ['início', 'dia'] },
  {
    rota: '/atividades',
    rotulo: 'Atividades',
    rotuloCurto: 'Quadro',
    icone: 'quadro',
    lugar: 'principal',
    palavras: ['quadro', 'tarefas', 'a fazer', 'fazendo', 'feito'],
  },
  {
    rota: '/configuracao',
    rotulo: 'Configuração',
    icone: 'config',
    lugar: 'principal',
    palavras: ['senha', 'pessoas', 'espaços', 'trabalhos', 'conta', 'sair'],
  },
  {
    rota: '/aparencia',
    rotulo: 'Aparência',
    icone: 'paleta',
    lugar: 'rodape',
    palavras: ['tema', 'cores', 'fonte', 'fundo', 'imagem', 'escuro', 'claro'],
  },
];
