package com.dayflow.acesso.interno;

import java.util.Optional;
import java.time.Instant;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.repository.query.Param;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByEmail(String email);

    boolean existsByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Usuario u where u.id = :id")
    Optional<Usuario> buscarComTravaPorId(@Param("id") Long id);

    @Query(value = "select 1 from pg_advisory_xact_lock(hashtext(:email))", nativeQuery = true)
    Integer travarEmail(@Param("email") String email);

    @Modifying
    @Query("delete from Usuario u where u.emailConfirmadoEm is null and u.criadoEm < :limite "
            + "and not exists (select t from TokenEmail t where t.usuarioId = u.id "
            + "and t.finalidade = com.dayflow.acesso.interno.FinalidadeToken.CONFIRMACAO "
            + "and t.usadoEm is null and t.invalidadoEm is null and t.expiraEm > :agora)")
    int apagarNaoConfirmadosCriadosAntesDe(@Param("limite") Instant limite, @Param("agora") Instant agora);
}
