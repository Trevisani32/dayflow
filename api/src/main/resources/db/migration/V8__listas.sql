CREATE TABLE listas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    nome VARCHAR(60) NOT NULL,
    nome_busca VARCHAR(120) NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_listas_espaco ON listas (espaco_id, criado_em);
CREATE INDEX ix_listas_criado_por ON listas (criado_por);

CREATE TABLE lista_itens (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lista_id BIGINT NOT NULL REFERENCES listas (id) ON DELETE CASCADE,
    texto VARCHAR(200) NOT NULL,
    feito BOOLEAN NOT NULL,
    posicao INTEGER NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_lista_itens_lista ON lista_itens (lista_id, posicao);
