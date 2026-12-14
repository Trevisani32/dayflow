package com.dayflow.avisos.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.Set;

import com.dayflow.avisos.interno.dto.AvisoEncontradoResponse;
import com.dayflow.avisos.interno.dto.AvisoRequest;
import com.dayflow.avisos.interno.dto.AvisoResponse;
import com.dayflow.avisos.interno.dto.FixadoRequest;
import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.espacos.AcessoAoEspaco;
import com.dayflow.espacos.EspacoResumo;
import com.dayflow.espacos.EspacosDoUsuario;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeAvisos {

    private static final int MAXIMO_DE_VIGENTES = 200;

    private final AvisoRepository avisos;
    private final EspacosDoUsuario espacos;
    private final AcessoAoEspaco acesso;
    private final Clock clock;

    public ServicoDeAvisos(AvisoRepository avisos, EspacosDoUsuario espacos, AcessoAoEspaco acesso, Clock clock) {
        this.avisos = avisos;
        this.espacos = espacos;
        this.acesso = acesso;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<AvisoResponse> quadro(Long usuarioId, List<Long> pedidos) {
        validarEspacos(pedidos);
        Set<Long> ids = espacos.filtro(usuarioId, pedidos);
        return avisos.doQuadro(ids, hoje()).stream().map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public List<AvisoEncontradoResponse> buscar(Long usuarioId, String termo) {
        String limpo = TextoComparavel.limparEspacos(termo == null ? "" : termo);
        if (limpo.isEmpty()) {
            return List.of();
        }
        if (limpo.length() > 100) {
            throw new CampoInvalidoException("termo", "Use no máximo 100 caracteres.");
        }
        List<Long> ativos = espacos.ativos(usuarioId).stream().map(EspacoResumo::id).toList();
        if (ativos.isEmpty()) {
            return List.of();
        }
        LocalDate hoje = hoje();
        String padrao = "%" + escapar(TextoComparavel.chave(limpo)) + "%";
        return avisos.buscar(ativos, padrao, hoje, PageRequest.of(0, 8)).stream()
                .map(aviso -> new AvisoEncontradoResponse(aviso.getId(), aviso.getEspacoId(), aviso.getTexto(),
                        !aviso.vigenteEm(hoje))).toList();
    }

    @Transactional(readOnly = true)
    public AvisoResponse obter(Long usuarioId, Long id) {
        return resposta(doUsuarioPorId(id, espacos.filtro(usuarioId, List.of())));
    }

    @Transactional
    public AvisoResponse criar(Long usuarioId, AvisoRequest pedido) {
        String texto = normalizarTexto(pedido.texto());
        validarAno(pedido.validade());
        if (pedido.validade() != null && pedido.validade().isBefore(hoje())) {
            throw new CampoInvalidoException("validade", "Escolha hoje ou uma data futura.");
        }
        avisos.travar(usuarioId);
        acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
        exigirLimite(pedido.espacoId());
        return resposta(avisos.save(new Aviso(pedido.espacoId(), usuarioId, texto, pedido.cor(), pedido.fixado(),
                pedido.validade(), agora())));
    }

    @Transactional
    public AvisoResponse editar(Long usuarioId, Long id, AvisoRequest pedido) {
        String texto = normalizarTexto(pedido.texto());
        validarAno(pedido.validade());
        Aviso aviso = paraAlterar(usuarioId, id);
        if (pedido.validade() != null && pedido.validade().isBefore(hoje())
                && !pedido.validade().equals(aviso.getValidade())) {
            throw new CampoInvalidoException("validade", "Escolha hoje ou uma data futura.");
        }
        boolean trocaEspaco = !aviso.getEspacoId().equals(pedido.espacoId());
        if (trocaEspaco) {
            acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
        }
        boolean ficaVigente = pedido.validade() == null || !pedido.validade().isBefore(hoje());
        if (ficaVigente && (trocaEspaco || !aviso.vigenteEm(hoje()))) {
            exigirLimite(pedido.espacoId());
        }
        aviso.alterar(pedido.espacoId(), texto, pedido.cor(), pedido.fixado(), pedido.validade(), agora());
        return resposta(aviso);
    }

    @Transactional
    public AvisoResponse fixar(Long usuarioId, Long id, FixadoRequest pedido) {
        Aviso aviso = paraAlterar(usuarioId, id);
        aviso.fixar(pedido.fixado(), agora());
        return resposta(aviso);
    }

    @Transactional
    public void excluir(Long usuarioId, Long id) {
        avisos.delete(paraAlterar(usuarioId, id));
    }

    private Aviso paraAlterar(Long usuarioId, Long id) {
        avisos.travar(usuarioId);
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        Aviso aviso = doUsuarioPorId(id, todos);
        acesso.exigirParaGravar(usuarioId, aviso.getEspacoId(), "espacoId");
        return aviso;
    }

    private Aviso doUsuarioPorId(Long id, Collection<Long> todos) {
        return avisos.doUsuarioPorId(id, todos)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Aviso não encontrado."));
    }

    private String normalizarTexto(String textoBruto) {
        String texto = TextoComparavel.limparEspacos(textoBruto == null ? "" : textoBruto);
        if (texto.isEmpty()) {
            throw new CampoInvalidoException("texto", "Escreva o recado.");
        }
        return texto;
    }

    private void validarAno(LocalDate validade) {
        if (validade == null) {
            return;
        }
        if (validade.getYear() < 2000 || validade.getYear() > 2100) {
            throw new CampoInvalidoException("validade", "Escolha uma data entre 2000 e 2100.");
        }
    }

    private void exigirLimite(Long espacoId) {
        if (avisos.vigentesNoEspaco(espacoId, hoje()) >= MAXIMO_DE_VIGENTES) {
            throw new RegraDeNegocioException("Esse espaço já tem 200 avisos no quadro. Exclua alguns antes.",
                    "LIMITE_DE_AVISOS");
        }
    }

    private void validarEspacos(List<Long> pedidos) {
        if (pedidos == null || pedidos.isEmpty() || pedidos.stream().anyMatch(java.util.Objects::isNull)) {
            throw new CampoInvalidoException("espacos", "Escolha ao menos um espaço.");
        }
    }

    private String escapar(String texto) {
        return texto.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }

    private LocalDate hoje() {
        return LocalDate.now(clock);
    }

    private Instant agora() {
        return Instant.now(clock).truncatedTo(ChronoUnit.MICROS);
    }

    private AvisoResponse resposta(Aviso aviso) {
        return new AvisoResponse(aviso.getId(), aviso.getEspacoId(), aviso.getTexto(), aviso.getCor(), aviso.isFixado(),
                aviso.getValidade(), aviso.getCriadoEm(), aviso.getAtualizadoEm());
    }
}
