package com.dayflow.financas.interno;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface LimiteDoOrcamentoRepository extends Repository<LimiteDoOrcamento, Long> {
    LimiteDoOrcamento save(LimiteDoOrcamento limite); void delete(LimiteDoOrcamento limite); void flush();
    @Query("select o from LimiteDoOrcamento o where o.espacoId in :espacos") List<LimiteDoOrcamento> dosEspacos(@Param("espacos") Collection<Long> espacos);
    @Query("select o from LimiteDoOrcamento o where o.espacoId = :espacoId") List<LimiteDoOrcamento> doEspaco(@Param("espacoId") Long espacoId);
    @Query("select o.categoriaId from LimiteDoOrcamento o where o.categoriaId in :categorias") List<Long> categoriasUsadas(@Param("categorias") Collection<Long> categorias);
}
