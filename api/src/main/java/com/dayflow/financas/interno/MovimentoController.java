package com.dayflow.financas.interno;

import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.financas.interno.dto.MovimentoDoMesResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/financas/movimento")
public class MovimentoController {
    private final UsuarioAtual atual; private final ServicoDeMovimento movimento;
    public MovimentoController(UsuarioAtual atual, ServicoDeMovimento movimento) { this.atual = atual; this.movimento = movimento; }
    @GetMapping public List<MovimentoDoMesResponse> porMes(@RequestParam(required = false) List<Long> espacos, @RequestParam(required = false) String de, @RequestParam(required = false) String ate) { return movimento.porMes(atual.id(), espacos, de, ate); }
}
