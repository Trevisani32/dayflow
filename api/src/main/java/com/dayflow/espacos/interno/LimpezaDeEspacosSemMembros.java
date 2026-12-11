package com.dayflow.espacos.interno;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class LimpezaDeEspacosSemMembros {
    private static final Logger LOGGER = LoggerFactory.getLogger(LimpezaDeEspacosSemMembros.class);
    private final EspacoRepository espacos;
    public LimpezaDeEspacosSemMembros(EspacoRepository espacos) { this.espacos = espacos; }
    @Scheduled(cron = "0 15 3 * * *", zone = "America/Sao_Paulo")
    @Transactional
    public void executar() {
        int apagados = espacos.apagarSemMembros();
        if (apagados > 0) LOGGER.info("Limpeza de espaços sem membros: {} apagados", apagados);
    }
}
