package com.dayflow.financas.interno;

import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.financas.interno.dto.FinancaEncontradaResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/financas/busca")
public class BuscaDasFinancasController {
    private final UsuarioAtual atual; private final ServicoDeBuscaDasFinancas busca;
    public BuscaDasFinancasController(UsuarioAtual atual, ServicoDeBuscaDasFinancas busca) { this.atual = atual; this.busca = busca; }
    @GetMapping public List<FinancaEncontradaResponse> buscar(@RequestParam(required = false) String termo) { return busca.buscar(atual.id(), termo); }
}
