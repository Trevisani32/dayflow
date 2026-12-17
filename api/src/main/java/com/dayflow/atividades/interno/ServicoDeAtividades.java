package com.dayflow.atividades.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.OptionalLong;
import java.util.Set;

import com.dayflow.atividades.interno.dto.AtividadeEncontradaResponse;
import com.dayflow.atividades.interno.dto.AtividadeRequest;
import com.dayflow.atividades.interno.dto.AtividadeResponse;
import com.dayflow.atividades.interno.dto.AtividadeConcluidaResponse;
import com.dayflow.atividades.interno.dto.EspacoDaAtividadeRequest;
import com.dayflow.atividades.interno.dto.ItemRequest;
import com.dayflow.atividades.interno.dto.ItemResponse;
import com.dayflow.atividades.interno.dto.MarcacaoDoItemRequest;
import com.dayflow.atividades.interno.dto.MoverRequest;
import com.dayflow.atividades.interno.dto.NovaAtividadeRequest;
import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.espacos.AcessoAoEspaco;
import com.dayflow.espacos.EspacoResumo;
import com.dayflow.espacos.EspacosDoUsuario;
import org.springframework.data.domain.PageRequest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeAtividades {

    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm");
    private final AtividadeRepository atividades;
    private final EspacosDoUsuario espacos;
    private final AcessoAoEspaco acesso;
    private final Clock clock;
    private final ApplicationEventPublisher eventos;

    public ServicoDeAtividades(AtividadeRepository atividades, EspacosDoUsuario espacos,
                               AcessoAoEspaco acesso, Clock clock, ApplicationEventPublisher eventos) {
        this.atividades = atividades;
        this.espacos = espacos;
        this.acesso = acesso;
        this.clock = clock;
        this.eventos = eventos;
    }

    @Transactional(readOnly = true)
    public List<AtividadeResponse> quadro(Long usuarioId, List<Long> pedidos) {
        validarEspacos(pedidos);
        Set<Long> ids = espacos.filtro(usuarioId, pedidos);
        Instant limite = LocalDate.now(clock).minusDays(30).atStartOfDay(clock.getZone()).toInstant();
        return atividades.doQuadro(ids, ColunaDaAtividade.FEITO, limite).stream().map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public List<AtividadeConcluidaResponse> concluidas(Long usuarioId, List<Long> pedidos, LocalDate de, LocalDate ate) {
        validarEspacos(pedidos);
        validarPeriodo(de, ate);
        Set<Long> ids = espacos.filtro(usuarioId, pedidos);
        Instant desde = de.atStartOfDay(clock.getZone()).toInstant();
        Instant fimExclusivo = ate.plusDays(1).atStartOfDay(clock.getZone()).toInstant();
        List<Atividade> encontradas = atividades.concluidasNoPeriodo(ids, ColunaDaAtividade.FEITO, desde,
                fimExclusivo, PageRequest.of(0, 3001));
        if (encontradas.size() > 3000) {
            throw new RegraDeNegocioException("Este período tem dados demais para mostrar. Escolha menos espaços.",
                    "PERIODO_CHEIO");
        }
        return encontradas.stream().map(atividade -> new AtividadeConcluidaResponse(atividade.getId(),
                atividade.getEspacoId(), atividade.getTitulo(), atividade.getPrazo(), atividade.getEtiquetas(),
                atividade.getIniciadaEm(), atividade.getConcluidaEm(), atividade.getCriadoEm())).toList();
    }

    @Transactional(readOnly = true)
    public List<AtividadeEncontradaResponse> buscar(Long usuarioId, String termo) {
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
        String padrao = "%" + escapar(TextoComparavel.chave(limpo)) + "%";
        return atividades.buscar(ativos, padrao, ColunaDaAtividade.FEITO, PageRequest.of(0, 8)).stream()
                .map(atividade -> new AtividadeEncontradaResponse(atividade.getId(), atividade.getEspacoId(),
                        atividade.getTitulo(), atividade.getColuna()))
                .toList();
    }

    @Transactional(readOnly = true)
    public AtividadeResponse obter(Long usuarioId, Long id) {
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        return resposta(doUsuarioPorId(id, todos));
    }

    @Transactional
    public AtividadeResponse criar(Long usuarioId, NovaAtividadeRequest pedido) {
        DadosNormalizados dados = normalizar(pedido.titulo(), pedido.descricao(), pedido.prazo(), pedido.prazoHora(),
                pedido.etiquetas(), pedido.prioridade() == null ? Prioridade.MEDIA : pedido.prioridade());
        atividades.travar(usuarioId);
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
        exigirLimiteDeAbertas(pedido.espacoId());
        long posicao = Posicoes.noFim(atividades.maiorPosicao(todos, ColunaDaAtividade.A_FAZER, 0L));
        Atividade atividade = atividades.save(new Atividade(pedido.espacoId(), usuarioId, dados.titulo(), dados.descricao(),
                dados.prazo(), dados.prazoHora(), dados.prioridade(), dados.etiquetas(), posicao, agora()));
        return resposta(atividade);
    }

    @Transactional
    public AtividadeResponse editar(Long usuarioId, Long id, AtividadeRequest pedido) {
        DadosNormalizados dados = normalizar(pedido.titulo(), pedido.descricao(), pedido.prazo(), pedido.prazoHora(),
                pedido.etiquetas(), pedido.prioridade());
        ParaAlterar alteracao = paraAlterar(usuarioId, id);
        alteracao.atividade().editar(dados.titulo(), dados.descricao(), dados.prazo(), dados.prazoHora(),
                dados.prioridade(), dados.etiquetas(), agora());
        return resposta(alteracao.atividade());
    }

    @Transactional
    public AtividadeResponse mover(Long usuarioId, Long id, MoverRequest pedido) {
        ParaAlterar alteracao = paraAlterar(usuarioId, id);
        Atividade atividade = alteracao.atividade();
        if (id.equals(pedido.antesDe())) {
            return resposta(atividade);
        }

        long novaPosicao;
        if (pedido.antesDe() == null) {
            novaPosicao = Posicoes.noFim(atividades.maiorPosicao(alteracao.todos(), pedido.coluna(), atividade.getId()));
        } else {
            Atividade referencia = atividades.doUsuarioPorId(pedido.antesDe(), alteracao.todos()).orElseThrow(
                    () -> regra("Atividade de referência não encontrada.", "REFERENCIA_INVALIDA", "campo", "antesDe"));
            if (referencia.getColuna() != pedido.coluna()) {
                throw new RegraDeNegocioException("O quadro mudou em outra aba ou aparelho. Atualizamos para você.",
                        "QUADRO_DESATUALIZADO");
            }
            OptionalLong entre = Posicoes.antesDe(atividades.posicaoAnterior(alteracao.todos(), pedido.coluna(),
                    referencia.getPosicao(), referencia.getId(), atividade.getId()), referencia.getPosicao());
            if (entre.isEmpty()) {
                atividades.renumerar(alteracao.todos(), pedido.coluna().name(), Posicoes.INTERVALO);
                atividade = doUsuarioPorId(id, alteracao.todos());
                referencia = atividades.doUsuarioPorId(pedido.antesDe(), alteracao.todos()).orElseThrow(
                        () -> regra("Atividade de referência não encontrada.", "REFERENCIA_INVALIDA", "campo", "antesDe"));
                entre = Posicoes.antesDe(atividades.posicaoAnterior(alteracao.todos(), pedido.coluna(),
                        referencia.getPosicao(), referencia.getId(), atividade.getId()), referencia.getPosicao());
            }
            novaPosicao = entre.orElseThrow();
        }
        atividade.moverPara(pedido.coluna(), novaPosicao, agora());
        return resposta(atividade);
    }

    @Transactional
    public AtividadeResponse trocarEspaco(Long usuarioId, Long id, EspacoDaAtividadeRequest pedido) {
        ParaAlterar alteracao = paraAlterar(usuarioId, id);
        Atividade atividade = alteracao.atividade();
        if (atividade.getEspacoId().equals(pedido.espacoId())) {
            return resposta(atividade);
        }
        acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
        if (atividade.getColuna() != ColunaDaAtividade.FEITO) {
            exigirLimiteDeAbertas(pedido.espacoId());
        }
        Long origem = atividade.getEspacoId();
        atividade.trocarEspaco(pedido.espacoId(), agora());
        eventos.publishEvent(new com.dayflow.atividades.AtividadeMudouDeEspaco(usuarioId, id, origem, pedido.espacoId()));
        return resposta(atividade);
    }

    @Transactional
    public void excluir(Long usuarioId, Long id) {
        Atividade atividade = paraAlterar(usuarioId, id).atividade();
        eventos.publishEvent(new com.dayflow.atividades.AtividadeSeraExcluida(usuarioId, id));
        atividades.delete(atividade);
    }

    @Transactional
    public AtividadeResponse adicionarItem(Long usuarioId, Long id, ItemRequest pedido) {
        String texto = TextoComparavel.limparEspacos(pedido.texto() == null ? "" : pedido.texto());
        if (texto.isEmpty()) {
            throw new CampoInvalidoException("texto", "Escreva o item.");
        }
        ParaAlterar alteracao = paraAlterar(usuarioId, id);
        if (alteracao.atividade().quantidadeDeItens() >= 100) {
            throw new RegraDeNegocioException("A checklist pode ter no máximo 100 itens.", "LIMITE_DE_ITENS");
        }
        alteracao.atividade().adicionarItem(texto, agora());
        atividades.flush();
        return resposta(alteracao.atividade());
    }

    @Transactional
    public AtividadeResponse marcarItem(Long usuarioId, Long id, Long itemId, MarcacaoDoItemRequest pedido) {
        ParaAlterar alteracao = paraAlterar(usuarioId, id);
        alteracao.atividade().marcarItem(itemId, pedido.feito(), agora());
        return resposta(alteracao.atividade());
    }

    @Transactional
    public AtividadeResponse removerItem(Long usuarioId, Long id, Long itemId) {
        ParaAlterar alteracao = paraAlterar(usuarioId, id);
        alteracao.atividade().removerItem(itemId, agora());
        return resposta(alteracao.atividade());
    }

    private ParaAlterar paraAlterar(Long usuarioId, Long id) {
        atividades.travar(usuarioId);
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        Atividade atividade = doUsuarioPorId(id, todos);
        acesso.exigirParaGravar(usuarioId, atividade.getEspacoId(), "espacoId");
        return new ParaAlterar(atividade, todos);
    }

    private Atividade doUsuarioPorId(Long id, Collection<Long> todos) {
        return atividades.doUsuarioPorId(id, todos)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Atividade não encontrada."));
    }

    private DadosNormalizados normalizar(String tituloBruto, String descricaoBruta, LocalDate prazo, String prazoHora,
                                         List<String> etiquetas, Prioridade prioridade) {
        String titulo = TextoComparavel.limparEspacos(tituloBruto == null ? "" : tituloBruto);
        if (titulo.isEmpty()) {
            throw new CampoInvalidoException("titulo", "Dê um título à atividade.");
        }
        String descricao = descricaoBruta == null ? null : descricaoBruta.strip();
        if (descricao != null && descricao.isEmpty()) {
            descricao = null;
        }
        if (prazo != null && (prazo.getYear() < 2000 || prazo.getYear() > 2100)) {
            throw new CampoInvalidoException("prazo", "Escolha uma data entre 2000 e 2100.");
        }
        if (prazoHora != null && prazo == null) {
            throw new CampoInvalidoException("prazoHora", "Escolha a data do prazo antes da hora.");
        }
        return new DadosNormalizados(titulo, descricao, prazo,
                prazoHora == null ? null : LocalTime.parse(prazoHora), prioridade, Etiquetas.normalizar(etiquetas));
    }

    private void validarEspacos(List<Long> pedidos) {
        if (pedidos == null || pedidos.isEmpty() || pedidos.stream().anyMatch(java.util.Objects::isNull)) {
            throw new CampoInvalidoException("espacos", "Escolha ao menos um espaço.");
        }
    }

    private void validarPeriodo(LocalDate de, LocalDate ate) {
        if (de == null) {
            throw new CampoInvalidoException("de", "Escolha o começo do período.");
        }
        if (ate == null) {
            throw new CampoInvalidoException("ate", "Escolha o fim do período.");
        }
        validarAno(de, "de");
        validarAno(ate, "ate");
        if (ate.isBefore(de)) {
            throw new CampoInvalidoException("ate", "O fim do período não pode ser antes do começo.");
        }
        if (ChronoUnit.DAYS.between(de, ate) + 1 > 84) {
            throw new CampoInvalidoException("ate", "Escolha um período de até 84 dias.");
        }
    }

    private void validarAno(LocalDate data, String campo) {
        if (data.getYear() < 2000 || data.getYear() > 2100) {
            throw new CampoInvalidoException(campo, "Escolha uma data entre 2000 e 2100.");
        }
    }

    private void exigirLimiteDeAbertas(Long espacoId) {
        if (atividades.abertasNoEspaco(espacoId, ColunaDaAtividade.FEITO) >= 500) {
            throw new RegraDeNegocioException("Esse espaço já tem 500 atividades abertas. Conclua ou exclua algumas antes.",
                    "LIMITE_DE_ATIVIDADES");
        }
    }

    private String escapar(String texto) {
        return texto.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }

    private Instant agora() {
        return Instant.now(clock).truncatedTo(ChronoUnit.MICROS);
    }

    private AtividadeResponse resposta(Atividade atividade) {
        return new AtividadeResponse(atividade.getId(), atividade.getEspacoId(), atividade.getTitulo(),
                atividade.getDescricao(), atividade.getPrazo(),
                atividade.getPrazoHora() == null ? null : HORA.format(atividade.getPrazoHora()), atividade.getPrioridade(),
                atividade.getColuna(), atividade.getEtiquetas(), atividade.getItens().stream()
                        .map(item -> new ItemResponse(item.getId(), item.getTexto(), item.isFeito())).toList(),
                atividade.getIniciadaEm(), atividade.getConcluidaEm(), atividade.getCriadoEm(), atividade.getAtualizadoEm());
    }

    private RegraDeNegocioException regra(String mensagem, String codigo, String propriedade, Object valor) {
        return new RegraDeNegocioException(mensagem, codigo).com(propriedade, valor);
    }

    private record DadosNormalizados(String titulo, String descricao, LocalDate prazo, LocalTime prazoHora,
                                     Prioridade prioridade, List<String> etiquetas) {
    }

    private record ParaAlterar(Atividade atividade, Set<Long> todos) {
    }
}
