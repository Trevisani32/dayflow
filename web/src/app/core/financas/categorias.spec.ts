import { describe, expect, it } from 'vitest';
import type { Categoria } from './financas';
import {
  ativaComNome,
  arvore,
  chaveDoNome,
  nomeCompleto,
  opcoesDeCategoria,
  principalDe,
} from './categorias';

function categoria(parcial: Partial<Categoria>): Categoria {
  return {
    id: 1,
    espacoId: 1,
    tipo: 'DESPESA',
    maeId: null,
    nome: 'Moradia',
    arquivada: false,
    uso: { lancamentosNoMes: 0, contasFixas: 0, limite: null, emUso: false },
    ...parcial,
  };
}

const categorias = [
  categoria({ id: 1, nome: 'Moradia' }),
  categoria({ id: 2, maeId: 1, nome: 'Aluguel' }),
  categoria({ id: 3, nome: 'Água' }),
  categoria({ id: 4, nome: 'Mercado' }),
  categoria({ id: 5, nome: 'Mercado', tipo: 'RECEITA' }),
  categoria({ id: 6, nome: 'Viagens', arquivada: true }),
  categoria({ id: 7, maeId: 1, nome: 'Antiga', arquivada: true }),
];

describe('categorias financeiras', () => {
  it('põe filhas depois da mãe e ordena por nome', () => {
    expect(arvore(categorias, 'DESPESA', false).map((item) => item.nomeCompleto)).toEqual([
      'Água',
      'Mercado',
      'Moradia',
      'Moradia › Aluguel',
    ]);
  });
  it('mantém a filha arquivada de mãe ativa como item solto', () => {
    expect(arvore(categorias, 'DESPESA', true).map((item) => item.nomeCompleto)).toEqual([
      'Viagens',
      'Moradia › Antiga',
    ]);
  });
  it('oferece só itens ativos do tipo e indenta filhas', () => {
    expect(opcoesDeCategoria(categorias, 'DESPESA', null).map((item) => item.rotulo)).toEqual([
      'Água',
      'Mercado',
      'Moradia',
      ' Aluguel',
    ]);
  });
  it('mantém a categoria arquivada atual na primeira opção', () => {
    expect(opcoesDeCategoria(categorias, 'DESPESA', 6)[0]).toEqual({ id: 6, rotulo: 'Viagens' });
  });
  it('forma o nome completo e usa o texto reserva para id desconhecido', () => {
    expect(nomeCompleto(categorias, 2)).toBe('Moradia › Aluguel');
    expect(nomeCompleto(categorias, 99)).toBe('Categoria');
  });
  it('normaliza espaço e acento na chave', () =>
    expect(chaveDoNome('  Saúde   Mental ')).toBe('saude mental'));
  it('encontra só a principal ativa do tipo pelo nome normalizado', () => {
    expect(ativaComNome(categorias, 'DESPESA', 'mercado')?.id).toBe(4);
    expect(ativaComNome(categorias, 'DESPESA', 'viagens')).toBeNull();
  });
  it('ignora subcategoria com o mesmo nome ao procurar uma ativa', () => {
    expect(
      ativaComNome(
        [categoria({ id: 1, nome: 'Moradia' }), categoria({ id: 2, maeId: 1, nome: 'Feira' })],
        'DESPESA',
        'feira',
      ),
    ).toBeNull();
  });
  it('mantém ativas depois da categoria arquivada atual', () => {
    expect(
      opcoesDeCategoria(
        [
          categoria({ id: 1, nome: 'Moradia' }),
          categoria({ id: 5, nome: 'Velha', arquivada: true }),
        ],
        'DESPESA',
        5,
      ).map((item) => item.id),
    ).toEqual([5, 1]);
  });
  it('encontra a principal da filha', () => expect(principalDe(categorias, 2)?.id).toBe(1));
});
