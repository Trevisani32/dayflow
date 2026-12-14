package com.dayflow.listas.interno;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface ListaRepository extends Repository<Lista, Long> {

    Lista save(Lista lista);
    void delete(Lista lista);
    void flush();

    @Query("select l from Lista l where l.id = :id and l.espacoId in :espacos")
    Optional<Lista> doUsuarioPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);

    @Query("select l from Lista l where l.espacoId in :espacos order by l.criadoEm desc, l.id desc")
    List<Lista> dosEspacos(@Param("espacos") Collection<Long> espacos);

    @Query("select count(l) from Lista l where l.espacoId = :espacoId")
    long noEspaco(@Param("espacoId") Long espacoId);

    @Query("select l from Lista l where l.espacoId in :espacos and l.nomeBusca like :padrao escape '!' "
            + "order by l.atualizadoEm desc, l.id desc")
    List<Lista> buscar(@Param("espacos") Collection<Long> espacos, @Param("padrao") String padrao, Pageable pagina);

    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:listas:' || CAST(:usuarioId AS text), 0))",
            nativeQuery = true)
    Integer travar(@Param("usuarioId") Long usuarioId);
}
