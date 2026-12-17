CREATE TABLE preferencias_de_lembrete (
    usuario_id BIGINT PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,
    eventos BOOLEAN NOT NULL,
    eventos_minutos SMALLINT NOT NULL CHECK (eventos_minutos IN (5, 15, 30, 60)),
    atividades BOOLEAN NOT NULL,
    atividades_quando VARCHAR(10) NOT NULL CHECK (atividades_quando IN ('NO_DIA', 'NA_VESPERA')),
    contas BOOLEAN NOT NULL,
    contas_quando VARCHAR(10) NOT NULL CHECK (contas_quando IN ('NO_DIA', 'NA_VESPERA')),
    metas BOOLEAN NOT NULL,
    metas_quando VARCHAR(10) NOT NULL CHECK (metas_quando IN ('NO_DIA', 'NA_VESPERA')),
    hora_dos_lembretes SMALLINT NOT NULL CHECK (hora_dos_lembretes BETWEEN 5 AND 22),
    resumo BOOLEAN NOT NULL,
    hora_do_resumo SMALLINT NOT NULL CHECK (hora_do_resumo BETWEEN 5 AND 22),
    atualizado_em TIMESTAMPTZ NOT NULL
);

CREATE TABLE aparelhos_de_push (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    endpoint VARCHAR(1000) NOT NULL,
    p256dh VARCHAR(100) NOT NULL,
    auth VARCHAR(40) NOT NULL,
    chave_vapid VARCHAR(100) NOT NULL,
    falhas_seguidas INTEGER NOT NULL DEFAULT 0 CHECK (falhas_seguidas >= 0),
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    ultimo_envio_em TIMESTAMPTZ
);

CREATE UNIQUE INDEX ux_aparelhos_de_push_endpoint ON aparelhos_de_push (endpoint);
CREATE INDEX ix_aparelhos_de_push_usuario ON aparelhos_de_push (usuario_id);

CREATE TABLE lembretes_enviados (
    usuario_id BIGINT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    chave VARCHAR(80) NOT NULL,
    momento TIMESTAMPTZ NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (usuario_id, chave)
);

CREATE INDEX ix_lembretes_enviados_criado_em ON lembretes_enviados (criado_em);
