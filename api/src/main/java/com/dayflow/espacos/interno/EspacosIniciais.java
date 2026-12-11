package com.dayflow.espacos.interno;

import com.dayflow.acesso.UsuarioCriado;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class EspacosIniciais {

    private final ServicoDeEspacos espacos;

    public EspacosIniciais(ServicoDeEspacos espacos) { this.espacos = espacos; }

    @EventListener
    @Transactional(propagation = Propagation.MANDATORY)
    public void criar(UsuarioCriado evento) { espacos.criarIniciais(evento.usuarioId()); }
}
