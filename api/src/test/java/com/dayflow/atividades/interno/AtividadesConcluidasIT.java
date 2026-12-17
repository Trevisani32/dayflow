package com.dayflow.atividades.interno;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

import com.dayflow.suporte.ApiDeTeste;
import com.dayflow.suporte.IntegracaoBase;
import com.dayflow.suporte.UsuariosDeTeste.UsuarioDeTeste;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;

class AtividadesConcluidasIT extends IntegracaoBase {
    @Test void retornaConcluidasOrdenadasComEtiquetas() { UsuarioDeTeste u=usuariosDeTeste.criar(); long e=pessoal(u); long b=inserir(e,u.id(),"B",Instant.parse("2026-12-15T13:00:00Z"),"z", "a"); long a=inserir(e,u.id(),"A",Instant.parse("2026-12-15T12:00:00Z"),"casa"); JsonNode r=api.json(periodo(u,e,"2026-12-15","2026-12-15")); assertThat(r.valueStream().toList()).extracting(x->x.get("id").asLong()).containsExactly(a,b); assertThat(r.get(0).get("etiquetas").get(0).asString()).isEqualTo("casa"); }
    @Test void abertasFicamFora() { UsuarioDeTeste u=usuariosDeTeste.criar(); long e=pessoal(u); api.post(u,"/api/atividades","{\"espacoId\":"+e+",\"titulo\":\"Aberta\"}"); assertThat(api.json(periodo(u,e,"2026-12-15","2026-12-15"))).isEmpty(); }
    @Test void dataUsaInicioDoDiaDeSaoPaulo() { UsuarioDeTeste u=usuariosDeTeste.criar(); long e=pessoal(u); inserir(e,u.id(),"Vespera",Instant.parse("2026-12-15T01:00:00Z")); inserir(e,u.id(),"Noite",Instant.parse("2026-12-16T02:30:00Z")); assertThat(api.json(periodo(u,e,"2026-12-15","2026-12-15"))).extracting(item -> item.get("titulo").asString()).containsExactly("Noite"); }
    @Test void limitesDeESaoInclusivos() { UsuarioDeTeste u=usuariosDeTeste.criar(); long e=pessoal(u); inserir(e,u.id(),"Inicio",Instant.parse("2026-12-15T03:00:00Z")); inserir(e,u.id(),"Fim",Instant.parse("2026-12-16T02:59:59Z")); assertThat(api.json(periodo(u,e,"2026-12-15","2026-12-15"))).hasSize(2); }
    @Test void filtrosInvalidosCobremR1AR5() { UsuarioDeTeste u=usuariosDeTeste.criar(); long e=pessoal(u); ApiDeTeste.assertCampo(api.get(u,"/api/atividades/concluidas?de=2026-01-01&ate=2026-01-02"),"espacos","Escolha ao menos um espaço."); ApiDeTeste.assertCampo(api.get(u,"/api/atividades/concluidas?espacos={e}&ate=2026-01-01",e),"de","Escolha o começo do período."); ApiDeTeste.assertCampo(api.get(u,"/api/atividades/concluidas?espacos={e}&de=2026-01-01",e),"ate","Escolha o fim do período."); ApiDeTeste.assertCampo(periodo(u,e,"2026-03-26","2026-01-01"),"ate","O fim do período não pode ser antes do começo."); ApiDeTeste.assertCampo(periodo(u,e,"2026-01-01","2026-03-26"),"ate","Escolha um período de até 84 dias."); assertThat(periodo(u,e,"2026-01-01","2026-03-25")).hasStatus(200); }
    @Test void espacoAlheioDaQuatrocentosEQuatro() { UsuarioDeTeste a=usuariosDeTeste.criar(),b=usuariosDeTeste.criar(); assertThat(periodo(b,pessoal(a),"2026-01-01","2026-01-01")).hasStatus(404); }
    @Test void tetoDeTresMilEImposto() { UsuarioDeTeste u=usuariosDeTeste.criar(); long e=pessoal(u); for(int i=0;i<3001;i++) inserir(e,u.id(),"x"+i,Instant.parse("2026-12-15T12:00:00Z")); assertThat(periodo(u,e,"2026-12-15","2026-12-15")).hasStatus(422).bodyJson().extractingPath("codigo").isEqualTo("PERIODO_CHEIO"); }
    @Test void espacoArquivadoPermaneceNoHistorico() { UsuarioDeTeste u=usuariosDeTeste.criar(); long e=trabalho(u); inserir(e,u.id(),"Historico",Instant.parse("2026-12-15T12:00:00Z")); api.acao(u,"/api/espacos/{id}/arquivar",e); assertThat(api.json(periodo(u,e,"2026-12-15","2026-12-15"))).hasSize(1); }
    @Test void camposDoContratoSaoPublicados() { UsuarioDeTeste u=usuariosDeTeste.criar(); long e=pessoal(u); inserir(e,u.id(),"Contrato",Instant.parse("2026-12-15T12:00:00Z")); assertThat(api.json(periodo(u,e,"2026-12-15","2026-12-15")).get(0).propertyNames()).containsExactlyInAnyOrder("id","espacoId","titulo","prazo","etiquetas","iniciadaEm","concluidaEm","criadoEm"); }
    @Test void anoForaDaFaixaERecusado() { UsuarioDeTeste u=usuariosDeTeste.criar(); ApiDeTeste.assertCampo(periodo(u,pessoal(u),"1999-12-31","2000-01-01"),"de","Escolha uma data entre 2000 e 2100."); }
    private long inserir(long e,long u,String t,Instant c,String... etiquetas){Long id=jdbc.queryForObject("insert into atividades (espaco_id,criado_por,titulo,titulo_busca,prioridade,coluna,posicao,iniciada_em,concluida_em,criado_em,atualizado_em) values (?,?,?,?,'MEDIA','FEITO',0,?,?,?,?) returning id",Long.class,e,u,t,t.toLowerCase(),Timestamp.from(c.minusSeconds(3600)),Timestamp.from(c),Timestamp.from(c.minusSeconds(7200)),Timestamp.from(c)); for(int i=0;i<etiquetas.length;i++)jdbc.update("insert into atividade_etiquetas (atividade_id,posicao,nome) values (?,?,?)",id,i,etiquetas[i]);return id;} private long pessoal(UsuarioDeTeste u){return api.json(api.get(u,"/api/espacos")).get(0).get("id").asLong();}private long trabalho(UsuarioDeTeste u){return api.json(api.get(u,"/api/espacos")).get(1).get("id").asLong();}private org.springframework.test.web.servlet.assertj.MvcTestResult periodo(UsuarioDeTeste u,long e,String d,String a){return api.get(u,"/api/atividades/concluidas?espacos={e}&de={d}&ate={a}",e,d,a);}
}
