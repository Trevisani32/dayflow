package com.dayflow.lembretes.interno;

import java.util.Optional;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface PreferenciasRepository extends Repository<Preferencias, Long> {
    @Query("select p from Preferencias p where p.usuarioId = :usuarioId")
    Optional<Preferencias> daPessoa(@Param("usuarioId") Long usuarioId);
    Preferencias save(Preferencias preferencias);
}
