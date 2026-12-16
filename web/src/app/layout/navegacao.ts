import { NomeIcone } from '../shared/icone/icones';

export interface ItemDeNavegacao {
  readonly rota: string;
  readonly rotulo: string;
  readonly rotuloCurto?: string;
  readonly icone: NomeIcone;
  readonly lugar: 'principal' | 'rodape';
  readonly naBarraDeBaixo: boolean;
  readonly palavras: readonly string[];
}

export const NAVEGACAO: readonly ItemDeNavegacao[] = [
  { rota: '/', rotulo: 'Hoje', icone: 'hoje', lugar: 'principal', naBarraDeBaixo: true, palavras: ['início', 'dia'] },
  {
    rota: '/atividades',
    rotulo: 'Atividades',
    rotuloCurto: 'Quadro',
    icone: 'quadro',
    lugar: 'principal',
    naBarraDeBaixo: true,
    palavras: ['quadro', 'tarefas', 'a fazer', 'fazendo', 'feito'],
  },
  {
    rota: '/calendario',
    rotulo: 'Calendário',
    rotuloCurto: 'Agenda',
    icone: 'agenda',
    lugar: 'principal',
    naBarraDeBaixo: true,
    palavras: ['agenda', 'eventos', 'mês', 'semana', 'compromissos'],
  },
  {
    rota: '/metas', rotulo: 'Metas e sonhos', rotuloCurto: 'Metas', icone: 'metas', lugar: 'principal', naBarraDeBaixo: true,
    palavras: ['metas', 'sonhos', 'objetivos', 'progresso'],
  },
  {
    rota: '/desempenho', rotulo: 'Desempenho', icone: 'grafico', lugar: 'principal', naBarraDeBaixo: false,
    palavras: ['tempo', 'horas'],
  },
  {
    rota: '/avisos', rotulo: 'Avisos', icone: 'avisos', lugar: 'principal', naBarraDeBaixo: false,
    palavras: ['recado', 'recados', 'mural', 'fixados'],
  },
  {
    rota: '/checklists', rotulo: 'Checklists', icone: 'listas', lugar: 'principal', naBarraDeBaixo: false,
    palavras: ['lista', 'listas', 'compras', 'mala', 'mudança'],
  },
  {
    rota: '/financas', rotulo: 'Finanças', icone: 'financas', lugar: 'principal', naBarraDeBaixo: false,
    palavras: ['dinheiro', 'gastos', 'contas', 'orçamento'],
  },
  {
    rota: '/configuracao',
    rotulo: 'Configuração',
    icone: 'config',
    lugar: 'principal',
    naBarraDeBaixo: false,
    palavras: ['senha', 'pessoas', 'espaços', 'trabalhos', 'conta', 'sair', 'ajustes'],
  },
  {
    rota: '/aparencia',
    rotulo: 'Aparência',
    icone: 'paleta',
    lugar: 'rodape',
    naBarraDeBaixo: false,
    palavras: ['tema', 'cores', 'fonte', 'fundo', 'imagem', 'escuro', 'claro'],
  },
];

export const MAIS = { rota: '/mais', rotulo: 'Mais', icone: 'mais' } as const;
