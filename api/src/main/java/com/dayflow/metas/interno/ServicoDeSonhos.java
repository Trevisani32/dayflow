package com.dayflow.metas.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.espacos.AcessoAoEspaco;
import com.dayflow.espacos.EspacosDoUsuario;
import com.dayflow.metas.interno.dto.SonhoRequest;
import com.dayflow.metas.interno.dto.SonhoResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeSonhos {

    private static final int MAXIMO_DE_SONHOS = 50;
    private static final int MAXIMO_DE_METAS = 200;
    private final SonhoRepository sonhos;
    private final MetaRepository metas;
    private final EspacosDoUsuario espacos;
    private final AcessoAoEspaco acesso;
    private final Clock clock;

    public ServicoDeSonhos(SonhoRepository sonhos, MetaRepository metas, EspacosDoUsuario espacos,
                           AcessoAoEspaco acesso, Clock clock) {
        this.sonhos = sonhos;
        this.metas = metas;
        this.espacos = espacos;
        this.acesso = acesso;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<SonhoResponse> dosEspacos(Long usuarioId, List<Long> pedidos) {
        validarEspacos(pedidos);
        return sonhos.dosEspacos(espacos.filtro(usuarioId, pedidos)).stream().map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public SonhoResponse obter(Long usuarioId, Long id) {
        return resposta(doUsuarioPorId(id, espacos.filtro(usuarioId, List.of())));
    }

    @Transactional
    public SonhoResponse criar(Long usuarioId, SonhoRequest pedido) {
        String nome = normalizarNome(pedido.nome());
        String descricao = normalizarDescricao(pedido.descricao());
        metas.travar(usuarioId);
        acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
        exigirLimiteDeSonhos(pedido.espacoId());
        Sonho sonho = sonhos.save(new Sonho(pedido.espacoId(), usuarioId, nome, descricao, pedido.ilustracao(), agora()));
        sonhos.flush();
        return resposta(sonho);
    }

    @Transactional
    public SonhoResponse editar(Long usuarioId, Long id, SonhoRequest pedido) {
        String nome = normalizarNome(pedido.nome());
        String descricao = normalizarDescricao(pedido.descricao());
        Sonho sonho = paraAlterar(usuarioId, id);
        if (!sonho.getEspacoId().equals(pedido.espacoId())) {
            acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
            exigirLimiteDeSonhos(pedido.espacoId());
            long vao = metas.doSonho(id);
            if (metas.noEspaco(pedido.espacoId()) + vao > MAXIMO_DE_METAS) {
                throw limiteDeMetas();
            }
            metas.moverDoSonho(id, pedido.espacoId(), agora());
            sonho = doUsuarioPorId(id, espacos.filtro(usuarioId, List.of()));
        }
        sonho.alterar(pedido.espacoId(), nome, descricao, pedido.ilustracao(), agora());
        sonhos.flush();
        return resposta(sonho);
    }

    @Transactional
    public void excluir(Long usuarioId, Long id) {
        sonhos.delete(paraAlterar(usuarioId, id));
    }

    private Sonho paraAlterar(Long usuarioId, Long id) {
        metas.travar(usuarioId);
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        Sonho sonho = doUsuarioPorId(id, todos);
        acesso.exigirParaGravar(usuarioId, sonho.getEspacoId(), "espacoId");
        return sonho;
    }

    private Sonho doUsuarioPorId(Long id, Collection<Long> espacos) {
        return sonhos.doUsuarioPorId(id, espacos)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Sonho não encontrado."));
    }

    private String normalizarNome(String bruto) {
        String nome = TextoComparavel.limparEspacos(bruto == null ? "" : bruto);
        if (nome.isEmpty()) throw new CampoInvalidoException("nome", "Dê um nome ao sonho.");
        return nome;
    }

    private String normalizarDescricao(String bruto) {
        String descricao = TextoComparavel.limparEspacos(bruto == null ? "" : bruto);
        return descricao.isEmpty() ? null : descricao;
    }

    private void validarEspacos(List<Long> pedidos) {
        if (pedidos == null || pedidos.isEmpty() || pedidos.stream().anyMatch(java.util.Objects::isNull)) {
            throw new CampoInvalidoException("espacos", "Escolha ao menos um espaço.");
        }
    }

    private void exigirLimiteDeSonhos(Long espacoId) {
        if (sonhos.noEspaco(espacoId) >= MAXIMO_DE_SONHOS) {
            throw new RegraDeNegocioException("Esse espaço já tem 50 sonhos. Exclua algum antes.", "LIMITE_DE_SONHOS");
        }
    }

    private RegraDeNegocioException limiteDeMetas() {
        return new RegraDeNegocioException("Esse espaço já tem 200 metas. Exclua algumas antes.", "LIMITE_DE_METAS");
    }

    private Instant agora() { return Instant.now(clock).truncatedTo(ChronoUnit.MICROS); }

    private SonhoResponse resposta(Sonho sonho) {
        return new SonhoResponse(sonho.getId(), sonho.getEspacoId(), sonho.getNome(), sonho.getDescricao(),
                sonho.getIlustracao(), sonho.getCriadoEm(), sonho.getAtualizadoEm());
    }
}
