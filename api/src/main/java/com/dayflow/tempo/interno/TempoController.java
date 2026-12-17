package com.dayflow.tempo.interno;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.tempo.interno.dto.EstadoDoCronometroResponse;
import com.dayflow.tempo.interno.dto.NovoCronometroRequest;
import com.dayflow.tempo.interno.dto.ParadaRequest;
import com.dayflow.tempo.interno.dto.RegistroRequest;
import com.dayflow.tempo.interno.dto.RegistroResponse;
import com.dayflow.tempo.interno.dto.TempoDaAtividadeResponse;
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
@RequestMapping("/api/tempo")
class TempoController {

    private final UsuarioAtual atual;
    private final ServicoDeTempo tempo;

    TempoController(UsuarioAtual atual, ServicoDeTempo tempo) {
        this.atual = atual;
        this.tempo = tempo;
    }

    @GetMapping("/registros")
    List<RegistroResponse> registros(@RequestParam(required = false) List<Long> espacos,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        return tempo.registrosDoPeriodo(atual.id(), espacos, de, ate);
    }

    @GetMapping("/registros/da-atividade/{atividadeId}")
    TempoDaAtividadeResponse daAtividade(@PathVariable Long atividadeId) {
        return tempo.tempoDaAtividade(atual.id(), atividadeId);
    }

    @PostMapping("/registros")
    ResponseEntity<RegistroResponse> registrar(@RequestBody RegistroRequest pedido) {
        return ResponseEntity.status(201).body(tempo.registrar(atual.id(), pedido));
    }

    @PutMapping("/registros/{id}")
    RegistroResponse editar(@PathVariable Long id, @RequestBody RegistroRequest pedido) {
        return tempo.editar(atual.id(), id, pedido);
    }

    @DeleteMapping("/registros/{id}")
    ResponseEntity<Void> excluir(@PathVariable Long id) {
        tempo.excluir(atual.id(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/cronometro")
    EstadoDoCronometroResponse estado() {
        return tempo.estado(atual.id());
    }

    @PostMapping("/cronometro")
    EstadoDoCronometroResponse iniciar(@RequestBody NovoCronometroRequest pedido) {
        return tempo.iniciar(atual.id(), pedido);
    }

    @PostMapping("/cronometro/parar")
    ResponseEntity<RegistroResponse> parar(@RequestBody(required = false) ParadaRequest pedido) {
        return ResponseEntity.status(201).body(tempo.parar(atual.id(), pedido));
    }

    @DeleteMapping("/cronometro")
    ResponseEntity<Void> descartar(@RequestParam(required = false) Instant iniciadoEm) {
        tempo.descartar(atual.id(), iniciadoEm);
        return ResponseEntity.noContent().build();
    }
}
