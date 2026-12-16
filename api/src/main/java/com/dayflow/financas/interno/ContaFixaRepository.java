package com.dayflow.financas.interno;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface ContaFixaRepository extends Repository<ContaFixa, Long> {
    ContaFixa save(ContaFixa conta); void delete(ContaFixa conta); void flush();
    @Query("select f from ContaFixa f where f.espacoId in :espacos order by f.diaVencimento, f.descricaoBusca, f.id") List<ContaFixa> dosEspacos(@Param("espacos") Collection<Long> espacos);
    @Query("select f from ContaFixa f where f.id = :id and f.espacoId in :espacos") Optional<ContaFixa> doUsuarioPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);
    @Query("select count(f) from ContaFixa f where f.espacoId = :espacoId") long contarDoEspaco(@Param("espacoId") Long espacoId);
    @Query("select f.categoriaId, count(f) from ContaFixa f where f.espacoId = :espacoId group by f.categoriaId") List<Object[]> contarPorCategoria(@Param("espacoId") Long espacoId);
    @Query("select distinct f.categoriaId from ContaFixa f where f.categoriaId in :categorias") List<Long> categoriasUsadas(@Param("categorias") Collection<Long> categorias);
    @Query("select f from ContaFixa f where f.espacoId in :espacos and f.descricaoBusca like :padrao escape '!' order by f.atualizadoEm desc, f.id desc") List<ContaFixa> buscar(@Param("espacos") Collection<Long> espacos, @Param("padrao") String padrao, Pageable pagina);
}
