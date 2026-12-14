package com.dayflow.calendario.interno;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;

import com.dayflow.calendario.interno.dto.EventoEncontradoResponse;
import com.dayflow.calendario.interno.dto.EventoRequest;
import com.dayflow.calendario.interno.dto.EventoResponse;
import com.dayflow.calendario.interno.dto.OcorrenciaResponse;
import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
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
@RequestMapping("/api/eventos")
public class EventoController {

    private final UsuarioAtual atual;
    private final ServicoDeEventos eventos;

    public EventoController(UsuarioAtual atual, ServicoDeEventos eventos) {
        this.atual = atual;
        this.eventos = eventos;
    }

    @GetMapping
    public List<OcorrenciaResponse> periodo(@RequestParam(required = false) List<Long> espacos,
                                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
                                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        return eventos.periodo(atual.id(), espacos, de, ate);
    }

    @GetMapping("/busca")
    public List<EventoEncontradoResponse> buscar(@RequestParam(defaultValue = "") String termo) {
        return eventos.buscar(atual.id(), termo);
    }

    @GetMapping("/{id}")
    public EventoResponse obter(@PathVariable Long id) {
        return eventos.obter(atual.id(), id);
    }

    @PostMapping
    public ResponseEntity<EventoResponse> criar(@Valid @RequestBody EventoRequest pedido) {
        EventoResponse resposta = eventos.criar(atual.id(), pedido);
        return ResponseEntity.created(URI.create("/api/eventos/" + resposta.id())).body(resposta);
    }

    @PutMapping("/{id}")
    public EventoResponse editar(@PathVariable Long id, @Valid @RequestBody EventoRequest pedido) {
        return eventos.editar(atual.id(), id, pedido);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable Long id) {
        eventos.excluir(atual.id(), id);
        return ResponseEntity.noContent().build();
    }
}
