package com.dayflow.listas.interno;

import java.net.URI;
import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.listas.interno.dto.ItemDaListaRequest;
import com.dayflow.listas.interno.dto.ListaEncontradaResponse;
import com.dayflow.listas.interno.dto.ListaRequest;
import com.dayflow.listas.interno.dto.ListaResponse;
import com.dayflow.listas.interno.dto.MarcacaoDoItemDaListaRequest;
import com.dayflow.listas.interno.dto.MoverItemDaListaRequest;
import com.dayflow.listas.interno.dto.NovaListaRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/listas")
public class ListaController {

    private final UsuarioAtual atual;
    private final ServicoDeListas listas;

    public ListaController(UsuarioAtual atual, ServicoDeListas listas) {
        this.atual = atual;
        this.listas = listas;
    }

    @GetMapping
    public List<ListaResponse> dosEspacos(@RequestParam(required = false) List<Long> espacos) {
        return listas.dosEspacos(atual.id(), espacos);
    }

    @GetMapping("/busca")
    public List<ListaEncontradaResponse> buscar(@RequestParam(defaultValue = "") String termo) {
        return listas.buscar(atual.id(), termo);
    }

    @GetMapping("/{id}")
    public ListaResponse obter(@PathVariable Long id) {
        return listas.obter(atual.id(), id);
    }

    @PostMapping
    public ResponseEntity<ListaResponse> criar(@Valid @RequestBody NovaListaRequest pedido) {
        ListaResponse resposta = listas.criar(atual.id(), pedido);
        return ResponseEntity.created(URI.create("/api/listas/" + resposta.id())).body(resposta);
    }

    @PutMapping("/{id}")
    public ListaResponse editar(@PathVariable Long id, @Valid @RequestBody ListaRequest pedido) {
        return listas.editar(atual.id(), id, pedido);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable Long id) {
        listas.excluir(atual.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/itens")
    public ListaResponse adicionarItem(@PathVariable Long id, @Valid @RequestBody ItemDaListaRequest pedido) {
        return listas.adicionarItem(atual.id(), id, pedido);
    }

    @PutMapping("/{id}/itens/{itemId}")
    public ListaResponse marcarItem(@PathVariable Long id, @PathVariable Long itemId,
                                    @Valid @RequestBody MarcacaoDoItemDaListaRequest pedido) {
        return listas.marcarItem(atual.id(), id, itemId, pedido);
    }

    @DeleteMapping("/{id}/itens/{itemId}")
    public ListaResponse removerItem(@PathVariable Long id, @PathVariable Long itemId) {
        return listas.removerItem(atual.id(), id, itemId);
    }

    @PostMapping("/{id}/itens/{itemId}/mover")
    public ListaResponse moverItem(@PathVariable Long id, @PathVariable Long itemId,
                                   @Valid @RequestBody MoverItemDaListaRequest pedido) {
        return listas.moverItem(atual.id(), id, itemId, pedido);
    }

    @PostMapping("/{id}/desmarcar")
    public ListaResponse desmarcarTudo(@PathVariable Long id) {
        return listas.desmarcarTudo(atual.id(), id);
    }
}
