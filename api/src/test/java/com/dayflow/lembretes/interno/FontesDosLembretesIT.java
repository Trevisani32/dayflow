package com.dayflow.lembretes.interno;

import java.time.LocalDate;
import java.util.List;

import com.dayflow.atividades.PrazosDasAtividades;
import com.dayflow.calendario.OcorrenciasDoCalendario;
import com.dayflow.financas.interno.BaseDeIntegracaoComEspiaoDeLancamentos;
import com.dayflow.metas.PrazosDasMetas;
import com.dayflow.financas.VencimentosDasContas;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

class FontesDosLembretesIT extends BaseDeIntegracaoComEspiaoDeLancamentos {
    private static final LocalDate DIA = LocalDate.of(2030, 1, 10);
    @Autowired private OcorrenciasDoCalendario eventos;
    @Autowired private PrazosDasAtividades atividades;
    @Autowired private PrazosDasMetas metas;
    @Autowired private VencimentosDasContas contas;

    @Test void eventoUnicoNoPeriodoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); evento(u,pessoal(u),"Unico",DIA,null,null); assertThat(eventos.daPessoaEntre(u.id(),DIA,DIA)).extracting(e->e.titulo()).containsExactly("Unico"); }
    @Test void eventoForaDoPeriodoNaoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); evento(u,pessoal(u),"Fora",DIA.plusDays(1),null,null); assertThat(eventos.daPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void repeticaoSemanalExpandeNosDias() { UsuarioDeTeste u=usuariosDeTeste.criar(); evento(u,pessoal(u),"Serie",DIA,"SEMANAL",DIA.plusWeeks(2)); assertThat(eventos.daPessoaEntre(u.id(),DIA,DIA.plusWeeks(2))).hasSize(3); }
    @Test void repeticaoRespeitaDataFinal() { UsuarioDeTeste u=usuariosDeTeste.criar(); evento(u,pessoal(u),"Fim",DIA,"DIARIA",DIA.plusDays(1)); assertThat(eventos.daPessoaEntre(u.id(),DIA,DIA.plusDays(3))).hasSize(2); }
    @Test void eventoDeDiaInteiroTemInicioNulo() { UsuarioDeTeste u=usuariosDeTeste.criar(); evento(u,pessoal(u),"Dia",DIA,null,null); assertThat(eventos.daPessoaEntre(u.id(),DIA,DIA)).singleElement().satisfies(e->assertThat(e.inicio()).isNull()); }
    @Test void atividadeAFazerComPrazoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); atividade(u,pessoal(u),"A",DIA,"A_FAZER"); assertThat(atividades.abertasDaPessoaEntre(u.id(),DIA,DIA)).extracting(a->a.titulo()).contains("A"); }
    @Test void atividadeFazendoComPrazoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); atividade(u,pessoal(u),"F",DIA,"FAZENDO"); assertThat(atividades.abertasDaPessoaEntre(u.id(),DIA,DIA)).extracting(a->a.titulo()).contains("F"); }
    @Test void atividadeFeitaNaoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); atividade(u,pessoal(u),"Feita",DIA,"FEITO"); assertThat(atividades.abertasDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void atividadeSemPrazoNaoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); atividade(u,pessoal(u),"Sem",null,"A_FAZER"); assertThat(atividades.abertasDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void metaAtivaComPrazoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); meta(u,pessoal(u),"Ativa",DIA,"ATIVA"); assertThat(metas.ativasDaPessoaEntre(u.id(),DIA,DIA)).extracting(m->m.titulo()).contains("Ativa"); }
    @Test void metaPausadaNaoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); meta(u,pessoal(u),"Pausada",DIA,"PAUSADA"); assertThat(metas.ativasDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void metaConcluidaNaoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); meta(u,pessoal(u),"Concluida",DIA,"CONCLUIDA"); assertThat(metas.ativasDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void metaAbandonadaNaoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); meta(u,pessoal(u),"Abandonada",DIA,"ABANDONADA"); assertThat(metas.ativasDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void contaFixaAbertaEntraEPagaNaoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); long conta=conta(u,pessoal(u),"Luz",10,DIA.withDayOfMonth(1),null); assertThat(contas.abertosDaPessoaEntre(u.id(),DIA,DIA)).extracting(c->c.descricao()).containsExactly("Luz"); pagamento(u,conta,DIA); assertThat(contas.abertosDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void contaEncerradaAntesDoPeriodoNaoEntra() { UsuarioDeTeste u=usuariosDeTeste.criar(); conta(u,pessoal(u),"Antiga",10,DIA.minusMonths(2).withDayOfMonth(1),DIA.minusMonths(1).withDayOfMonth(1)); assertThat(contas.abertosDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void vencimentoNoDiaTrintaEUmaCaiNoUltimoDiaDeFevereiro() { UsuarioDeTeste u=usuariosDeTeste.criar(); conta(u,pessoal(u),"Fim",31,LocalDate.of(2030,2,1),null); assertThat(contas.abertosDaPessoaEntre(u.id(),LocalDate.of(2030,2,28),LocalDate.of(2030,2,28))).singleElement().satisfies(c->assertThat(c.vencimento()).isEqualTo(LocalDate.of(2030,2,28))); }
    @Test void contaInseridaNoTrabalhoNaoEntraMesmoComEspacoAtivo() { UsuarioDeTeste u=usuariosDeTeste.criar(); conta(u,pessoal(u),"Pessoal",10,DIA.withDayOfMonth(1),null); conta(u,trabalho(u),"Trabalho",10,DIA.withDayOfMonth(1),null); assertThat(contas.abertosDaPessoaEntre(u.id(),DIA,DIA)).extracting(c->c.descricao()).containsExactly("Pessoal"); }
    @Test void fontesIsolamPessoas() { UsuarioDeTeste a=usuariosDeTeste.criar(),b=usuariosDeTeste.criar(); evento(a,pessoal(a),"A",DIA,null,null); atividade(a,pessoal(a),"A",DIA,"A_FAZER"); meta(a,pessoal(a),"A",DIA,"ATIVA"); conta(a,pessoal(a),"A",10,DIA.withDayOfMonth(1),null); assertThat(eventos.daPessoaEntre(b.id(),DIA,DIA)).isEmpty(); assertThat(atividades.abertasDaPessoaEntre(b.id(),DIA,DIA)).isEmpty(); assertThat(metas.ativasDaPessoaEntre(b.id(),DIA,DIA)).isEmpty(); assertThat(contas.abertosDaPessoaEntre(b.id(),DIA,DIA)).isEmpty(); }
    @Test void trabalhoArquivadoNaoApareceNasFontes() { UsuarioDeTeste u=usuariosDeTeste.criar(); long trabalho=trabalho(u); evento(u,trabalho,"Arquivado",DIA,null,null); atividade(u,trabalho,"Arquivada",DIA,"A_FAZER"); meta(u,trabalho,"Arquivada",DIA,"ATIVA"); api.acao(u,"/api/espacos/{id}/arquivar",trabalho); assertThat(eventos.daPessoaEntre(u.id(),DIA,DIA)).isEmpty(); assertThat(atividades.abertasDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); assertThat(metas.ativasDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void fonteDeEventosNaoIncluiTrabalhoArquivadoNoBanco() { UsuarioDeTeste u=usuariosDeTeste.criar(); long espaco=trabalho(u); evento(u,espaco,"Arquivado no banco",DIA,null,null); jdbc.update("update espacos set arquivado_em=now() where id=?",espaco); assertThat(eventos.daPessoaEntre(u.id(),DIA,DIA)).isEmpty(); }
    @Test void pessoalSemContaFixaNaoConsultaLancamentos() { UsuarioDeTeste u=usuariosDeTeste.criar(); limparInteracoesDosLancamentos(); assertThat(contas.abertosDaPessoaEntre(u.id(),DIA,DIA)).isEmpty(); verificarNenhumaConsultaDeLancamentos(); }

    private void evento(UsuarioDeTeste u,long espaco,String titulo,LocalDate data,String repeticao,LocalDate ate) { jdbc.update("insert into eventos (espaco_id,criado_por,titulo,titulo_busca,data,repeticao,repete_ate,criado_em,atualizado_em) values (?,?,?,?,?,?,?,now(),now())",espaco,u.id(),titulo,titulo.toLowerCase(),data,repeticao,ate); }
    private void atividade(UsuarioDeTeste u,long espaco,String titulo,LocalDate prazo,String coluna) { jdbc.update("insert into atividades (espaco_id,criado_por,titulo,titulo_busca,prazo,prioridade,coluna,posicao,concluida_em,criado_em,atualizado_em) values (?,?,?,?,?,'MEDIA',?,0,case when ?='FEITO' then now() else null end,now(),now())",espaco,u.id(),titulo,titulo.toLowerCase(),prazo,coluna,coluna); }
    private void meta(UsuarioDeTeste u,long espaco,String titulo,LocalDate prazo,String situacao) { jdbc.update("insert into metas (espaco_id,criado_por,titulo,titulo_busca,prazo,medida,situacao,criado_em,atualizado_em) values (?,?,?,?,?,'ETAPAS',?,now(),now())",espaco,u.id(),titulo,titulo.toLowerCase(),prazo,situacao); }
    private long conta(UsuarioDeTeste u,long espaco,String descricao,int dia,LocalDate primeiro,LocalDate ultimo) { long categoria=jdbc.queryForObject("insert into categorias_financeiras (espaco_id,criado_por,tipo,nome,nome_busca,criado_em,atualizado_em) values (?,?,'DESPESA',?,?,now(),now()) returning id",Long.class,espaco,u.id(),"Categoria "+descricao,("categoria "+descricao).toLowerCase()); return jdbc.queryForObject("insert into contas_fixas (espaco_id,criado_por,categoria_id,descricao,descricao_busca,valor,valor_varia,dia_vencimento,primeiro_mes,ultimo_mes,criado_em,atualizado_em) values (?,?,?,?,?,1,false,?,?,?,now(),now()) returning id",Long.class,espaco,u.id(),categoria,descricao,descricao.toLowerCase(),dia,primeiro,ultimo); }
    private void pagamento(UsuarioDeTeste u,long conta,LocalDate mes) { long espaco=jdbc.queryForObject("select espaco_id from contas_fixas where id=?",Long.class,conta); long categoria=jdbc.queryForObject("select categoria_id from contas_fixas where id=?",Long.class,conta); jdbc.update("insert into lancamentos (espaco_id,criado_por,tipo,valor,data,categoria_id,descricao,descricao_busca,conta_fixa_id,mes_da_conta,criado_em,atualizado_em) values (?,?,'DESPESA',1,?,?, 'Pago','pago',?,?,now(),now())",espaco,u.id(),mes,categoria,conta,mes.withDayOfMonth(1)); }
    private long pessoal(UsuarioDeTeste u) { return api.json(api.get(u,"/api/espacos")).get(0).get("id").asLong(); }
    private long trabalho(UsuarioDeTeste u) { return api.json(api.get(u,"/api/espacos")).get(1).get("id").asLong(); }
}
