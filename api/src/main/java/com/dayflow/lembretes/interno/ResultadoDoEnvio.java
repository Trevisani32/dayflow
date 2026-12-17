package com.dayflow.lembretes.interno;

enum ResultadoDoEnvio {
    ENTREGUE, EXPIRADO, RECUSADO, TEMPORARIO, INVALIDO, ERRO;

    static ResultadoDoEnvio doStatus(int status) {
        if (status >= 200 && status < 300) return ENTREGUE;
        if (status == 404 || status == 410) return EXPIRADO;
        if (status == 400 || status == 401 || status == 403 || status == 413) return RECUSADO;
        return TEMPORARIO;
    }
}
