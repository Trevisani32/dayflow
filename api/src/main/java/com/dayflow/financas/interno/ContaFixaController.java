package com.dayflow.financas.interno;

import java.net.URI;
import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.financas.interno.dto.ContaFixaRequest;
import com.dayflow.financas.interno.dto.ContaFixaResponse;
import com.dayflow.financas.interno.dto.LancamentoResponse;
import com.dayflow.financas.interno.dto.NovaContaFixaRequest;
import com.dayflow.financas.interno.dto.PagamentoRequest;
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
@RequestMapping("/api/financas/contas-fixas")
public class ContaFixaController {
    private final UsuarioAtual atual; private final ServicoDeContasFixas contas;
    public ContaFixaController(UsuarioAtual atual, ServicoDeContasFixas contas) { this.atual = atual; this.contas = contas; }
    @GetMapping public List<ContaFixaResponse> listar(@RequestParam(required = false) List<Long> espacos, @RequestParam(required = false) String de, @RequestParam(required = false) String ate) { return contas.listar(atual.id(), espacos, de, ate); }
    @PostMapping public ResponseEntity<ContaFixaResponse> criar(@Valid @RequestBody NovaContaFixaRequest pedido) { ContaFixaResponse resposta = contas.criar(atual.id(), pedido); return ResponseEntity.created(URI.create("/api/financas/contas-fixas/" + resposta.id())).body(resposta); }
    @PutMapping("/{id}") public ContaFixaResponse editar(@PathVariable Long id, @Valid @RequestBody ContaFixaRequest pedido) { return contas.editar(atual.id(), id, pedido); }
    @DeleteMapping("/{id}") public ResponseEntity<Void> excluir(@PathVariable Long id) { contas.excluir(atual.id(), id); return ResponseEntity.noContent().build(); }
    @PostMapping("/{id}/pagamentos") public ResponseEntity<LancamentoResponse> pagar(@PathVariable Long id, @Valid @RequestBody PagamentoRequest pedido) { LancamentoResponse resposta = contas.pagar(atual.id(), id, pedido); return ResponseEntity.created(URI.create("/api/financas/lancamentos/" + resposta.id())).body(resposta); }
}
