package com.dayflow.espacos.interno;

import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.espacos.AcessoAoEspaco;
import com.dayflow.espacos.EspacoResumo;
import com.dayflow.espacos.EspacosDoUsuario;
import com.dayflow.espacos.TipoDeEspaco;
import com.dayflow.espacos.interno.dto.EspacoResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeEspacos implements EspacosDoUsuario, AcessoAoEspaco {

    private static final Pattern COR = Pattern.compile("^#[0-9a-fA-F]{6}$");
    private final EspacoRepository espacos;
    private final Clock clock;

    public ServicoDeEspacos(EspacoRepository espacos, Clock clock) { this.espacos = espacos; this.clock = clock; }

    @Override @Transactional(readOnly = true)
    public List<EspacoResumo> todos(Long usuarioId) { return espacos.doUsuario(usuarioId).stream().map(this::resumo).toList(); }

    @Override @Transactional(readOnly = true)
    public List<EspacoResumo> ativos(Long usuarioId) { return todos(usuarioId).stream().filter(espaco -> !espaco.arquivado()).toList(); }

    @Override @Transactional(readOnly = true)
    public Set<Long> filtro(Long usuarioId, Collection<Long> pedidos) {
        List<EspacoResumo> todos = todos(usuarioId);
        if (pedidos == null || pedidos.isEmpty()) return todos.stream().map(EspacoResumo::id).collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));
        Set<Long> ids = new LinkedHashSet<>(pedidos);
        if (todos.stream().map(EspacoResumo::id).noneMatch(ids::contains) || !todos.stream().map(EspacoResumo::id).collect(java.util.stream.Collectors.toSet()).containsAll(ids)) {
            throw naoEncontrado();
        }
        return ids;
    }

    @Override @Transactional(readOnly = true)
    public EspacoResumo exigirNaUrl(Long usuarioId, Long espacoId) { return resumo(buscar(usuarioId, espacoId)); }

    @Override @Transactional(readOnly = true)
    public EspacoResumo exigirParaGravar(Long usuarioId, Long espacoId, String campo) {
        Espaco espaco;
        try { espaco = buscar(usuarioId, espacoId); } catch (RecursoNaoEncontradoException ex) {
            throw new RegraDeNegocioException("Espaço não encontrado.", "ESPACO_INVALIDO").com("campo", campo);
        }
        if (espaco.arquivado()) throw new RegraDeNegocioException("Esse trabalho está arquivado. Reative-o em Configuração para usá-lo.", "ESPACO_ARQUIVADO").com("campo", campo);
        return resumo(espaco);
    }

    @Transactional(readOnly = true)
    public List<EspacoResponse> listar(Long usuarioId) { return espacos.doUsuario(usuarioId).stream().map(this::resposta).toList(); }

    @Transactional
    public EspacoResponse criarTrabalho(Long usuarioId, String nome, String cor) {
        espacos.travar(usuarioId);
        List<Espaco> existentes = espacos.doUsuario(usuarioId);
        String nomeLimpo = validarNome(nome);
        exigirNomeDisponivel(existentes, nomeLimpo, null);
        String corEscolhida = cor == null || cor.isBlank() ? PaletaDeTrabalhos.primeiraLivre(cores(existentes)) : corNormalizada(cor, true);
        Espaco criado = espacos.save(new Espaco(TipoDeEspaco.TRABALHO, nomeLimpo, corEscolhida, usuarioId, Instant.now(clock)));
        return resposta(criado);
    }

    @Transactional
    public EspacoResponse editarTrabalho(Long usuarioId, Long id, String nome, String cor) {
        espacos.travar(usuarioId);
        Espaco espaco = buscar(usuarioId, id);
        if (espaco.getTipo() == TipoDeEspaco.PESSOAL) throw pessoal("O nome do espaço Pessoal não muda.");
        List<Espaco> existentes = espacos.doUsuario(usuarioId);
        String nomeLimpo = validarNome(nome);
        exigirNomeDisponivel(existentes, nomeLimpo, id);
        String corNormalizada = corNormalizada(cor, false);
        if (!PaletaDeTrabalhos.CORES.contains(corNormalizada) && !corNormalizada.equals(espaco.getCor())) {
            throw new CampoInvalidoException("cor", "Escolha uma das cores da paleta.");
        }
        espaco.editar(nomeLimpo, corNormalizada, Instant.now(clock));
        return resposta(espaco);
    }

    @Transactional
    public EspacoResponse mudarCor(Long usuarioId, Long id, String cor) {
        Espaco espaco = buscar(usuarioId, id);
        espaco.mudarCor(corNormalizada(cor, false), Instant.now(clock));
        return resposta(espaco);
    }

    @Transactional
    public EspacoResponse arquivar(Long usuarioId, Long id) {
        Espaco espaco = buscar(usuarioId, id);
        if (espaco.getTipo() == TipoDeEspaco.PESSOAL) throw pessoal("O espaço Pessoal não pode ser arquivado.");
        espaco.arquivar(Instant.now(clock));
        return resposta(espaco);
    }

    @Transactional
    public EspacoResponse reativar(Long usuarioId, Long id) {
        Espaco espaco = buscar(usuarioId, id);
        espaco.reativar(Instant.now(clock));
        return resposta(espaco);
    }

    @Transactional
    public void criarIniciais(Long usuarioId) {
        Instant agora = Instant.now(clock);
        espacos.save(new Espaco(TipoDeEspaco.PESSOAL, "Pessoal", "#7c5cff", usuarioId, agora));
        espacos.save(new Espaco(TipoDeEspaco.TRABALHO, "Trabalho", "#0f9b8e", usuarioId, agora));
    }

    private Espaco buscar(Long usuarioId, Long id) { return espacos.doUsuarioPorId(id, usuarioId).orElseThrow(this::naoEncontrado); }
    private RecursoNaoEncontradoException naoEncontrado() { return new RecursoNaoEncontradoException("Espaço não encontrado."); }
    private RegraDeNegocioException pessoal(String mensagem) { return new RegraDeNegocioException(mensagem, "ESPACO_PESSOAL"); }
    private EspacoResumo resumo(Espaco espaco) { return new EspacoResumo(espaco.getId(), espaco.getTipo(), espaco.getNome(), espaco.getCor(), espaco.arquivado()); }
    private EspacoResponse resposta(Espaco espaco) { return new EspacoResponse(espaco.getId(), espaco.getTipo(), espaco.getNome(), espaco.getCor(), espaco.arquivado()); }
    private Set<String> cores(List<Espaco> lista) { return lista.stream().map(Espaco::getCor).collect(java.util.stream.Collectors.toSet()); }

    private String validarNome(String nome) {
        String limpo = nome == null ? "" : TextoComparavel.limparEspacos(nome);
        if (limpo.isBlank()) throw new CampoInvalidoException("nome", "Dê um nome ao trabalho.");
        if (limpo.length() > 30) throw new CampoInvalidoException("nome", "Use no máximo 30 caracteres.");
        return limpo;
    }

    private void exigirNomeDisponivel(List<Espaco> existentes, String nome, Long proprioId) {
        boolean repetido = existentes.stream().anyMatch(espaco -> !espaco.getId().equals(proprioId)
                && TextoComparavel.chave(espaco.getNome()).equals(TextoComparavel.chave(nome)));
        if (repetido) throw new CampoInvalidoException("nome", "Já existe um espaço chamado " + nome + ".");
    }

    private String corNormalizada(String cor, boolean paletaObrigatoria) {
        if (cor == null || !COR.matcher(cor).matches()) throw new CampoInvalidoException("cor", "Escolha uma cor válida.");
        String normalizada = cor.toLowerCase(Locale.ROOT);
        if (paletaObrigatoria && !PaletaDeTrabalhos.CORES.contains(normalizada)) throw new CampoInvalidoException("cor", "Escolha uma das cores da paleta.");
        return normalizada;
    }
}
