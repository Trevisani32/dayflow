CREATE TABLE tokens_email (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    finalidade VARCHAR(20) NOT NULL,
    token_hash VARCHAR(64) UNIQUE,
    expira_em TIMESTAMPTZ NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    usado_em TIMESTAMPTZ,
    invalidado_em TIMESTAMPTZ,
    CONSTRAINT ck_tokens_email_finalidade CHECK (finalidade IN ('CONFIRMACAO', 'REDEFINICAO'))
);

CREATE INDEX ix_tokens_email_usuario ON tokens_email (usuario_id, finalidade);
CREATE INDEX ix_tokens_email_expira_em ON tokens_email (expira_em);

-- Registro de eventos do Spring Modulith (esquema v2 do spring-modulith-events-jdbc).
CREATE TABLE event_publication (
    id UUID NOT NULL,
    listener_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    serialized_event TEXT NOT NULL,
    publication_date TIMESTAMPTZ NOT NULL,
    completion_date TIMESTAMPTZ,
    status TEXT,
    completion_attempts INT,
    last_resubmission_date TIMESTAMPTZ,
    PRIMARY KEY (id)
);

CREATE INDEX event_publication_serialized_event_hash_idx ON event_publication USING hash (serialized_event);
CREATE INDEX event_publication_by_completion_date_idx ON event_publication (completion_date);
