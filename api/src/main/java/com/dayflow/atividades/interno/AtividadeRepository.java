package com.dayflow.atividades.interno;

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

interface AtividadeRepository extends Repository<Atividade, Long> {

    Atividade save(Atividade atividade);
    void delete(Atividade atividade);
    void flush();

    @Query("select a from Atividade a where a.id = :id and a.espacoId in :espacos")
    Optional<Atividade> doUsuarioPorId(@Param("id") Long id, @Param("espacos") Collection<Long> espacos);

    @Query("select a from Atividade a where a.espacoId in :espacos and "
            + "(a.coluna <> :feito or a.concluidaEm >= :limite) order by a.posicao, a.id")
    List<Atividade> doQuadro(@Param("espacos") Collection<Long> espacos, @Param("feito") ColunaDaAtividade feito,
                             @Param("limite") Instant limite);

    @Query("select max(a.posicao) from Atividade a where a.espacoId in :espacos and a.coluna = :coluna and a.id <> :exceto")
    Long maiorPosicao(@Param("espacos") Collection<Long> espacos, @Param("coluna") ColunaDaAtividade coluna,
                      @Param("exceto") Long exceto);

    @Query("select max(a.posicao) from Atividade a where a.espacoId in :espacos and a.coluna = :coluna "
            + "and a.id <> :movida and (a.posicao < :posicao or (a.posicao = :posicao and a.id < :referencia))")
    Long posicaoAnterior(@Param("espacos") Collection<Long> espacos, @Param("coluna") ColunaDaAtividade coluna,
                         @Param("posicao") long posicao, @Param("referencia") Long referencia,
                         @Param("movida") Long movida);

    @Query("select count(a) from Atividade a where a.espacoId = :espacoId and a.coluna <> :feito")
    long abertasNoEspaco(@Param("espacoId") Long espacoId, @Param("feito") ColunaDaAtividade feito);

    @Query("select a from Atividade a where a.espacoId in :espacos and a.tituloBusca like :padrao escape '!' "
            + "order by case when a.coluna = :feito then 1 else 0 end, a.atualizadoEm desc, a.id desc")
    List<Atividade> buscar(@Param("espacos") Collection<Long> espacos, @Param("padrao") String padrao,
                           @Param("feito") ColunaDaAtividade feito, Pageable pagina);

    @Query("select a from Atividade a where a.espacoId in :espacos and a.coluna = :feito "
            + "and a.concluidaEm >= :desde and a.concluidaEm < :ate order by a.concluidaEm, a.id")
    List<Atividade> concluidasNoPeriodo(@Param("espacos") Collection<Long> espacos,
                                        @Param("feito") ColunaDaAtividade feito,
                                        @Param("desde") Instant desde, @Param("ate") Instant ate,
                                        Pageable pagina);

    @Query("select a from Atividade a where a.espacoId in :espacos and a.coluna <> :feito and a.prazo between :de and :ate order by a.prazo, a.id")
    List<Atividade> abertasComPrazoEntre(@Param("espacos") Collection<Long> espacos,
                                         @Param("feito") ColunaDaAtividade feito,
                                         @Param("de") LocalDate de, @Param("ate") LocalDate ate);

    @Query("select a.id, a.titulo from Atividade a where a.id in :ids")
    List<Object[]> titulos(@Param("ids") Collection<Long> ids);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "update atividades a set posicao = r.ordem * :intervalo from "
            + "(select id, row_number() over (order by posicao, id) as ordem from atividades "
            + "where espaco_id in (:espacos) and coluna = :coluna) r where a.id = r.id", nativeQuery = true)
    int renumerar(@Param("espacos") Collection<Long> espacos, @Param("coluna") String coluna,
                  @Param("intervalo") long intervalo);

    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:atividades:' || CAST(:usuarioId AS text), 0))", nativeQuery = true)
    Integer travar(@Param("usuarioId") Long usuarioId);
}
