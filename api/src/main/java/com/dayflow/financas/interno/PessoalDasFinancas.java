package com.dayflow.financas.interno;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import com.dayflow.compartilhado.erro.CampoInvalidoException;
import com.dayflow.compartilhado.erro.RegraDeNegocioException;
import com.dayflow.espacos.AcessoAoEspaco;
import com.dayflow.espacos.EspacoResumo;
import com.dayflow.espacos.EspacosDoUsuario;
import com.dayflow.espacos.TipoDeEspaco;
import org.springframework.stereotype.Component;

@Component
public class PessoalDasFinancas {
    private final EspacosDoUsuario espacos;
    private final AcessoAoEspaco acesso;
    public PessoalDasFinancas(EspacosDoUsuario espacos, AcessoAoEspaco acesso) { this.espacos = espacos; this.acesso = acesso; }
    public Long exigirParaGravar(Long usuarioId, Long espacoId) {
        EspacoResumo espaco = acesso.exigirParaGravar(usuarioId, espacoId, "espacoId");
        if (espaco.tipo() != TipoDeEspaco.PESSOAL) {
            throw new RegraDeNegocioException("As finanças ficam só no espaço Pessoal.", "FINANCAS_SO_NO_PESSOAL").com("campo", "espacoId");
        }
        return espaco.id();
    }
    public Set<Long> filtro(Long usuarioId, Collection<Long> pedidos) {
        if (pedidos == null || pedidos.isEmpty() || pedidos.stream().anyMatch(java.util.Objects::isNull)) {
            throw new CampoInvalidoException("espacos", "Escolha ao menos um espaço.");
        }
        Set<Long> ids = new HashSet<>(espacos.filtro(usuarioId, pedidos));
        ids.retainAll(pessoais(espacos.todos(usuarioId)));
        return ids;
    }
    public Set<Long> todosDoUsuario(Long usuarioId) { return espacos.filtro(usuarioId, List.of()); }
    public Set<Long> ativosPessoais(Long usuarioId) { return pessoais(espacos.ativos(usuarioId)); }
    private Set<Long> pessoais(List<EspacoResumo> lista) {
        return lista.stream().filter(espaco -> espaco.tipo() == TipoDeEspaco.PESSOAL).map(EspacoResumo::id).collect(java.util.stream.Collectors.toSet());
    }
}
