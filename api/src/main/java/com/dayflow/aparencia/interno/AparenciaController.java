package com.dayflow.aparencia.interno;

import com.dayflow.aparencia.interno.dto.AparenciaRequest;
import com.dayflow.aparencia.interno.dto.AparenciaResponse;
import com.dayflow.compartilhado.seguranca.UsuarioAtual;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/aparencia")
public class AparenciaController {

    private final UsuarioAtual atual;
    private final ServicoDeAparencia aparencia;

    public AparenciaController(UsuarioAtual atual, ServicoDeAparencia aparencia) {
        this.atual = atual;
        this.aparencia = aparencia;
    }

    @GetMapping public AparenciaResponse obter() { return aparencia.obter(atual.id()); }
    @PutMapping public AparenciaResponse alterar(@RequestBody AparenciaRequest request) { return aparencia.alterar(atual.id(), request); }

    @PostMapping("/fundo")
    public AparenciaResponse enviarImagem(@RequestParam(name = "arquivo", required = false) MultipartFile arquivo) {
        return aparencia.enviarImagem(atual.id(), arquivo);
    }

    @GetMapping(value = "/fundo/{chave}", produces = MediaType.IMAGE_JPEG_VALUE)
    public ResponseEntity<byte[]> imagem(@PathVariable String chave) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(java.time.Duration.ofDays(365)).cachePrivate().immutable())
                .contentType(MediaType.IMAGE_JPEG).body(aparencia.imagem(atual.id(), chave));
    }

    @DeleteMapping("/fundo") public AparenciaResponse removerImagem() { return aparencia.removerImagem(atual.id()); }
}
