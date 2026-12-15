package com.dayflow.metas.interno;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface SonhoRepository extends Repository<Sonho, Long> {

    Sonho save(Sonho sonho);
    void delete(Sonho sonho);
    void flush();

    @Query("select s from Sonho s where s.id = :id and s.espacoId in :espacos")
    Optional<Sonho> doUsuarioPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);

    @Query("select s from Sonho s where s.espacoId in :espacos order by s.criadoEm asc, s.id asc")
    List<Sonho> dosEspacos(@Param("espacos") Collection<Long> espacos);

    @Query("select count(s) from Sonho s where s.espacoId = :espacoId")
    long noEspaco(@Param("espacoId") Long espacoId);

    @Query("select s from Sonho s where s.espacoId in :espacos and s.nomeBusca like :padrao escape '!' "
            + "order by s.atualizadoEm desc, s.id desc")
    List<Sonho> buscar(@Param("espacos") Collection<Long> espacos, @Param("padrao") String padrao, Pageable pagina);
}
