package com.dayflow.acesso.interno;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class UsuarioInicialSeeder implements ApplicationRunner {

    private static final Logger LOGGER = LoggerFactory.getLogger(UsuarioInicialSeeder.class);
    private final PropriedadesAcesso propriedades;
    private final UsuarioRepository usuarios;
    private final UsuarioService usuarioService;

    public UsuarioInicialSeeder(PropriedadesAcesso propriedades, UsuarioRepository usuarios, UsuarioService usuarioService) {
        this.propriedades = propriedades;
        this.usuarios = usuarios;
        this.usuarioService = usuarioService;
    }

    @Override
    public void run(ApplicationArguments args) {
        var inicial = propriedades.usuarioInicial();
        boolean temEmail = inicial.email() != null && !inicial.email().isBlank();
        boolean temSenha = inicial.senha() != null && !inicial.senha().isBlank();
        if (temEmail != temSenha) throw new IllegalStateException("Defina USUARIO_INICIAL_EMAIL e USUARIO_INICIAL_SENHA juntos");
        if (!temEmail) {
            if (usuarios.count() == 0) LOGGER.warn("Nenhuma conta: defina USUARIO_INICIAL_EMAIL e USUARIO_INICIAL_SENHA.");
            return;
        }
        if (usuarios.existsByEmail(UsuarioService.normalizarEmail(inicial.email()))) {
            LOGGER.info("Usuário inicial ignorado: o e-mail já tem conta.");
            return;
        }
        usuarioService.criar(inicial.nome(), inicial.email(), inicial.senha());
        LOGGER.info("Usuário inicial criado: {}", UsuarioService.normalizarEmail(inicial.email()));
    }
}
