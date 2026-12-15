package com.dayflow.metas.interno;

import java.net.URI;
import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.metas.interno.dto.SonhoRequest;
import com.dayflow.metas.interno.dto.SonhoResponse;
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
@RequestMapping("/api/sonhos")
public class SonhoController {

    private final UsuarioAtual atual;
    private final ServicoDeSonhos sonhos;

    public SonhoController(UsuarioAtual atual, ServicoDeSonhos sonhos) {
        this.atual = atual;
        this.sonhos = sonhos;
    }

    @GetMapping
    public List<SonhoResponse> dosEspacos(@RequestParam(required = false) List<Long> espacos) {
        return sonhos.dosEspacos(atual.id(), espacos);
    }

    @GetMapping("/{id}")
    public SonhoResponse obter(@PathVariable Long id) {
        return sonhos.obter(atual.id(), id);
    }

    @PostMapping
    public ResponseEntity<SonhoResponse> criar(@Valid @RequestBody SonhoRequest pedido) {
        SonhoResponse resposta = sonhos.criar(atual.id(), pedido);
        return ResponseEntity.created(URI.create("/api/sonhos/" + resposta.id())).body(resposta);
    }

    @PutMapping("/{id}")
    public SonhoResponse editar(@PathVariable Long id, @Valid @RequestBody SonhoRequest pedido) {
        return sonhos.editar(atual.id(), id, pedido);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable Long id) {
        sonhos.excluir(atual.id(), id);
        return ResponseEntity.noContent().build();
    }
}
