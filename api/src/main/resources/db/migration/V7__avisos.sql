CREATE TABLE avisos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    texto VARCHAR(160) NOT NULL,
    texto_busca VARCHAR(320) NOT NULL,
    cor VARCHAR(7) NOT NULL CHECK (cor IN ('AMARELO', 'ROSA', 'AZUL', 'VERDE')),
    fixado BOOLEAN NOT NULL,
    validade DATE,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_avisos_quadro ON avisos (espaco_id, validade);
CREATE INDEX ix_avisos_criado_por ON avisos (criado_por);
