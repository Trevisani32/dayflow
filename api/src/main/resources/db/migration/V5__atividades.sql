CREATE TABLE atividades (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    titulo VARCHAR(120) NOT NULL,
    titulo_busca VARCHAR(240) NOT NULL,
    descricao VARCHAR(2000),
    prazo DATE,
    prazo_hora TIME,
    prioridade VARCHAR(5) NOT NULL CHECK (prioridade IN ('BAIXA', 'MEDIA', 'ALTA')),
    coluna VARCHAR(7) NOT NULL CHECK (coluna IN ('A_FAZER', 'FAZENDO', 'FEITO')),
    posicao BIGINT NOT NULL,
    iniciada_em TIMESTAMPTZ,
    concluida_em TIMESTAMPTZ,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_atividades_hora_com_data CHECK (prazo_hora IS NULL OR prazo IS NOT NULL),
    CONSTRAINT ck_atividades_conclusao_no_feito CHECK ((coluna = 'FEITO') = (concluida_em IS NOT NULL))
);

CREATE INDEX ix_atividades_quadro ON atividades (espaco_id, coluna, posicao);
CREATE INDEX ix_atividades_concluidas ON atividades (espaco_id, concluida_em) WHERE coluna = 'FEITO';
CREATE INDEX ix_atividades_criado_por ON atividades (criado_por);

CREATE TABLE atividade_itens (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    atividade_id BIGINT NOT NULL REFERENCES atividades (id) ON DELETE CASCADE,
    texto VARCHAR(200) NOT NULL,
    feito BOOLEAN NOT NULL,
    posicao INTEGER NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_atividade_itens_atividade ON atividade_itens (atividade_id, posicao);

CREATE TABLE atividade_etiquetas (
    atividade_id BIGINT NOT NULL REFERENCES atividades (id) ON DELETE CASCADE,
    posicao INTEGER NOT NULL,
    nome VARCHAR(30) NOT NULL,
    PRIMARY KEY (atividade_id, posicao)
);
