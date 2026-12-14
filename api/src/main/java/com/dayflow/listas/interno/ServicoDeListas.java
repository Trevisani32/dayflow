package com.dayflow.listas.interno;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RecursoNaoEncontradoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.compartilhado.texto.TextoComparavel;
import com.dayflow.espacos.AcessoAoEspaco;
import com.dayflow.espacos.EspacoResumo;
import com.dayflow.espacos.EspacosDoUsuario;
import com.dayflow.listas.interno.dto.ItemDaListaRequest;
import com.dayflow.listas.interno.dto.ItemDaListaResponse;
import com.dayflow.listas.interno.dto.ListaEncontradaResponse;
import com.dayflow.listas.interno.dto.ListaRequest;
import com.dayflow.listas.interno.dto.ListaResponse;
import com.dayflow.listas.interno.dto.MarcacaoDoItemDaListaRequest;
import com.dayflow.listas.interno.dto.MoverItemDaListaRequest;
import com.dayflow.listas.interno.dto.NovaListaRequest;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServicoDeListas {

    private static final int MAXIMO_POR_ESPACO = 100;
    private static final int MAXIMO_DE_ITENS = 100;

    private final ListaRepository listas;
    private final EspacosDoUsuario espacos;
    private final AcessoAoEspaco acesso;
    private final Clock clock;

    public ServicoDeListas(ListaRepository listas, EspacosDoUsuario espacos, AcessoAoEspaco acesso, Clock clock) {
        this.listas = listas;
        this.espacos = espacos;
        this.acesso = acesso;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<ListaResponse> dosEspacos(Long usuarioId, List<Long> pedidos) {
        validarEspacos(pedidos);
        return listas.dosEspacos(espacos.filtro(usuarioId, pedidos)).stream().map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public List<ListaEncontradaResponse> buscar(Long usuarioId, String termo) {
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
        return listas.buscar(ativos, padrao, PageRequest.of(0, 8)).stream()
                .map(lista -> new ListaEncontradaResponse(lista.getId(), lista.getEspacoId(), lista.getNome())).toList();
    }

    @Transactional(readOnly = true)
    public ListaResponse obter(Long usuarioId, Long id) {
        return resposta(doUsuarioPorId(id, espacos.filtro(usuarioId, List.of())));
    }

    @Transactional
    public ListaResponse criar(Long usuarioId, NovaListaRequest pedido) {
        String nome = normalizarNome(pedido.nome());
        List<String> itens = normalizarItens(pedido.itens());
        listas.travar(usuarioId);
        acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
        exigirLimite(pedido.espacoId());
        Lista lista = listas.save(new Lista(pedido.espacoId(), usuarioId, nome, itens, agora()));
        listas.flush();
        return resposta(lista);
    }

    @Transactional
    public ListaResponse editar(Long usuarioId, Long id, ListaRequest pedido) {
        String nome = normalizarNome(pedido.nome());
        Lista lista = paraAlterar(usuarioId, id);
        if (!lista.getEspacoId().equals(pedido.espacoId())) {
            acesso.exigirParaGravar(usuarioId, pedido.espacoId(), "espacoId");
            exigirLimite(pedido.espacoId());
        }
        lista.alterar(pedido.espacoId(), nome, agora());
        return resposta(lista);
    }

    @Transactional
    public void excluir(Long usuarioId, Long id) {
        listas.delete(paraAlterar(usuarioId, id));
    }

    @Transactional
    public ListaResponse adicionarItem(Long usuarioId, Long id, ItemDaListaRequest pedido) {
        String texto = normalizarItem(pedido.texto());
        Lista lista = paraAlterar(usuarioId, id);
        if (lista.quantidadeDeItens() >= MAXIMO_DE_ITENS) {
            throw new RegraDeNegocioException("A checklist pode ter no máximo 100 itens.", "LIMITE_DE_ITENS");
        }
        lista.adicionarItem(texto, agora());
        listas.flush();
        return resposta(lista);
    }

    @Transactional
    public ListaResponse marcarItem(Long usuarioId, Long id, Long itemId, MarcacaoDoItemDaListaRequest pedido) {
        Lista lista = paraAlterar(usuarioId, id);
        lista.marcarItem(itemId, pedido.feito(), agora());
        return resposta(lista);
    }

    @Transactional
    public ListaResponse removerItem(Long usuarioId, Long id, Long itemId) {
        Lista lista = paraAlterar(usuarioId, id);
        lista.removerItem(itemId, agora());
        return resposta(lista);
    }

    @Transactional
    public ListaResponse desmarcarTudo(Long usuarioId, Long id) {
        Lista lista = paraAlterar(usuarioId, id);
        lista.desmarcarTudo(agora());
        return resposta(lista);
    }

    @Transactional
    public ListaResponse moverItem(Long usuarioId, Long id, Long itemId, MoverItemDaListaRequest pedido) {
        Lista lista = paraAlterar(usuarioId, id);
        lista.moverItem(itemId, pedido.antesDe(), agora());
        return resposta(lista);
    }

    private Lista paraAlterar(Long usuarioId, Long id) {
        listas.travar(usuarioId);
        Set<Long> todos = espacos.filtro(usuarioId, List.of());
        Lista lista = doUsuarioPorId(id, todos);
        acesso.exigirParaGravar(usuarioId, lista.getEspacoId(), "espacoId");
        return lista;
    }

    private Lista doUsuarioPorId(Long id, Collection<Long> todos) {
        return listas.doUsuarioPorId(id, todos)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Lista não encontrada."));
    }

    private String normalizarNome(String nomeBruto) {
        String nome = TextoComparavel.limparEspacos(nomeBruto == null ? "" : nomeBruto);
        if (nome.isEmpty()) {
            throw new CampoInvalidoException("nome", "Dê um nome à lista.");
        }
        return nome;
    }

    private List<String> normalizarItens(List<String> itensBrutos) {
        List<String> itens = new ArrayList<>();
        if (itensBrutos == null) {
            return itens;
        }
        for (String itemBruto : itensBrutos) {
            String item = TextoComparavel.limparEspacos(itemBruto == null ? "" : itemBruto);
            if (item.isEmpty()) {
                continue;
            }
            if (item.length() > 200) {
                throw new CampoInvalidoException("itens", "Cada item tem no máximo 200 caracteres.");
            }
            itens.add(item);
        }
        return itens;
    }

    private String normalizarItem(String textoBruto) {
        String texto = TextoComparavel.limparEspacos(textoBruto == null ? "" : textoBruto);
        if (texto.isEmpty()) {
            throw new CampoInvalidoException("texto", "Escreva o item.");
        }
        return texto;
    }

    private void exigirLimite(Long espacoId) {
        if (listas.noEspaco(espacoId) >= MAXIMO_POR_ESPACO) {
            throw new RegraDeNegocioException("Esse espaço já tem 100 listas. Exclua algumas antes.", "LIMITE_DE_LISTAS");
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

    private Instant agora() {
        return Instant.now(clock).truncatedTo(ChronoUnit.MICROS);
    }

    private ListaResponse resposta(Lista lista) {
        return new ListaResponse(lista.getId(), lista.getEspacoId(), lista.getNome(), lista.itensEmOrdem().stream()
                .map(item -> new ItemDaListaResponse(item.getId(), item.getTexto(), item.isFeito())).toList(),
                lista.getCriadoEm(), lista.getAtualizadoEm());
    }
}
