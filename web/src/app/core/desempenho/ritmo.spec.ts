import { describe, expect, it } from 'vitest';
import type { Meta } from '../metas/meta';
import { metasNoRitmo } from './ritmo';

const meta = (alteracoes: Partial<Meta> = {}): Meta => ({ id: 1, espacoId: 1, sonhoId: null, titulo: 'Ler', prazo: '2026-12-20', medida: 'NUMERO', situacao: 'ATIVA', unidade: 'páginas', alvo: 100, valorAtual: 50, etapas: [], criadoEm: '', atualizadoEm: '', ...alteracoes });
const primeiro = new Map([[1, '2026-12-10']]);
describe('metas no ritmo', () => {
  it('calcula o esperado no meio do caminho', () => expect(metasNoRitmo([meta()], primeiro, '2026-12-15', 1)[0]?.esperado).toBe(.5));
  it('fica em zero antes do primeiro registro', () => expect(metasNoRitmo([meta()], primeiro, '2026-12-09', 1)[0]?.esperado).toBe(0));
  it('fica em um depois do prazo', () => expect(metasNoRitmo([meta()], primeiro, '2026-12-22', 1)[0]?.esperado).toBe(1));
  it('evita NaN quando prazo é o mesmo dia do primeiro registro', () => expect(metasNoRitmo([meta({ prazo: '2026-12-10' })], primeiro, '2026-12-10', 1)[0]?.esperado).toBe(1));
  it('usa um quando o prazo vem antes do primeiro registro', () => expect(metasNoRitmo([meta({ prazo: '2026-12-09' })], primeiro, '2026-12-10', 1)[0]?.esperado).toBe(1));
  it('aceita até cinco pontos de diferença', () => expect(metasNoRitmo([meta({ valorAtual: 45 })], primeiro, '2026-12-15', 1)[0]?.ok).toBe(true));
  it('marca abaixo do ritmo acima de cinco pontos', () => expect(metasNoRitmo([meta({ valorAtual: 44.9 })], primeiro, '2026-12-15', 1)[0]?.ok).toBe(false));
  it('não calcula esperado para etapas', () => expect(metasNoRitmo([meta({ medida: 'ETAPAS', etapas: [] })], primeiro, '2026-12-15', 1)[0]?.esperado).toBeNull());
  it('não calcula esperado sem prazo', () => expect(metasNoRitmo([meta({ prazo: null })], primeiro, '2026-12-15', 1)[0]?.esperado).toBeNull());
  it('ignora meta pausada', () => expect(metasNoRitmo([meta({ situacao: 'PAUSADA' })], primeiro, '2026-12-15', 1)).toHaveLength(0));
  it('ignora meta de trabalho', () => expect(metasNoRitmo([meta({ espacoId: 2 })], primeiro, '2026-12-15', 1)).toHaveLength(0));
});
