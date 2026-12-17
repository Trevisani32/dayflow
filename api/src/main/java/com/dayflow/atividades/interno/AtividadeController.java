package com.dayflow.atividades.interno;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;

import com.dayflow.atividades.interno.dto.AtividadeEncontradaResponse;
import com.dayflow.atividades.interno.dto.AtividadeConcluidaResponse;
import com.dayflow.atividades.interno.dto.AtividadeRequest;
import com.dayflow.atividades.interno.dto.AtividadeResponse;
import com.dayflow.atividades.interno.dto.EspacoDaAtividadeRequest;
import com.dayflow.atividades.interno.dto.ItemRequest;
import com.dayflow.atividades.interno.dto.MarcacaoDoItemRequest;
import com.dayflow.atividades.interno.dto.MoverRequest;
import com.dayflow.atividades.interno.dto.NovaAtividadeRequest;
import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.format.annotation.DateTimeFormat;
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
@RequestMapping("/api/atividades")
public class AtividadeController {

    private final UsuarioAtual atual;
    private final ServicoDeAtividades atividades;

    public AtividadeController(UsuarioAtual atual, ServicoDeAtividades atividades) {
        this.atual = atual;
        this.atividades = atividades;
    }

    @GetMapping
    public List<AtividadeResponse> quadro(@RequestParam(required = false) List<Long> espacos) {
        return atividades.quadro(atual.id(), espacos);
    }

    @GetMapping("/busca")
    public List<AtividadeEncontradaResponse> buscar(@RequestParam(defaultValue = "") String termo) {
        return atividades.buscar(atual.id(), termo);
    }

    @GetMapping("/concluidas")
    public List<AtividadeConcluidaResponse> concluidas(@RequestParam(required = false) List<Long> espacos,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        return atividades.concluidas(atual.id(), espacos, de, ate);
    }

    @GetMapping("/{id}")
    public AtividadeResponse obter(@PathVariable Long id) {
        return atividades.obter(atual.id(), id);
    }

    @PostMapping
    public ResponseEntity<AtividadeResponse> criar(@Valid @RequestBody NovaAtividadeRequest pedido) {
        AtividadeResponse resposta = atividades.criar(atual.id(), pedido);
        return ResponseEntity.created(URI.create("/api/atividades/" + resposta.id())).body(resposta);
    }

    @PutMapping("/{id}")
    public AtividadeResponse editar(@PathVariable Long id, @Valid @RequestBody AtividadeRequest pedido) {
        return atividades.editar(atual.id(), id, pedido);
    }

    @PostMapping("/{id}/mover")
    public AtividadeResponse mover(@PathVariable Long id, @Valid @RequestBody MoverRequest pedido) {
        return atividades.mover(atual.id(), id, pedido);
    }

    @PutMapping("/{id}/espaco")
    public AtividadeResponse trocarEspaco(@PathVariable Long id, @Valid @RequestBody EspacoDaAtividadeRequest pedido) {
        return atividades.trocarEspaco(atual.id(), id, pedido);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable Long id) {
        atividades.excluir(atual.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/itens")
    public AtividadeResponse adicionarItem(@PathVariable Long id, @Valid @RequestBody ItemRequest pedido) {
        return atividades.adicionarItem(atual.id(), id, pedido);
    }

    @PutMapping("/{id}/itens/{itemId}")
    public AtividadeResponse marcarItem(@PathVariable Long id, @PathVariable Long itemId,
                                        @Valid @RequestBody MarcacaoDoItemRequest pedido) {
        return atividades.marcarItem(atual.id(), id, itemId, pedido);
    }

    @DeleteMapping("/{id}/itens/{itemId}")
    public AtividadeResponse removerItem(@PathVariable Long id, @PathVariable Long itemId) {
        return atividades.removerItem(atual.id(), id, itemId);
    }
}
