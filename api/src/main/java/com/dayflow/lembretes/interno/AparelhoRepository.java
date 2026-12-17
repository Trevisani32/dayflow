package com.dayflow.lembretes.interno;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface AparelhoRepository extends Repository<Aparelho, Long> {
    Aparelho save(Aparelho aparelho);
    void delete(Aparelho aparelho);
    void flush();

    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:lembretes:' || CAST(:usuarioId AS text), 0))", nativeQuery = true)
    Integer travar(@Param("usuarioId") Long usuarioId);
    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended('dayflow:push:' || :endpoint, 0))", nativeQuery = true)
    Integer travarEndpoint(@Param("endpoint") String endpoint);
    @Query("select a from Aparelho a where a.endpoint = :endpoint")
    Optional<Aparelho> porEndpoint(@Param("endpoint") String endpoint);
    @Query("select a from Aparelho a where a.usuarioId = :usuarioId order by a.criadoEm, a.id")
    List<Aparelho> daPessoa(@Param("usuarioId") Long usuarioId);
    @Query("select a from Aparelho a where a.usuarioId = :usuarioId order by a.atualizadoEm, a.id")
    List<Aparelho> daPessoaPorAtualizacao(@Param("usuarioId") Long usuarioId);
    @Query("select count(a) from Aparelho a where a.usuarioId = :usuarioId")
    long contarDaPessoa(@Param("usuarioId") Long usuarioId);
    @Query("select distinct a.usuarioId from Aparelho a order by a.usuarioId")
    List<Long> pessoasComAparelho();
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "update aparelhos_de_push set criado_em = :criadoEm where id = :id", nativeQuery = true)
    int atualizarCriadoEm(@Param("id") Long id, @Param("criadoEm") Instant criadoEm);
    @Modifying
    @Query("update Aparelho a set a.ultimoEnvioEm = :agora, a.falhasSeguidas = 0 where a.id = :id and a.endpoint = :endpoint")
    int registrarEntrega(@Param("id") Long id, @Param("endpoint") String endpoint, @Param("agora") Instant agora);
    @Modifying
    @Query("update Aparelho a set a.falhasSeguidas = a.falhasSeguidas + 1 where a.id = :id and a.endpoint = :endpoint")
    int registrarFalha(@Param("id") Long id, @Param("endpoint") String endpoint);
    @Modifying
    @Query("delete from Aparelho a where a.id = :id and a.endpoint = :endpoint and a.falhasSeguidas >= 30")
    int apagarComFalhasExcessivas(@Param("id") Long id, @Param("endpoint") String endpoint);
    @Modifying
    @Query("delete from Aparelho a where a.id = :id and a.endpoint = :endpoint")
    int apagar(@Param("id") Long id, @Param("endpoint") String endpoint);
}
