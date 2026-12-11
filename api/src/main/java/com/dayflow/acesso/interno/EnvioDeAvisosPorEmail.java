package com.dayflow.acesso.interno;

import com.dayflow.compartilhado.email.EnvioDeEmail;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
public class EnvioDeAvisosPorEmail {
    private final UsuarioRepository usuarios; private final ModelosDeEmail modelos; private final EnvioDeEmail envio;
    public EnvioDeAvisosPorEmail(UsuarioRepository usuarios, ModelosDeEmail modelos, EnvioDeEmail envio) { this.usuarios = usuarios; this.modelos = modelos; this.envio = envio; }
    @ApplicationModuleListener public void tentativaDeCadastro(TentativaDeCadastroComEmailExistente evento) { usuarios.findById(evento.usuarioId()).ifPresent(usuario -> envio.enviar(modelos.tentativaDeCadastro(usuario.getEmail(), usuario.getNome()))); }
}
