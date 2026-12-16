package com.dayflow.financas.interno;

import java.net.URI;
import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.financas.interno.dto.LancamentoRequest;
import com.dayflow.financas.interno.dto.LancamentoResponse;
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
@RequestMapping("/api/financas/lancamentos")
public class LancamentoController {
    private final UsuarioAtual atual; private final ServicoDeLancamentos lancamentos;
    public LancamentoController(UsuarioAtual atual, ServicoDeLancamentos lancamentos) { this.atual = atual; this.lancamentos = lancamentos; }
    @GetMapping public List<LancamentoResponse> doMes(@RequestParam(required = false) List<Long> espacos, @RequestParam(required = false) String mes) { return lancamentos.doMes(atual.id(), espacos, mes); }
    @GetMapping("/{id}") public LancamentoResponse obter(@PathVariable Long id) { return lancamentos.obter(atual.id(), id); }
    @PostMapping public ResponseEntity<LancamentoResponse> criar(@Valid @RequestBody LancamentoRequest pedido) { LancamentoResponse resposta = lancamentos.criar(atual.id(), pedido); return ResponseEntity.created(URI.create("/api/financas/lancamentos/" + resposta.id())).body(resposta); }
    @PutMapping("/{id}") public LancamentoResponse editar(@PathVariable Long id, @Valid @RequestBody LancamentoRequest pedido) { return lancamentos.editar(atual.id(), id, pedido); }
    @DeleteMapping("/{id}") public ResponseEntity<Void> excluir(@PathVariable Long id) { lancamentos.excluir(atual.id(), id); return ResponseEntity.noContent().build(); }
}
