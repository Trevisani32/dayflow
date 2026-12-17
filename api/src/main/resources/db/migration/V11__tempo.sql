CREATE TABLE registros_de_tempo (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
atividade_id BIGINT REFERENCES atividades (id) ON DELETE SET NULL,
    origem VARCHAR(10) NOT NULL CHECK (origem IN ('MANUAL', 'CRONOMETRO')),
    dia DATE NOT NULL,
    minutos INTEGER NOT NULL CHECK (minutos BETWEEN 1 AND 1440),
    inicio TIMESTAMPTZ,
    fim TIMESTAMPTZ,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_registros_de_tempo_intervalo CHECK (
        (origem = 'MANUAL' AND inicio IS NULL AND fim IS NULL)
        OR (origem = 'CRONOMETRO' AND inicio IS NOT NULL AND fim IS NOT NULL AND fim > inicio))
);

CREATE INDEX ix_registros_de_tempo_espaco_dia ON registros_de_tempo (espaco_id, dia);
CREATE INDEX ix_registros_de_tempo_atividade ON registros_de_tempo (atividade_id);
CREATE INDEX ix_registros_de_tempo_criado_por ON registros_de_tempo (criado_por);

CREATE TABLE cronometros (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    atividade_id BIGINT REFERENCES atividades (id) ON DELETE SET NULL,
    iniciado_em TIMESTAMPTZ NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX uq_cronometros_criado_por ON cronometros (criado_por);
CREATE INDEX ix_cronometros_espaco ON cronometros (espaco_id);
CREATE INDEX ix_cronometros_atividade ON cronometros (atividade_id);
