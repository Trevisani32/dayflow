package com.dayflow.avisos.interno;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface AvisoRepository extends Repository<Aviso, Long> {

    Aviso save(Aviso aviso);
    void delete(Aviso aviso);

    @Query("select a from Aviso a where a.id = :id and a.espacoId in :espacos")
    Optional<Aviso> doUsuarioPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);

    @Query("select a from Aviso a where a.espacoId in :espacos and "
            + "(a.validade is null or a.validade >= :hoje) order by a.fixado desc, a.criadoEm desc, a.id desc")
    List<Aviso> doQuadro(@Param("espacos") Collection<Long> espacos, @Param("hoje") LocalDate hoje);

    @Query("select count(a) from Aviso a where a.espacoId = :espacoId and "
            + "(a.validade is null or a.validade >= :hoje)")
    long vigentesNoEspaco(@Param("espacoId") Long espacoId, @Param("hoje") LocalDate hoje);

    @Query("select a from Aviso a where a.espacoId in :espacos and a.textoBusca like :padrao escape '!' "
            + "order by case when a.validade < :hoje then 1 else 0 end, a.atualizadoEm desc, a.id desc")
    List<Aviso> buscar(@Param("espacos") Collection<Long> espacos, @Param("padrao") String padrao,
                       @Param("hoje") LocalDate hoje, Pageable pagina);

    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:avisos:' || CAST(:usuarioId AS text), 0))",
            nativeQuery = true)
    Integer travar(@Param("usuarioId") Long usuarioId);
}
