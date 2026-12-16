package com.dayflow.financas.interno;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface CategoriaFinanceiraRepository extends Repository<CategoriaFinanceira, Long> {
    CategoriaFinanceira save(CategoriaFinanceira categoria);
    void delete(CategoriaFinanceira categoria);
    void flush();
    @Query("select c from CategoriaFinanceira c where c.espacoId in :espacos") List<CategoriaFinanceira> dosEspacos(@Param("espacos") Collection<Long> espacos);
    @Query("select c from CategoriaFinanceira c where c.id = :id and c.espacoId in :espacos") Optional<CategoriaFinanceira> doUsuarioPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);
    @Query("select c from CategoriaFinanceira c where c.espacoId = :espacoId") List<CategoriaFinanceira> doEspaco(@Param("espacoId") Long espacoId);
    @Query("select count(c) from CategoriaFinanceira c where c.espacoId = :espacoId") long contarDoEspaco(@Param("espacoId") Long espacoId);
    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:financas:' || CAST(:usuarioId AS text), 0))", nativeQuery = true)
    Integer travar(@Param("usuarioId") Long usuarioId);
}
