package com.dayflow.acesso.interno;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AutenticacaoServiceTest {

    private static final Instant AGORA = Instant.parse("2026-12-09T15:00:00Z");

    @Mock private UsuarioRepository usuarioRepository;
    @Mock private TokenRenovacaoRepository tokenRenovacaoRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private TokenAcessoService tokenAcessoService;
    @Mock private LimitesDaConta limites;

    private AutenticacaoService service;

    @BeforeEach
    void prepara() {
        when(passwordEncoder.encode(anyString())).thenReturn("hash-ficticio");
        service = new AutenticacaoService(usuarioRepository, tokenRenovacaoRepository, passwordEncoder,
                tokenAcessoService, Clock.fixed(AGORA, ZoneOffset.UTC), propriedades(), limites);
    }

    @Test
    void usaHashFicticioParaEmailInexistenteENormalizaEmail() {
        when(usuarioRepository.findByEmail("ausente@teste.local")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.entrar("  AUSENTE@TESTE.LOCAL ", "senha", "127.0.0.1"))
                .isInstanceOf(CredenciaisInvalidasException.class);

        verify(usuarioRepository).findByEmail("ausente@teste.local");
        verify(passwordEncoder).matches(eq("senha"), anyString());
        verify(limites, never()).devolverEntrar("127.0.0.1", "ausente@teste.local");
    }

    @Test
    void contaNaoConfirmadaComSenhaCertaLancaEmailNaoConfirmado() {
        Usuario usuario = org.mockito.Mockito.mock(Usuario.class);
        when(usuario.getSenhaHash()).thenReturn("hash");
        when(usuarioRepository.findByEmail("dev@teste.local")).thenReturn(Optional.of(usuario));
        when(passwordEncoder.matches("senha", "hash")).thenReturn(true);
        when(usuario.emailConfirmado()).thenReturn(false);

        assertThatThrownBy(() -> service.entrar("dev@teste.local", "senha", "127.0.0.1"))
                .isInstanceOf(EmailNaoConfirmadoException.class);

        verify(limites).devolverEntrar("127.0.0.1", "dev@teste.local");
        verify(tokenAcessoService, never()).emitir(1L);
    }

    @Test
    void rotacionaTokenComTrava() {
        TokenRenovacao antigo = spy(new TokenRenovacao(1L, "hash", AGORA.plus(Duration.ofDays(1)), AGORA));
        TokenRenovacao novo = org.mockito.Mockito.mock(TokenRenovacao.class);
        when(novo.getId()).thenReturn(2L);
        Usuario usuario = usuario(1L, false);
        when(tokenRenovacaoRepository.buscarComTravaPorHash(anyString())).thenReturn(Optional.of(antigo));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(usuario));
        when(tokenRenovacaoRepository.save(any(TokenRenovacao.class))).thenReturn(novo);
        when(tokenAcessoService.emitir(1L)).thenReturn(new TokenAcessoEmitido("jwt", AGORA.plus(Duration.ofMinutes(15))));

        service.renovar("token");

        verify(tokenRenovacaoRepository).buscarComTravaPorHash(AutenticacaoService.hash("token"));
        verify(tokenRenovacaoRepository, never()).findByTokenHash(anyString());
        verify(antigo).rotacionar(AGORA, 2L);
    }

    @Test
    void reusoRevogaTodasAsSessoes() {
        TokenRenovacao antigo = new TokenRenovacao(1L, "hash", AGORA.plus(Duration.ofDays(1)), AGORA);
        antigo.rotacionar(AGORA.minusSeconds(1), 2L);
        when(tokenRenovacaoRepository.buscarComTravaPorHash(anyString())).thenReturn(Optional.of(antigo));

        assertThatThrownBy(() -> service.renovar("token")).isInstanceOf(SessaoInvalidaException.class);

        verify(tokenRenovacaoRepository).revogarTodosDoUsuario(1L, AGORA);
    }

    @Test
    void tokenRevogadoExpiradoAusenteOuInexistenteEInvalido() {
        TokenRenovacao revogado = new TokenRenovacao(1L, "hash", AGORA.plus(Duration.ofDays(1)), AGORA);
        revogado.revogar(AGORA.minusSeconds(1));
        when(tokenRenovacaoRepository.buscarComTravaPorHash(anyString())).thenReturn(Optional.of(revogado));

        assertThatThrownBy(() -> service.renovar("token")).isInstanceOf(SessaoInvalidaException.class);
        verify(tokenRenovacaoRepository, never()).revogarTodosDoUsuario(any(), any());

        TokenRenovacao expirado = new TokenRenovacao(1L, "hash", AGORA, AGORA);
        when(tokenRenovacaoRepository.buscarComTravaPorHash(anyString())).thenReturn(Optional.of(expirado));
        assertThatThrownBy(() -> service.renovar("expirado")).isInstanceOf(SessaoInvalidaException.class);
        assertThatThrownBy(() -> service.renovar(null)).isInstanceOf(SessaoInvalidaException.class);
        when(tokenRenovacaoRepository.buscarComTravaPorHash(anyString())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.renovar("inexistente")).isInstanceOf(SessaoInvalidaException.class);
    }

    private PropriedadesAcesso propriedades() {
        return new PropriedadesAcesso(
                new PropriedadesAcesso.PropriedadesJwt("segredo-de-teste-com-mais-de-trinta-e-dois-bytes", Duration.ofMinutes(15)),
                new PropriedadesAcesso.PropriedadesRenovacao(Duration.ofDays(30), true),
                new PropriedadesAcesso.PropriedadesUsuarioInicial("", "", ""));
    }

    private Usuario usuario(Long id, boolean ignorado) {
        Usuario usuario = org.mockito.Mockito.mock(Usuario.class);
        when(usuario.getId()).thenReturn(id);
        when(usuario.getNome()).thenReturn("Teste");
        when(usuario.getEmail()).thenReturn("teste@teste.local");
        return usuario;
    }
}
