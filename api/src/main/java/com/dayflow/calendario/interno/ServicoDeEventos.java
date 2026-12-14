package com.dayflow.calendario.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

import com.dayflow.calendario.interno.dto.EventoEncontradoResponse;
import com.dayflow.calendario.interno.dto.EventoRequest;
import com.dayflow.calendario.interno.dto.EventoResponse;
import com.dayflow.calendario.interno.dto.OcorrenciaResponse;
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
public class ServicoDeEventos {

    private static final int MAXIMO_POR_ESPACO = 1000;
    private static final int MAXIMO_DE_DIAS = 42;
    private static final int MAXIMO_DE_OCORRENCIAS = 3000;
    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm");

    private final EventoRepository eventos;
    private final EspacosDoUsuario espacos;
    private final AcessoAoEspaco acesso;
    private final Clock clock;

    public ServicoDeEventos(EventoRepository eventos, EspacosDoUsuario espacos, AcessoAoEspaco acesso,
                            Clock clock) {
        this.eventos = eventos;
        this.espacos = espacos;
        this.acesso = acesso;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<OcorrenciaResponse> periodo(Long usuarioId, List<Long> pedidos, LocalDate de, LocalDate ate) {
        validarEspacos(pedidos);
        validarPeriodo(de, ate);
        Set<Long> ids = espacos.filtro(usuarioId, pedidos);
        List<OcorrenciaResponse> ocorrencias = new ArrayList<>();
        for (Evento evento : eventos.doPeriodo(ids, de, ate)) {
            for (LocalDate data : Repeticoes.entre(evento.getData(), evento.getRepeticao(), evento.getRepeteAte(), de, ate)) {
                ocorrencias.add(ocorrencia(evento, data));
                if (ocorrencias.size() > MAXIMO_DE_OCORRENCIAS) {
                    throw new RegraDeNegocioException(
                            "Este período tem eventos demais para mostrar. Escolha menos espaços.", "PERIODO_CHEIO");
                }
            }
        }
        return ocorrencias.stream().sorted(Comparator.comparing(OcorrenciaResponse::data)
                .thenComparing(OcorrenciaResponse::inicio, Comparator.nullsFirst(Comparator.naturalOrder()))
                .thenComparing(OcorrenciaResponse::eventoId)).toList();
    }

    @Transactional(readOnly = true)
    public List<EventoEncontradoResponse> buscar(Long usuarioId, String termo) {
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
        LocalDate hoje = LocalDate.now(clock);
        String padrao = "%" + escapar(TextoComparavel.chave(limpo)) + "%";
        return eventos.buscar(ativos, padrao, PageRequest.of(0, 8)).stream()
                .map(evento -> new EventoEncontradoResponse(evento.getId(), evento.getEspacoId(), evento.getTitulo(),
                        Repeticoes.proximaDesde(evento.getData(), evento.getRepeticao(), evento.getRepeteAte(), hoje)
                                .orElse(evento.getData())))
                .toList();
    }

    @Transactional(readOnly = true)
    public EventoResponse obter(Long usuarioId, Long id) {
        return resposta(doUsuarioPorId(id, espacos.filtro(usuarioId, List.of())));
    }

    @Transactional
    public EventoResponse criar(Long usuarioId, EventoRequest pedido) {
        DadosDoEvento dados = normalizar(pedido);
        eventos.travar(usuarioId);
        acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
        exigirLimite(pedido.espacoId());
        return resposta(eventos.save(new Evento(pedido.espacoId(), usuarioId, dados, agora())));
    }

    @Transactional
    public EventoResponse editar(Long usuarioId, Long id, EventoRequest pedido) {
        DadosDoEvento dados = normalizar(pedido);
        Evento evento = paraAlterar(usuarioId, id);
        if (!evento.getEspacoId().equals(pedido.espacoId())) {
            acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
            exigirLimite(pedido.espacoId());
        }
        evento.alterar(pedido.espacoId(), dados, agora());
        return resposta(evento);
    }

    @Transactional
    public void excluir(Long usuarioId, Long id) {
        eventos.delete(paraAlterar(usuarioId, id));
    }

    private Evento paraAlterar(Long usuarioId, Long id) {
        eventos.travar(usuarioId);
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        Evento evento = doUsuarioPorId(id, todos);
        acesso.exigirParaGravar(usuarioId, evento.getEspacoId(), "espacoId");
        return evento;
    }

    private Evento doUsuarioPorId(Long id, Collection<Long> todos) {
        return eventos.doUsuarioPorId(id, todos)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Evento não encontrado."));
    }

    private DadosDoEvento normalizar(EventoRequest pedido) {
        String titulo = TextoComparavel.limparEspacos(pedido.titulo() == null ? "" : pedido.titulo());
        if (titulo.isEmpty()) {
            throw new CampoInvalidoException("titulo", "Dê um título ao evento.");
        }
        validarAno(pedido.data(), "data");

        LocalTime inicio = pedido.inicio() == null ? null : LocalTime.parse(pedido.inicio());
        LocalTime fim = pedido.fim() == null ? null : LocalTime.parse(pedido.fim());
        if (fim != null && inicio == null) {
            throw new CampoInvalidoException("fim", "Escolha o início antes do fim.");
        }
        if (fim != null && !fim.isAfter(inicio)) {
            throw new CampoInvalidoException("fim", "O fim precisa ser depois do início.");
        }

        if (pedido.repeteAte() != null && pedido.repeticao() == null) {
            throw new CampoInvalidoException("repeteAte", "Escolha a repetição antes do fim dela.");
        }
        if (pedido.repeteAte() != null && pedido.repeteAte().isBefore(pedido.data())) {
            throw new CampoInvalidoException("repeteAte", "O fim da repetição não pode ser antes da data do evento.");
        }
        if (pedido.repeteAte() != null) {
            validarAno(pedido.repeteAte(), "repeteAte");
        }

        String local = TextoComparavel.limparEspacos(pedido.local() == null ? "" : pedido.local());
        String descricao = pedido.descricao() == null ? null : pedido.descricao().strip();
        return new DadosDoEvento(titulo, pedido.data(), inicio, fim, local.isEmpty() ? null : local,
                descricao == null || descricao.isEmpty() ? null : descricao, pedido.repeticao(), pedido.repeteAte());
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
        if (ChronoUnit.DAYS.between(de, ate) + 1 > MAXIMO_DE_DIAS) {
            throw new CampoInvalidoException("ate", "Escolha um período de até 42 dias.");
        }
    }

    private void validarAno(LocalDate data, String campo) {
        if (data.getYear() < 2000 || data.getYear() > 2100) {
            throw new CampoInvalidoException(campo, "Escolha uma data entre 2000 e 2100.");
        }
    }

    private void exigirLimite(Long espacoId) {
        if (eventos.noEspaco(espacoId) >= MAXIMO_POR_ESPACO) {
            throw new RegraDeNegocioException(
                    "Esse espaço já tem 1000 eventos. Exclua alguns antes.", "LIMITE_DE_EVENTOS");
        }
    }

    private String escapar(String texto) {
        return texto.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }

    private Instant agora() {
        return Instant.now(clock).truncatedTo(ChronoUnit.MICROS);
    }

    private EventoResponse resposta(Evento evento) {
        return new EventoResponse(evento.getId(), evento.getEspacoId(), evento.getTitulo(), evento.getData(),
                formatarHora(evento.getInicio()), formatarHora(evento.getFim()), evento.getLocal(), evento.getDescricao(),
                evento.getRepeticao(), evento.getRepeteAte(), evento.getCriadoEm(), evento.getAtualizadoEm());
    }

    private OcorrenciaResponse ocorrencia(Evento evento, LocalDate data) {
        return new OcorrenciaResponse(evento.getId(), evento.getEspacoId(), evento.getTitulo(), data,
                formatarHora(evento.getInicio()), formatarHora(evento.getFim()), evento.getLocal(), evento.getRepeticao());
    }

    private String formatarHora(LocalTime hora) {
        return hora == null ? null : HORA.format(hora);
    }
}
