CREATE TABLE espacos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('PESSOAL', 'TRABALHO', 'CASAL')),
    nome VARCHAR(30) NOT NULL,
    cor VARCHAR(7) NOT NULL CHECK (cor ~ '^#[0-9a-f]{6}$'),
    arquivado_em TIMESTAMPTZ,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_espacos_pessoal_nao_arquiva CHECK (tipo <> 'PESSOAL' OR arquivado_em IS NULL)
);

CREATE TABLE espaco_membros (
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    usuario_id BIGINT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    PRIMARY KEY (espaco_id, usuario_id)
);

CREATE INDEX ix_espaco_membros_usuario ON espaco_membros (usuario_id);
