package com.dayflow.aparencia.interno;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import com.dayflow.aparencia.interno.dto.AparenciaRequest;
import com.dayflow.aparencia.interno.dto.AparenciaResponse;
import com.dayflow.aparencia.interno.dto.ImagemResponse;
import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ServicoDeAparencia {

    private static final Pattern COR = Pattern.compile("^#[0-9a-fA-F]{6}$");
    private static final Set<String> TEMAS = Set.of("claro", "escuro", "automatico");
    private static final Set<String> FONTES = Set.of("jakarta", "outfit", "dm", "nunito", "grotesk", "fraunces");
    private static final Set<String> CANTOS = Set.of("retos", "suaves", "redondos");
    private static final Set<String> FUNDOS = Set.of("liso", "aurora", "pontilhado", "imagem");
    private static final long TAMANHO_MAXIMO = 2_097_152L;

    private final AparenciaRepository aparencias;
    private final ImagemDeFundoRepository imagens;
    private final Clock clock;

    public ServicoDeAparencia(AparenciaRepository aparencias, ImagemDeFundoRepository imagens, Clock clock) {
        this.aparencias = aparencias;
        this.imagens = imagens;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public AparenciaResponse obter(Long usuarioId) {
        Aparencia aparencia = aparencias.findByUsuarioId(usuarioId).orElseGet(() -> new Aparencia(usuarioId, Instant.now(clock)));
        return resposta(aparencia, imagens.findByUsuarioId(usuarioId).orElse(null));
    }

    @Transactional
    public AparenciaResponse alterar(Long usuarioId, AparenciaRequest request) {
        String tema = opcao(request.tema(), TEMAS, "tema", "Tema inválido.");
        String destaque = cor(request.destaque());
        String fonte = opcao(request.fonte(), FONTES, "fonte", "Fonte inválida.");
        String cantos = opcao(request.cantos(), CANTOS, "cantos", "Opção de cantos inválida.");
        String fundo = opcao(request.fundo(), FUNDOS, "fundo", "Fundo inválido.");
        short veu = veu(request.veu());
        ImagemDeFundo imagem = imagens.findByUsuarioId(usuarioId).orElse(null);
        if ("imagem".equals(fundo) && imagem == null) {
            throw new RegraDeNegocioException("Envie uma imagem antes de usá-la como fundo.", "SEM_IMAGEM");
        }
        Instant agora = Instant.now(clock);
        Aparencia aparencia = aparencias.findByUsuarioId(usuarioId).orElseGet(() -> new Aparencia(usuarioId, agora));
        aparencia.atualizar(tema, destaque, fonte, cantos, fundo, veu, agora);
        return resposta(aparencias.save(aparencia), imagem);
    }

    @Transactional
    public AparenciaResponse enviarImagem(Long usuarioId, MultipartFile arquivo) {
        if (arquivo == null || arquivo.isEmpty()) throw new CampoInvalidoException("arquivo", "Envie a imagem.");
        if (arquivo.getSize() > TAMANHO_MAXIMO) throw new MaxUploadSizeExceededException(TAMANHO_MAXIMO);
        byte[] bytes;
        try {
            bytes = arquivo.getBytes();
        } catch (IOException ex) {
            throw new CampoInvalidoException("arquivo", "Não deu para abrir essa imagem.");
        }
        if (!jpeg(bytes)) throw new CampoInvalidoException("arquivo", "A imagem precisa ser JPEG.");
        Medidas medidas = medidas(bytes);
        if (medidas.largura() > 1920 || medidas.altura() > 1920) {
            throw new CampoInvalidoException("arquivo", "A imagem pode ter no máximo 1920 px no maior lado.");
        }
        Instant agora = Instant.now(clock);
        UUID chave = UUID.randomUUID();
        ImagemDeFundo imagem = imagens.findByUsuarioId(usuarioId)
                .map(existente -> { existente.substituir(bytes, medidas.largura(), medidas.altura(), chave, agora); return existente; })
                .orElseGet(() -> new ImagemDeFundo(usuarioId, bytes, medidas.largura(), medidas.altura(), chave, agora));
        imagem = imagens.save(imagem);
        Aparencia aparencia = aparencias.findByUsuarioId(usuarioId).orElseGet(() -> new Aparencia(usuarioId, agora));
        aparencia.fundo("imagem", agora);
        aparencias.save(aparencia);
        return resposta(aparencia, imagem);
    }

    @Transactional(readOnly = true)
    public byte[] imagem(Long usuarioId, String chave) {
        try {
            return imagens.findByUsuarioIdAndChave(usuarioId, UUID.fromString(chave))
                    .map(ImagemDeFundo::conteudo).orElseThrow(this::imagemNaoEncontrada);
        } catch (IllegalArgumentException ex) {
            throw imagemNaoEncontrada();
        }
    }

    @Transactional
    public AparenciaResponse removerImagem(Long usuarioId) {
        Instant agora = Instant.now(clock);
        imagens.deleteByUsuarioId(usuarioId);
        Aparencia aparencia = aparencias.findByUsuarioId(usuarioId).orElseGet(() -> new Aparencia(usuarioId, agora));
        if ("imagem".equals(aparencia.fundo())) aparencia.fundo("aurora", agora);
        aparencias.save(aparencia);
        return resposta(aparencia, null);
    }

    private AparenciaResponse resposta(Aparencia aparencia, ImagemDeFundo imagem) {
        ImagemResponse respostaImagem = imagem == null ? null : new ImagemResponse(imagem.chave(), imagem.largura(), imagem.altura());
        return new AparenciaResponse(aparencia.tema(), aparencia.destaque(), aparencia.fonte(), aparencia.cantos(),
                aparencia.fundo(), aparencia.veu(), respostaImagem);
    }

    private String opcao(String valor, Set<String> opcoes, String campo, String mensagem) {
        if (valor == null || !opcoes.contains(valor)) throw new CampoInvalidoException(campo, mensagem);
        return valor;
    }

    private String cor(String valor) {
        if (valor == null || !COR.matcher(valor).matches()) throw new CampoInvalidoException("destaque", "Escolha uma cor válida.");
        return valor.toLowerCase(Locale.ROOT);
    }

    private short veu(Short valor) {
        if (valor == null || valor < 0 || valor > 85 || valor % 5 != 0) {
            throw new CampoInvalidoException("veu", "O véu vai de 0 a 85, de 5 em 5.");
        }
        return valor;
    }

    private boolean jpeg(byte[] bytes) {
        return bytes.length >= 3 && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8 && (bytes[2] & 0xff) == 0xff;
    }

    private Medidas medidas(byte[] bytes) {
        try (ImageInputStream entrada = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            var leitores = ImageIO.getImageReaders(entrada);
            if (!leitores.hasNext()) throw new IOException("sem leitor");
            ImageReader leitor = leitores.next();
            try {
                leitor.setInput(entrada, true, true);
                return new Medidas(leitor.getWidth(0), leitor.getHeight(0));
            } finally {
                leitor.dispose();
            }
        } catch (IOException | RuntimeException ex) {
            throw new CampoInvalidoException("arquivo", "Não deu para abrir essa imagem.");
        }
    }

    private RecursoNaoEncontradoException imagemNaoEncontrada() {
        return new RecursoNaoEncontradoException("Imagem não encontrada.");
    }

    private record Medidas(int largura, int altura) { }
}
