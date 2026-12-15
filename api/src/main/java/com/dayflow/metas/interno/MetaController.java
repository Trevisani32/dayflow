package com.dayflow.metas.interno;

import java.net.URI;
import java.util.List;

import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import com.dayflow.metas.interno.dto.EtapaRequest;
import com.dayflow.metas.interno.dto.MarcacaoDaEtapaRequest;
import com.dayflow.metas.interno.dto.MetaComRegistrosResponse;
import com.dayflow.metas.interno.dto.MetaEncontradaResponse;
import com.dayflow.metas.interno.dto.MetaRequest;
import com.dayflow.metas.interno.dto.MetaResponse;
import com.dayflow.metas.interno.dto.NovaMetaRequest;
import com.dayflow.metas.interno.dto.RegistroRequest;
import com.dayflow.metas.interno.dto.RegistroResponse;
import com.dayflow.metas.interno.dto.SituacaoRequest;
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
@RequestMapping("/api/metas")
public class MetaController {

    private final UsuarioAtual atual;
    private final ServicoDeMetas metas;

    public MetaController(UsuarioAtual atual, ServicoDeMetas metas) {
        this.atual = atual;
        this.metas = metas;
    }

    @GetMapping
    public List<MetaResponse> dosEspacos(@RequestParam(required = false) List<Long> espacos) {
        return metas.dosEspacos(atual.id(), espacos);
    }

    @GetMapping("/busca")
    public List<MetaEncontradaResponse> buscar(@RequestParam(defaultValue = "") String termo) {
        return metas.buscar(atual.id(), termo);
    }

    @GetMapping("/{id}")
    public MetaResponse obter(@PathVariable Long id) {
        return metas.obter(atual.id(), id);
    }

    @PostMapping
    public ResponseEntity<MetaResponse> criar(@Valid @RequestBody NovaMetaRequest pedido) {
        MetaResponse resposta = metas.criar(atual.id(), pedido);
        return ResponseEntity.created(URI.create("/api/metas/" + resposta.id())).body(resposta);
    }

    @PutMapping("/{id}")
    public MetaResponse editar(@PathVariable Long id, @Valid @RequestBody MetaRequest pedido) {
        return metas.editar(atual.id(), id, pedido);
    }

    @PutMapping("/{id}/situacao")
    public MetaResponse mudarSituacao(@PathVariable Long id, @Valid @RequestBody SituacaoRequest pedido) {
        return metas.mudarSituacao(atual.id(), id, pedido);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable Long id) {
        metas.excluir(atual.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/etapas")
    public MetaResponse adicionarEtapa(@PathVariable Long id, @Valid @RequestBody EtapaRequest pedido) {
        return metas.adicionarEtapa(atual.id(), id, pedido);
    }

    @PutMapping("/{id}/etapas/{etapaId}")
    public MetaResponse marcarEtapa(@PathVariable Long id, @PathVariable Long etapaId,
                                    @Valid @RequestBody MarcacaoDaEtapaRequest pedido) {
        return metas.marcarEtapa(atual.id(), id, etapaId, pedido);
    }

    @DeleteMapping("/{id}/etapas/{etapaId}")
    public MetaResponse removerEtapa(@PathVariable Long id, @PathVariable Long etapaId) {
        return metas.removerEtapa(atual.id(), id, etapaId);
    }

    @GetMapping("/{id}/registros")
    public List<RegistroResponse> registros(@PathVariable Long id) {
        return metas.registros(atual.id(), id);
    }

    @PostMapping("/{id}/registros")
    public MetaComRegistrosResponse registrar(@PathVariable Long id, @Valid @RequestBody RegistroRequest pedido) {
        return metas.registrar(atual.id(), id, pedido);
    }

    @DeleteMapping("/{id}/registros/{registroId}")
    public MetaComRegistrosResponse removerRegistro(@PathVariable Long id, @PathVariable Long registroId) {
        return metas.removerRegistro(atual.id(), id, registroId);
    }
}
