package com.dayflow.calendario.interno;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface EventoRepository extends Repository<Evento, Long> {

    Evento save(Evento evento);
    void delete(Evento evento);

    @Query("select e from Evento e where e.id = :id and e.espacoId in :espacos")
    Optional<Evento> doUsuarioPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);

    @Query("select e from Evento e where e.espacoId in :espacos and e.data <= :ate and "
            + "(e.data >= :de or (e.repeticao is not null and (e.repeteAte is null or e.repeteAte >= :de)))")
    List<Evento> doPeriodo(@Param("espacos") Collection<Long> espacos, @Param("de") LocalDate de,
                            @Param("ate") LocalDate ate);

    @Query("select count(e) from Evento e where e.espacoId = :espacoId")
    long noEspaco(@Param("espacoId") Long espacoId);

    @Query("select e from Evento e where e.espacoId in :espacos and e.tituloBusca like :padrao escape '!' "
            + "order by e.atualizadoEm desc, e.id desc")
    List<Evento> buscar(@Param("espacos") Collection<Long> espacos, @Param("padrao") String padrao,
                        Pageable pagina);

    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:eventos:' || CAST(:usuarioId AS text), 0))",
            nativeQuery = true)
    Integer travar(@Param("usuarioId") Long usuarioId);
}
