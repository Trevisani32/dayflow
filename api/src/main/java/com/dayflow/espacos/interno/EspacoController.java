package com.dayflow.espacos.interno;

import java.net.URI;
import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.espacos.interno.dto.CorRequest;
import com.dayflow.espacos.interno.dto.EspacoResponse;
import com.dayflow.espacos.interno.dto.TrabalhoRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/espacos")
public class EspacoController {

    private final UsuarioAtual atual;
    private final ServicoDeEspacos espacos;

    public EspacoController(UsuarioAtual atual, ServicoDeEspacos espacos) { this.atual = atual; this.espacos = espacos; }

    @GetMapping public List<EspacoResponse> listar() { return espacos.listar(atual.id()); }

    @PostMapping
    public ResponseEntity<EspacoResponse> criar(@Valid @RequestBody TrabalhoRequest request) {
        EspacoResponse resposta = espacos.criarTrabalho(atual.id(), request.nome(), request.cor());
        return ResponseEntity.created(URI.create("/api/espacos/" + resposta.id())).body(resposta);
    }

    @PutMapping("/{id}")
    public EspacoResponse editar(@PathVariable Long id, @Valid @RequestBody TrabalhoRequest request) {
        return espacos.editarTrabalho(atual.id(), id, request.nome(), request.cor());
    }

    @PutMapping("/{id}/cor")
    public EspacoResponse mudarCor(@PathVariable Long id, @Valid @RequestBody CorRequest request) {
        return espacos.mudarCor(atual.id(), id, request.cor());
    }

    @PostMapping("/{id}/arquivar") public EspacoResponse arquivar(@PathVariable Long id) { return espacos.arquivar(atual.id(), id); }
    @PostMapping("/{id}/reativar") public EspacoResponse reativar(@PathVariable Long id) { return espacos.reativar(atual.id(), id); }
}
