package com.dayflow.tempo.interno;

import java.util.Optional;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface CronometroRepository extends Repository<Cronometro, Long> {

    Cronometro save(Cronometro cronometro);
    void delete(Cronometro cronometro);
    void flush();

    @Query("select c from Cronometro c where c.criadoPor = :usuarioId")
    Optional<Cronometro> daPessoa(@Param("usuarioId") Long usuarioId);

    @Modifying(flushAutomatically = true)
    @Query("update Cronometro c set c.espacoId = :espacoId where c.atividadeId = :atividadeId")
    int moverDaAtividade(@Param("atividadeId") Long atividadeId, @Param("espacoId") Long espacoId);

    @Query("select c from Cronometro c where c.criadoPor = :usuarioId and c.atividadeId = :atividadeId")
    Optional<Cronometro> daPessoaNaAtividade(@Param("usuarioId") Long usuarioId,
                                             @Param("atividadeId") Long atividadeId);
}
