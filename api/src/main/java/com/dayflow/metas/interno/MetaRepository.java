package com.dayflow.metas.interno;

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

interface MetaRepository extends Repository<Meta, Long> {

    Meta save(Meta meta);
    void delete(Meta meta);
    void flush();

    @Query("select m from Meta m where m.id = :id and m.espacoId in :espacos")
    Optional<Meta> doUsuarioPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);

    @Query("select m from Meta m where m.espacoId in :espacos order by m.criadoEm asc, m.id asc")
    List<Meta> dosEspacos(@Param("espacos") Collection<Long> espacos);

    @Query("select count(m) from Meta m where m.espacoId = :espacoId")
    long noEspaco(@Param("espacoId") Long espacoId);

    @Query("select count(m) from Meta m where m.sonhoId = :sonhoId")
    long doSonho(@Param("sonhoId") Long sonhoId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Meta m set m.espacoId = :espacoId, m.atualizadoEm = :agora where m.sonhoId = :sonhoId")
    int moverDoSonho(@Param("sonhoId") Long sonhoId, @Param("espacoId") Long espacoId, @Param("agora") Instant agora);

    @Query("select r.meta.id, r.valor from RegistroDaMeta r where r.meta.id in :ids and r.data = "
            + "(select max(r2.data) from RegistroDaMeta r2 where r2.meta.id = r.meta.id)")
    List<Object[]> valoresAtuais(@Param("ids") Collection<Long> ids);

    @Query("select m from Meta m where m.espacoId in :espacos and m.tituloBusca like :padrao escape '!' "
            + "order by m.atualizadoEm desc, m.id desc")
    List<Meta> buscar(@Param("espacos") Collection<Long> espacos, @Param("padrao") String padrao, Pageable pagina);

    @Query("select m from Meta m where m.espacoId in :espacos and m.situacao = :ativa and m.prazo between :de and :ate order by m.prazo, m.id")
    List<Meta> ativasComPrazoEntre(@Param("espacos") Collection<Long> espacos,
                                   @Param("ativa") SituacaoDaMeta ativa,
                                   @Param("de") LocalDate de, @Param("ate") LocalDate ate);

    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:metas:' || CAST(:usuarioId AS text), 0))",
            nativeQuery = true)
    Integer travar(@Param("usuarioId") Long usuarioId);
}
