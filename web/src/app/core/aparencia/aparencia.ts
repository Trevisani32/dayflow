export type Tema = 'claro' | 'escuro' | 'automatico';
export type Fonte = 'jakarta' | 'outfit' | 'dm' | 'nunito' | 'grotesk' | 'fraunces';
export type Cantos = 'retos' | 'suaves' | 'redondos';
export type Fundo = 'liso' | 'aurora' | 'pontilhado' | 'imagem';

export interface ImagemDeFundo {
  readonly chave: string;
  readonly largura: number;
  readonly altura: number;
}

export interface Aparencia {
  readonly tema: Tema;
  readonly destaque: string;
  readonly fonte: Fonte;
  readonly cantos: Cantos;
  readonly fundo: Fundo;
  readonly veu: number;
  readonly imagem: ImagemDeFundo | null;
}

export const APARENCIA_PADRAO: Aparencia = {
  tema: 'automatico',
  destaque: '#ff6b3d',
  fonte: 'jakarta',
  cantos: 'suaves',
  fundo: 'aurora',
  veu: 35,
  imagem: null,
};

export const FONTES: Readonly<
  Record<
    Fonte,
    {
      readonly nome: string;
      readonly titulo: string;
      readonly texto: string;
      readonly descricao: string;
    }
  >
> = {
  jakarta: {
    nome: 'Plus Jakarta Sans',
    titulo: '"Plus Jakarta Sans", system-ui',
    texto: '"Plus Jakarta Sans", system-ui',
    descricao: 'Moderna e equilibrada',
  },
  outfit: {
    nome: 'Outfit',
    titulo: '"Outfit", system-ui',
    texto: '"Outfit", system-ui',
    descricao: 'Geométrica e limpa',
  },
  dm: {
    nome: 'DM Sans',
    titulo: '"DM Sans", system-ui',
    texto: '"DM Sans", system-ui',
    descricao: 'Discreta e fácil de ler',
  },
  nunito: {
    nome: 'Nunito',
    titulo: '"Nunito", system-ui',
    texto: '"Nunito", system-ui',
    descricao: 'Arredondada e amigável',
  },
  grotesk: {
    nome: 'Space Grotesk',
    titulo: '"Space Grotesk", system-ui',
    texto: '"DM Sans", system-ui',
    descricao: 'Técnica, com personalidade',
  },
  fraunces: {
    nome: 'Fraunces',
    titulo: '"Fraunces", Georgia, serif',
    texto: '"DM Sans", system-ui',
    descricao: 'Títulos com serifa e texto leve',
  },
};

export const CANTOS: Readonly<Record<Cantos, { readonly nome: string; readonly valor: string }>> = {
  retos: { nome: 'Retos', valor: '6px' },
  suaves: { nome: 'Suaves', valor: '18px' },
  redondos: { nome: 'Redondos', valor: '28px' },
};

export const DESTAQUES = [
  { cor: '#ff6b3d', nome: 'Laranja' },
  { cor: '#e0457b', nome: 'Rosa' },
  { cor: '#7c5cff', nome: 'Roxo' },
  { cor: '#2f80ed', nome: 'Azul' },
  { cor: '#0f9b8e', nome: 'Verde-água' },
  { cor: '#16865a', nome: 'Verde' },
  { cor: '#f5a524', nome: 'Amarelo' },
  { cor: '#16161b', nome: 'Preto' },
] as const;
