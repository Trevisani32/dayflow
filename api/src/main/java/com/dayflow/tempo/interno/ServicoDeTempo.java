package com.dayflow.tempo.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.dayflow.atividades.AtividadeResumo;
import com.dayflow.atividades.ConsultaDeAtividades;
import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.espacos.AcessoAoEspaco;
import com.dayflow.espacos.EspacosDoUsuario;
import com.dayflow.tempo.interno.dto.CronometroResponse;
import com.dayflow.tempo.interno.dto.EstadoDoCronometroResponse;
import com.dayflow.tempo.interno.dto.NovoCronometroRequest;
import com.dayflow.tempo.interno.dto.ParadaRequest;
import com.dayflow.tempo.interno.dto.RegistroRequest;
import com.dayflow.tempo.interno.dto.RegistroResponse;
import com.dayflow.tempo.interno.dto.TempoDaAtividadeResponse;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ServicoDeTempo {

    private static final int MAXIMO_DE_REGISTROS = 5000;
    private static final int MAXIMO_MANUAL_POR_DIA = 50;

    private final Clock clock;
    private final RegistroDeTempoRepository registros;
    private final CronometroRepository cronometros;
    private final EspacosDoUsuario espacos;
    private final AcessoAoEspaco acesso;
    private final ConsultaDeAtividades atividades;

    ServicoDeTempo(Clock clock, RegistroDeTempoRepository registros, CronometroRepository cronometros,
                    EspacosDoUsuario espacos, AcessoAoEspaco acesso, ConsultaDeAtividades atividades) {
        this.clock = clock;
        this.registros = registros;
        this.cronometros = cronometros;
        this.espacos = espacos;
        this.acesso = acesso;
        this.atividades = atividades;
    }

    @Transactional(readOnly = true)
    List<RegistroResponse> registrosDoPeriodo(Long usuarioId, List<Long> pedidos, LocalDate de, LocalDate ate) {
        validarEspacos(pedidos);
        validarPeriodo(de, ate);
        Set<Long> ids = espacos.filtro(usuarioId, pedidos);
        List<RegistroDeTempo> encontrados = registros.doPeriodo(ids, de, ate, PageRequest.of(0, MAXIMO_DE_REGISTROS + 1));
        if (encontrados.size() > MAXIMO_DE_REGISTROS) {
            throw regra("Este período tem dados demais para mostrar. Escolha menos espaços.", "PERIODO_CHEIO");
        }
        return respostas(encontrados);
    }

    @Transactional(readOnly = true)
    TempoDaAtividadeResponse tempoDaAtividade(Long usuarioId, Long atividadeId) {
        AtividadeResumo atividade = atividades.daPessoa(usuarioId, atividadeId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Atividade não encontrada."));
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        long soma = registros.somaDaAtividade(atividade.id(), todos);
        List<RegistroDeTempo> recentes = registros.recentesDaAtividade(atividade.id(), todos, PageRequest.of(0, 20));
        return new TempoDaAtividadeResponse(soma, respostas(recentes));
    }

    @Transactional
    RegistroResponse registrar(Long usuarioId, RegistroRequest pedido) {
        registros.travar(usuarioId);
        RegrasDoTempo.validarMinutos(pedido.minutos());
        RegrasDoTempo.validarDia(pedido.dia(), hoje());
        Destino destino = destino(usuarioId, pedido.espacoId(), pedido.atividadeId());
        if (registros.manuaisNoDia(destino.espacoId(), pedido.dia(), OrigemDoRegistro.MANUAL) >= MAXIMO_MANUAL_POR_DIA) {
            throw regra("Esse dia já tem 50 registros neste espaço.", "LIMITE_DE_REGISTROS").com("campo", "dia");
        }
        RegistroDeTempo registro = registros.save(RegistroDeTempo.manual(destino.espacoId(), usuarioId,
                destino.atividadeId(), pedido.dia(), pedido.minutos(), agora()));
        return resposta(registro, destino.titulo());
    }

    @Transactional
    RegistroResponse editar(Long usuarioId, Long id, RegistroRequest pedido) {
        registros.travar(usuarioId);
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        RegistroDeTempo registro = registros.daPessoaPorId(id, todos)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Registro não encontrado."));
        acesso.exigirParaGravar(usuarioId, registro.getEspacoId(), "espacoId");
        RegrasDoTempo.validarMinutos(pedido.minutos());
        if (registro.getOrigem() == OrigemDoRegistro.MANUAL) {
            RegrasDoTempo.validarDia(pedido.dia(), hoje());
        }
        Destino destino = destino(usuarioId, pedido.espacoId(), pedido.atividadeId());
        Instant agora = agora();
        if (registro.getOrigem() == OrigemDoRegistro.MANUAL) {
            registro.editarManual(destino.espacoId(), destino.atividadeId(), pedido.dia(), pedido.minutos(), agora);
        } else {
        RegrasDoTempo.validarDentroDoDecorrido(pedido.minutos(), registro.getInicio(), agora);
            registro.editarCronometro(destino.espacoId(), destino.atividadeId(), pedido.minutos(), agora);
        }
        return resposta(registro, destino.titulo());
    }

    @Transactional
    void excluir(Long usuarioId, Long id) {
        registros.travar(usuarioId);
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        RegistroDeTempo registro = registros.daPessoaPorId(id, todos)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Registro não encontrado."));
        acesso.exigirParaGravar(usuarioId, registro.getEspacoId(), "espacoId");
        registros.delete(registro);
    }

    @Transactional(readOnly = true)
    EstadoDoCronometroResponse estado(Long usuarioId) {
        Instant agora = agora();
        return new EstadoDoCronometroResponse(cronometros.daPessoa(usuarioId).map(this::resposta).orElse(null), agora);
    }

    @Transactional
    EstadoDoCronometroResponse iniciar(Long usuarioId, NovoCronometroRequest pedido) {
        registros.travar(usuarioId);
        Destino destino = destino(usuarioId, pedido.espacoId(), pedido.atividadeId());
        Instant agora = agora();
        Cronometro anterior = cronometros.daPessoa(usuarioId).orElse(null);
        if (anterior != null) {
            boolean mesmaAtividade = anterior.getAtividadeId() == null
                    ? destino.atividadeId() == null : anterior.getAtividadeId().equals(destino.atividadeId());
            if (mesmaAtividade && anterior.getEspacoId().equals(destino.espacoId())) {
                return new EstadoDoCronometroResponse(resposta(anterior), agora);
            }
            long segundos = segundos(anterior, agora);
            if (RegrasDoTempo.longo(segundos)) {
                throw cronometroLongo(anterior, segundos);
            }
            cronometros.delete(anterior);
            cronometros.flush();
            if (segundos >= 60) {
                gravarParada(usuarioId, anterior, RegrasDoTempo.minutosDoCronometro(segundos), agora);
            }
        }
        Cronometro novo = cronometros.save(Cronometro.novo(usuarioId, destino.espacoId(), destino.atividadeId(), agora));
        return new EstadoDoCronometroResponse(resposta(novo), agora);
    }

    @Transactional
    RegistroResponse parar(Long usuarioId, ParadaRequest pedido) {
        registros.travar(usuarioId);
        if (pedido == null || pedido.iniciadoEm() == null) {
            throw new CampoInvalidoException("iniciadoEm", "Recarregue a página e tente de novo.");
        }
        Cronometro cronometro = cronometroAtual(usuarioId, pedido.iniciadoEm());
        Instant agora = agora();
        long segundos = segundos(cronometro, agora);
        if (pedido.minutos() == null) {
            if (RegrasDoTempo.longo(segundos)) {
                throw cronometroLongo(cronometro, segundos);
            }
            RegistroDeTempo registro = gravarParada(usuarioId, cronometro, RegrasDoTempo.minutosDoCronometro(segundos), agora);
            cronometros.delete(cronometro);
            return resposta(registro, tituloDaAtividade(registro.getAtividadeId()));
        }
        RegrasDoTempo.validarMinutos(pedido.minutos());
        Destino destino = destino(usuarioId, pedido.espacoId(), pedido.atividadeId());
        RegrasDoTempo.validarDentroDoDecorrido(pedido.minutos(), cronometro.getIniciadoEm(), agora);
        RegistroDeTempo registro = registros.save(RegistroDeTempo.cronometro(destino.espacoId(), usuarioId,
                destino.atividadeId(), RegrasDoTempo.diaDe(cronometro.getIniciadoEm(), clock.getZone()), pedido.minutos(),
                cronometro.getIniciadoEm(), agora));
        cronometros.delete(cronometro);
        return resposta(registro, destino.titulo());
    }

    @Transactional
    void descartar(Long usuarioId, Instant iniciadoEm) {
        registros.travar(usuarioId);
        if (iniciadoEm == null) {
            throw new CampoInvalidoException("iniciadoEm", "Recarregue a página e tente de novo.");
        }
        cronometros.delete(cronometroAtual(usuarioId, iniciadoEm));
    }

    void pararAntesDeExcluir(Long usuarioId, Long atividadeId) {
        Cronometro cronometro = cronometros.daPessoaNaAtividade(usuarioId, atividadeId).orElse(null);
        if (cronometro == null) {
            return;
        }
        Instant agora = agora();
        long segundos = segundos(cronometro, agora);
        if (RegrasDoTempo.longo(segundos)) {
            return;
        }
        gravarParada(usuarioId, cronometro, RegrasDoTempo.minutosDoCronometro(segundos), agora);
        cronometros.delete(cronometro);
    }

    private RegistroDeTempo gravarParada(Long usuarioId, Cronometro cronometro, int minutos, Instant agora) {
        return registros.save(RegistroDeTempo.cronometro(cronometro.getEspacoId(), usuarioId,
                cronometro.getAtividadeId(), RegrasDoTempo.diaDe(cronometro.getIniciadoEm(), clock.getZone()), minutos,
                cronometro.getIniciadoEm(), agora));
    }

    private Cronometro cronometroAtual(Long usuarioId, Instant iniciadoEm) {
        Cronometro cronometro = cronometros.daPessoa(usuarioId).orElse(null);
        if (cronometro == null || !truncarMicros(cronometro.getIniciadoEm()).equals(truncarMicros(iniciadoEm))) {
            throw regra("O cronômetro já foi parado.", "SEM_CRONOMETRO");
        }
        return cronometro;
    }

    private Destino destino(Long usuarioId, Long espacoId, Long atividadeId) {
        if (atividadeId == null && espacoId == null) {
            throw new CampoInvalidoException("espacoId", "Escolha um espaço.");
        }
        if (atividadeId != null) {
            AtividadeResumo atividade = atividades.daPessoa(usuarioId, atividadeId)
                .orElseThrow(() -> regra("Atividade não encontrada.", "ATIVIDADE_INVALIDA").com("campo", "atividadeId"));
            acesso.exigirParaGravar(usuarioId, atividade.espacoId(), "atividadeId");
            return new Destino(atividade.espacoId(), atividade.id(), atividade.titulo());
        }
        acesso.exigirParaGravar(usuarioId, espacoId, "espacoId");
        return new Destino(espacoId, null, null);
    }

    private List<RegistroResponse> respostas(List<RegistroDeTempo> registros) {
        Map<Long, String> titulos = atividades.titulos(registros.stream().map(RegistroDeTempo::getAtividadeId)
                .filter(java.util.Objects::nonNull).toList());
        return registros.stream().map(registro -> resposta(registro, registro.getAtividadeId() == null ? null
                : titulos.get(registro.getAtividadeId()))).toList();
    }

    private RegistroResponse resposta(RegistroDeTempo registro, String titulo) {
        return new RegistroResponse(registro.getId(), registro.getEspacoId(), registro.getAtividadeId(), titulo,
                registro.getOrigem(), registro.getDia(), registro.getMinutos(), registro.getInicio(), registro.getFim(),
                registro.getCriadoEm());
    }

    private CronometroResponse resposta(Cronometro cronometro) {
        return new CronometroResponse(cronometro.getEspacoId(), cronometro.getAtividadeId(),
                tituloDaAtividade(cronometro.getAtividadeId()), cronometro.getIniciadoEm());
    }

    private String tituloDaAtividade(Long atividadeId) {
        return atividadeId == null ? null : atividades.titulos(List.of(atividadeId)).get(atividadeId);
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

    private RegraDeNegocioException cronometroLongo(Cronometro cronometro, long segundos) {
        return regra("O cronômetro ficou ligado por mais de 12 horas. Confira o tempo antes de registrar.", "CRONOMETRO_LONGO")
                .com("iniciadoEm", cronometro.getIniciadoEm()).com("minutos", RegrasDoTempo.minutosDoCronometro(segundos))
                .com("espacoId", cronometro.getEspacoId()).com("atividadeId", cronometro.getAtividadeId())
                .com("atividadeTitulo", tituloDaAtividade(cronometro.getAtividadeId()));
    }

    private RegraDeNegocioException regra(String mensagem, String codigo) {
        return new RegraDeNegocioException(mensagem, codigo);
    }

    private long segundos(Cronometro cronometro, Instant agora) {
        return java.time.Duration.between(cronometro.getIniciadoEm(), agora).getSeconds();
    }

    private Instant agora() {
        return Instant.now(clock).truncatedTo(ChronoUnit.MICROS);
    }

    private LocalDate hoje() {
        return LocalDate.now(clock);
    }

    private Instant truncarMicros(Instant instante) {
        return instante.truncatedTo(ChronoUnit.MICROS);
    }

    private record Destino(Long espacoId, Long atividadeId, String titulo) {
    }
}
