CREATE TABLE eventos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    titulo VARCHAR(120) NOT NULL,
    titulo_busca VARCHAR(240) NOT NULL,
    data DATE NOT NULL,
    inicio TIME,
    fim TIME,
    local VARCHAR(120),
    descricao VARCHAR(2000),
    repeticao VARCHAR(7) CHECK (repeticao IN ('DIARIA', 'SEMANAL', 'MENSAL', 'ANUAL')),
    repete_ate DATE,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_eventos_fim_depois_do_inicio CHECK (fim IS NULL OR (inicio IS NOT NULL AND fim > inicio)),
    CONSTRAINT ck_eventos_fim_da_repeticao CHECK (repete_ate IS NULL OR (repeticao IS NOT NULL AND repete_ate >= data))
);

CREATE INDEX ix_eventos_periodo ON eventos (espaco_id, data);
CREATE INDEX ix_eventos_criado_por ON eventos (criado_por);
