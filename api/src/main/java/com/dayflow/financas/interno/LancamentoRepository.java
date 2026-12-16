package com.dayflow.financas.interno;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface LancamentoRepository extends Repository<Lancamento, Long> {
    Lancamento save(Lancamento lancamento);
    void delete(Lancamento lancamento);
    void flush();
    @Query("select l from Lancamento l where l.espacoId in :espacos and l.data between :de and :ate order by l.data desc, l.criadoEm desc, l.id desc")
    List<Lancamento> doMes(@Param("espacos") Collection<Long> espacos, @Param("de") LocalDate de, @Param("ate") LocalDate ate);
    @Query("select l from Lancamento l where l.id = :id and l.espacoId in :espacos") Optional<Lancamento> doUsuarioPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);
    @Query("select count(l) from Lancamento l where l.espacoId = :espacoId and l.data between :de and :ate") long contarNoMes(@Param("espacoId") Long espacoId, @Param("de") LocalDate de, @Param("ate") LocalDate ate);
    @Query("select l from Lancamento l where l.contaFixaId in :contas and l.mesDaConta between :de and :ate order by l.mesDaConta") List<Lancamento> pagamentosDe(@Param("contas") Collection<Long> contas, @Param("de") LocalDate de, @Param("ate") LocalDate ate);
    @Query("select count(l) > 0 from Lancamento l where l.contaFixaId = :contaFixaId and l.mesDaConta = :mes") boolean existePagamento(@Param("contaFixaId") Long contaFixaId, @Param("mes") LocalDate mes);
    @Query("select l.categoriaId, count(l) from Lancamento l where l.espacoId = :espacoId and l.data between :de and :ate group by l.categoriaId") List<Object[]> contarPorCategoriaNoMes(@Param("espacoId") Long espacoId, @Param("de") LocalDate de, @Param("ate") LocalDate ate);
    @Query("select distinct l.categoriaId from Lancamento l where l.categoriaId in :categorias") List<Long> categoriasUsadas(@Param("categorias") Collection<Long> categorias);
    @Query(value = "select to_char(data, 'YYYY-MM') as mes, coalesce(sum(valor) filter (where tipo = 'RECEITA'), 0), coalesce(sum(valor) filter (where tipo = 'DESPESA'), 0) from lancamentos where espaco_id in (:espacos) and data between :de and :ate group by 1 order by 1", nativeQuery = true)
    List<Object[]> movimentoPorMes(@Param("espacos") Collection<Long> espacos, @Param("de") LocalDate de, @Param("ate") LocalDate ate);
    @Query("select l from Lancamento l where l.espacoId in :espacos and l.descricaoBusca like :padrao escape '!' order by l.atualizadoEm desc, l.id desc")
    List<Lancamento> buscar(@Param("espacos") Collection<Long> espacos, @Param("padrao") String padrao, Pageable pagina);
}
