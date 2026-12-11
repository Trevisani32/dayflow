package com.dayflow.aparencia.interno;

import java.util.Optional;

import org.springframework.data.repository.Repository;

interface AparenciaRepository extends Repository<Aparencia, Long> {
    Optional<Aparencia> findByUsuarioId(Long usuarioId);
    Aparencia save(Aparencia aparencia);
}
