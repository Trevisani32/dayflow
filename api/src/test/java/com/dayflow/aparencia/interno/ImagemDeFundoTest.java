package com.dayflow.aparencia.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.suporte.ImagensDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ImagemDeFundoTest {

    @Test
    void aceitaJpegComMaiorLadoDeAte1920Px() {
        AparenciaRepository aparencias = mock(AparenciaRepository.class);
        ImagemDeFundoRepository imagens = mock(ImagemDeFundoRepository.class);
        when(aparencias.findByUsuarioId(1L)).thenReturn(Optional.empty());
        when(imagens.findByUsuarioId(1L)).thenReturn(Optional.empty());
        when(imagens.save(any(ImagemDeFundo.class))).thenAnswer(invocacao -> invocacao.getArgument(0));
        when(aparencias.save(any(Aparencia.class))).thenAnswer(invocacao -> invocacao.getArgument(0));
        ServicoDeAparencia servico = new ServicoDeAparencia(aparencias, imagens,
                Clock.fixed(Instant.parse("2026-12-09T15:00:00Z"), ZoneOffset.UTC));

        var resposta = servico.enviarImagem(1L, arquivo("fundo.jpg", "image/jpeg", ImagensDeTeste.jpeg(1920, 1080)));

        assertThat(resposta.fundo()).isEqualTo("imagem");
        assertThat(resposta.imagem().largura()).isEqualTo(1920);
        assertThat(resposta.imagem().altura()).isEqualTo(1080);
    }

    @Test
    void recusaPng() {
        assertArquivoInvalido(ImagensDeTeste.png(), "A imagem precisa ser JPEG.");
    }

    @Test
    void recusaBytesQueComecamComoJpegMasEstaoQuebrados() {
        assertArquivoInvalido(new byte[] {(byte) 0xff, (byte) 0xd8, (byte) 0xff, 0x00}, "Não deu para abrir essa imagem.");
    }

    @Test
    void recusaImagemComMaiorLadoAcimaDe1920Px() {
        assertArquivoInvalido(ImagensDeTeste.jpeg(2000, 100), "A imagem pode ter no máximo 1920 px no maior lado.");
    }

    private void assertArquivoInvalido(byte[] bytes, String mensagem) {
        ServicoDeAparencia servico = new ServicoDeAparencia(mock(AparenciaRepository.class), mock(ImagemDeFundoRepository.class), Clock.systemUTC());
        assertThatThrownBy(() -> servico.enviarImagem(1L, arquivo("fundo.jpg", "image/jpeg", bytes)))
                .isInstanceOf(CampoInvalidoException.class).hasMessage(mensagem);
    }

    private MockMultipartFile arquivo(String nome, String contentType, byte[] bytes) {
        return new MockMultipartFile("arquivo", nome, contentType, bytes);
    }
}
