package com.dayflow.financas.interno;

import java.net.URI;
import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.financas.interno.dto.CategoriaResponse;
import com.dayflow.financas.interno.dto.NomeDaCategoriaRequest;
import com.dayflow.financas.interno.dto.NovaCategoriaRequest;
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
@RequestMapping("/api/financas/categorias")
public class CategoriaFinanceiraController {
    private final UsuarioAtual atual; private final ServicoDeCategorias categorias;
    public CategoriaFinanceiraController(UsuarioAtual atual, ServicoDeCategorias categorias) { this.atual = atual; this.categorias = categorias; }
    @GetMapping public List<CategoriaResponse> listar(@RequestParam(required = false) List<Long> espacos) { return categorias.listar(atual.id(), espacos); }
    @PostMapping public ResponseEntity<CategoriaResponse> criar(@Valid @RequestBody NovaCategoriaRequest pedido) { CategoriaResponse resposta = categorias.criar(atual.id(), pedido); return ResponseEntity.created(URI.create("/api/financas/categorias/" + resposta.id())).body(resposta); }
    @PutMapping("/{id}") public CategoriaResponse renomear(@PathVariable Long id, @Valid @RequestBody NomeDaCategoriaRequest pedido) { return categorias.renomear(atual.id(), id, pedido); }
    @PostMapping("/{id}/arquivar") public CategoriaResponse arquivar(@PathVariable Long id) { return categorias.arquivar(atual.id(), id); }
    @PostMapping("/{id}/reativar") public CategoriaResponse reativar(@PathVariable Long id) { return categorias.reativar(atual.id(), id); }
    @DeleteMapping("/{id}") public ResponseEntity<Void> excluir(@PathVariable Long id) { categorias.excluir(atual.id(), id); return ResponseEntity.noContent().build(); }
}
