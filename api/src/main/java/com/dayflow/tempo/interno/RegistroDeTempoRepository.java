package com.dayflow.tempo.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface RegistroDeTempoRepository extends Repository<RegistroDeTempo, Long> {

    RegistroDeTempo save(RegistroDeTempo registro);
    void delete(RegistroDeTempo registro);

    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:tempo:' || CAST(:usuarioId AS text), 0))", nativeQuery = true)
    Integer travar(@Param("usuarioId") Long usuarioId);

    @Query("select r from RegistroDeTempo r where r.id = :id and r.espacoId in :espacos")
    Optional<RegistroDeTempo> daPessoaPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);

    @Query("select r from RegistroDeTempo r where r.espacoId in :espacos and r.dia >= :de and r.dia <= :ate "
            + "order by r.dia desc, r.id desc")
    List<RegistroDeTempo> doPeriodo(@Param("espacos") Collection<Long> espacos, @Param("de") LocalDate de,
                                    @Param("ate") LocalDate ate, Pageable pagina);

    @Query("select r from RegistroDeTempo r where r.atividadeId = :atividadeId and r.espacoId in :espacos "
            + "order by r.dia desc, r.id desc")
    List<RegistroDeTempo> recentesDaAtividade(@Param("atividadeId") Long atividadeId,
                                              @Param("espacos") Collection<Long> espacos, Pageable pagina);

    @Query("select coalesce(sum(r.minutos), 0) from RegistroDeTempo r where r.atividadeId = :atividadeId "
            + "and r.espacoId in :espacos")
    long somaDaAtividade(@Param("atividadeId") Long atividadeId, @Param("espacos") Collection<Long> espacos);

    @Query("select count(r) from RegistroDeTempo r where r.espacoId = :espacoId and r.dia = :dia and r.origem = :origem")
    long manuaisNoDia(@Param("espacoId") Long espacoId, @Param("dia") LocalDate dia,
                      @Param("origem") OrigemDoRegistro origem);

    @Modifying(flushAutomatically = true)
    @Query("update RegistroDeTempo r set r.espacoId = :espacoId, r.atualizadoEm = :agora where r.atividadeId = :atividadeId")
    int moverDaAtividade(@Param("atividadeId") Long atividadeId, @Param("espacoId") Long espacoId,
                          @Param("agora") Instant agora);
}
