package com.dayflow.aparencia.interno;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.repository.Repository;

interface ImagemDeFundoRepository extends Repository<ImagemDeFundo, Long> {
    Optional<ImagemDeFundo> findByUsuarioId(Long usuarioId);
    Optional<ImagemDeFundo> findByUsuarioIdAndChave(Long usuarioId, UUID chave);
    ImagemDeFundo save(ImagemDeFundo imagem);
    void deleteByUsuarioId(Long usuarioId);
}
