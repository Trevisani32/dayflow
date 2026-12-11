package com.dayflow.acesso.interno;

import com.dayflow.compartilhado.email.CorpoDeEmail;
import com.dayflow.compartilhado.email.MensagemDeEmail;
import org.springframework.stereotype.Component;

@Component
public class ModelosDeEmail {
    private static final String COPIE = "Se o botão não funcionar, copie este endereço no navegador:";
    private final PropriedadesConta propriedades;
    public ModelosDeEmail(PropriedadesConta propriedades) { this.propriedades = propriedades; }
    public MensagemDeEmail confirmacaoDeCadastro(String para, String nome, String token) {
        String link = propriedades.urlBase() + "/confirmar-email#token=" + token;
        return CorpoDeEmail.comTitulo("Confirme seu e-mail")
                .paragrafo("Olá, " + primeiroNome(nome) + ". Falta só um passo para usar o DayFlow: confirme que este e-mail é seu.")
                .botao("Confirmar e-mail", link).pequeno("O link vale por 24 horas e só pode ser usado uma vez. " + COPIE).endereco(link)
                .rodape("Você recebeu este e-mail porque alguém criou uma conta no DayFlow com este endereço. Se não foi você, ignore: o cadastro é apagado em 7 dias.")
                .para(para, "Confirme seu e-mail no DayFlow");
    }
    public MensagemDeEmail redefinicaoDeSenha(String para, String nome, String token) {
        String link = propriedades.urlBase() + "/redefinir-senha#token=" + token;
        return CorpoDeEmail.comTitulo("Redefinir sua senha")
                .paragrafo("Olá, " + primeiroNome(nome) + ". Recebemos um pedido para criar uma senha nova para a sua conta.")
                .botao("Criar senha nova", link).pequeno("O link vale por 30 minutos e só pode ser usado uma vez. Ao salvar a senha nova, todas as sessões abertas são encerradas. " + COPIE).endereco(link)
                .rodape("Se não foi você, ignore este e-mail: a sua senha continua a mesma.")
                .para(para, "Redefinir sua senha do DayFlow");
    }
    public MensagemDeEmail tentativaDeCadastro(String para, String nome) {
        return CorpoDeEmail.comTitulo("Tentativa de cadastro com o seu e-mail")
                .paragrafo("Olá, " + primeiroNome(nome) + ". Alguém tentou criar uma conta no DayFlow com este e-mail. Se foi você, é só entrar ou redefinir a senha. Se não foi, ignore.")
                .botao("Entrar", propriedades.urlBase() + "/entrar").link("Esqueci a senha", propriedades.urlBase() + "/esqueci-a-senha")
                .para(para, "Tentativa de cadastro com o seu e-mail");
    }
    static String primeiroNome(String nome) { String limpo = nome == null ? "" : nome.strip(); String primeiro = limpo.isEmpty() ? "" : limpo.split("\\s+")[0]; return primeiro.matches("[\\p{L}\\p{M}'’-]{1,40}") ? primeiro : "Usuário"; }
}
