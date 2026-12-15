CREATE TABLE sonhos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    nome VARCHAR(60) NOT NULL,
    nome_busca VARCHAR(120) NOT NULL,
    descricao VARCHAR(160),
    ilustracao VARCHAR(8) NOT NULL CHECK (ilustracao IN ('MONTANHA', 'CASA')),
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_sonhos_espaco ON sonhos (espaco_id, criado_em);
CREATE INDEX ix_sonhos_criado_por ON sonhos (criado_por);

CREATE TABLE metas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    sonho_id BIGINT REFERENCES sonhos (id) ON DELETE SET NULL,
    titulo VARCHAR(80) NOT NULL,
    titulo_busca VARCHAR(160) NOT NULL,
    prazo DATE,
    medida VARCHAR(6) NOT NULL CHECK (medida IN ('ETAPAS', 'NUMERO')),
    situacao VARCHAR(10) NOT NULL CHECK (situacao IN ('ATIVA', 'PAUSADA', 'CONCLUIDA', 'ABANDONADA')),
    unidade VARCHAR(20),
    alvo NUMERIC(12, 2) CHECK (alvo > 0),
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_metas_medida CHECK (
        (medida = 'NUMERO' AND unidade IS NOT NULL AND alvo IS NOT NULL)
        OR (medida = 'ETAPAS' AND unidade IS NULL AND alvo IS NULL)
    )
);

CREATE INDEX ix_metas_espaco ON metas (espaco_id, criado_em);
CREATE INDEX ix_metas_criado_por ON metas (criado_por);
CREATE INDEX ix_metas_sonho ON metas (sonho_id);

CREATE TABLE meta_etapas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    meta_id BIGINT NOT NULL REFERENCES metas (id) ON DELETE CASCADE,
    texto VARCHAR(200) NOT NULL,
    feito BOOLEAN NOT NULL,
    posicao INTEGER NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_meta_etapas_meta ON meta_etapas (meta_id, posicao);

CREATE TABLE meta_registros (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    meta_id BIGINT NOT NULL REFERENCES metas (id) ON DELETE CASCADE,
    data DATE NOT NULL,
    valor NUMERIC(12, 2) NOT NULL CHECK (valor >= 0),
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_meta_registros_dia UNIQUE (meta_id, data)
);
