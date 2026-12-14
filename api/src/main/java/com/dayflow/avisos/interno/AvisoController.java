package com.dayflow.avisos.interno;

import java.net.URI;
import java.util.List;

import com.dayflow.avisos.interno.dto.AvisoEncontradoResponse;
import com.dayflow.avisos.interno.dto.AvisoRequest;
import com.dayflow.avisos.interno.dto.AvisoResponse;
import com.dayflow.avisos.interno.dto.FixadoRequest;
import com.dayflow.compartilhado.seguranca.UsuarioAtual;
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
@RequestMapping("/api/avisos")
public class AvisoController {

    private final UsuarioAtual atual;
    private final ServicoDeAvisos avisos;

    public AvisoController(UsuarioAtual atual, ServicoDeAvisos avisos) {
        this.atual = atual;
        this.avisos = avisos;
    }

    @GetMapping
    public List<AvisoResponse> quadro(@RequestParam(required = false) List<Long> espacos) {
        return avisos.quadro(atual.id(), espacos);
    }

    @GetMapping("/busca")
    public List<AvisoEncontradoResponse> buscar(@RequestParam(defaultValue = "") String termo) {
        return avisos.buscar(atual.id(), termo);
    }

    @GetMapping("/{id}")
    public AvisoResponse obter(@PathVariable Long id) {
        return avisos.obter(atual.id(), id);
    }

    @PostMapping
    public ResponseEntity<AvisoResponse> criar(@Valid @RequestBody AvisoRequest pedido) {
        AvisoResponse resposta = avisos.criar(atual.id(), pedido);
        return ResponseEntity.created(URI.create("/api/avisos/" + resposta.id())).body(resposta);
    }

    @PutMapping("/{id}")
    public AvisoResponse editar(@PathVariable Long id, @Valid @RequestBody AvisoRequest pedido) {
        return avisos.editar(atual.id(), id, pedido);
    }

    @PutMapping("/{id}/fixado")
    public AvisoResponse fixar(@PathVariable Long id, @Valid @RequestBody FixadoRequest pedido) {
        return avisos.fixar(atual.id(), id, pedido);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable Long id) {
        avisos.excluir(atual.id(), id);
        return ResponseEntity.noContent().build();
    }
}
