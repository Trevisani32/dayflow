package com.dayflow.espacos.interno;

import java.util.List;
import java.util.Optional;

import org.springframework.data.repository.Repository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.repository.query.Param;

interface EspacoRepository extends Repository<Espaco, Long> {
    Espaco save(Espaco espaco);

    @Query("select e from Espaco e where :usuarioId member of e.membros order by "
            + "case when e.tipo = 'PESSOAL' then 0 when e.arquivadoEm is null then 1 else 2 end, e.id")
    List<Espaco> doUsuario(@Param("usuarioId") Long usuarioId);

    @Query("select e from Espaco e where e.id = :id and :usuarioId member of e.membros")
    Optional<Espaco> doUsuarioPorId(@Param("id") Long id, @Param("usuarioId") Long usuarioId);

    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:espacos:' || CAST(:usuarioId AS text), 0))", nativeQuery = true)
    Integer travar(@Param("usuarioId") Long usuarioId);

    @Modifying
    @Query(value = "delete from espacos e where not exists (select 1 from espaco_membros m where m.espaco_id = e.id)", nativeQuery = true)
    int apagarSemMembros();
}
