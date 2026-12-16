package com.dayflow.financas.interno;

import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.financas.interno.dto.LimiteResponse;
import com.dayflow.financas.interno.dto.OrcamentoRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/financas/orcamento")
public class OrcamentoController {
    private final UsuarioAtual atual; private final ServicoDoOrcamento orcamento;
    public OrcamentoController(UsuarioAtual atual, ServicoDoOrcamento orcamento) { this.atual = atual; this.orcamento = orcamento; }
    @GetMapping public List<LimiteResponse> listar(@RequestParam(required = false) List<Long> espacos) { return orcamento.listar(atual.id(), espacos); }
    @PutMapping public List<LimiteResponse> salvar(@Valid @RequestBody OrcamentoRequest pedido) { return orcamento.salvar(atual.id(), pedido); }
}
