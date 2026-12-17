package com.dayflow.lembretes.interno;

import java.util.Map;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.lembretes.interno.dto.ConfiguracaoResponse;
import com.dayflow.lembretes.interno.dto.ConferenciaResponse;
import com.dayflow.lembretes.interno.dto.EndpointRequest;
import com.dayflow.lembretes.interno.dto.InscricaoRequest;
import com.dayflow.lembretes.interno.dto.PreferenciasRequest;
import com.dayflow.lembretes.interno.dto.PreferenciasResponse;
import com.dayflow.lembretes.interno.dto.TesteResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/lembretes")
class LembretesController {
    private final UsuarioAtual atual;
    private final ServicoDeLembretes lembretes;
    LembretesController(UsuarioAtual atual, ServicoDeLembretes lembretes) { this.atual = atual; this.lembretes = lembretes; }
    @GetMapping ConfiguracaoResponse configuracao() { return lembretes.configuracao(atual.id()); }
    @PutMapping("/preferencias") PreferenciasResponse preferencias(@RequestBody(required = false) PreferenciasRequest pedido) { return lembretes.alterarPreferencias(atual.id(), pedido); }
    @PostMapping("/aparelhos") ResponseEntity<Void> inscrever(@RequestBody(required = false) InscricaoRequest pedido) { lembretes.inscrever(atual.id(), pedido); return ResponseEntity.noContent().build(); }
    @PostMapping("/aparelhos/conferir") ConferenciaResponse conferir(@RequestBody(required = false) InscricaoRequest pedido) { return lembretes.conferir(atual.id(), pedido); }
    @PostMapping("/aparelhos/remover") ResponseEntity<Void> remover(@RequestBody(required = false) EndpointRequest pedido) { lembretes.remover(atual.id(), pedido); return ResponseEntity.noContent().build(); }
    @PostMapping("/aparelhos/teste") TesteResponse teste(@RequestBody(required = false) EndpointRequest pedido) { return lembretes.testar(atual.id(), pedido); }
}
