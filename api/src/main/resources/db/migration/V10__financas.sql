CREATE TABLE financas_preparadas (
    espaco_id BIGINT PRIMARY KEY REFERENCES espacos (id) ON DELETE CASCADE,
    preparado_em TIMESTAMPTZ NOT NULL
);

CREATE TABLE categorias_financeiras (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    tipo VARCHAR(7) NOT NULL CHECK (tipo IN ('DESPESA', 'RECEITA')),
    mae_id BIGINT,
    nome VARCHAR(60) NOT NULL,
    nome_busca VARCHAR(120) NOT NULL,
    arquivada_em TIMESTAMPTZ,
    arquivada_com_a_mae BOOLEAN NOT NULL DEFAULT false,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_categorias_financeiras_mae_diferente CHECK (mae_id IS NULL OR mae_id <> id),
    CONSTRAINT ck_categorias_financeiras_com_a_mae CHECK (NOT arquivada_com_a_mae OR arquivada_em IS NOT NULL),
    CONSTRAINT uq_categorias_financeiras_id_espaco_tipo UNIQUE (id, espaco_id, tipo),
    CONSTRAINT fk_categorias_financeiras_mae FOREIGN KEY (mae_id, espaco_id, tipo)
        REFERENCES categorias_financeiras (id, espaco_id, tipo) ON DELETE CASCADE
);

CREATE INDEX ix_categorias_financeiras_espaco ON categorias_financeiras (espaco_id, tipo);
CREATE INDEX ix_categorias_financeiras_mae ON categorias_financeiras (mae_id);
CREATE INDEX ix_categorias_financeiras_criado_por ON categorias_financeiras (criado_por);
CREATE UNIQUE INDEX ux_categorias_financeiras_nome_ativa
    ON categorias_financeiras (espaco_id, tipo, mae_id, nome_busca) NULLS NOT DISTINCT
    WHERE arquivada_em IS NULL;

CREATE TABLE contas_fixas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    tipo VARCHAR(7) NOT NULL DEFAULT 'DESPESA' CHECK (tipo = 'DESPESA'),
    categoria_id BIGINT NOT NULL,
    descricao VARCHAR(60) NOT NULL,
    descricao_busca VARCHAR(120) NOT NULL,
    valor NUMERIC(12, 2) NOT NULL CHECK (valor > 0),
    valor_varia BOOLEAN NOT NULL,
    dia_vencimento INTEGER NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 31),
    primeiro_mes DATE NOT NULL CHECK (EXTRACT(DAY FROM primeiro_mes) = 1),
    ultimo_mes DATE,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_contas_fixas_ultimo_mes CHECK (
        ultimo_mes IS NULL OR (EXTRACT(DAY FROM ultimo_mes) = 1 AND ultimo_mes >= primeiro_mes)),
    CONSTRAINT fk_contas_fixas_categoria FOREIGN KEY (categoria_id, espaco_id, tipo)
        REFERENCES categorias_financeiras (id, espaco_id, tipo)
);

CREATE INDEX ix_contas_fixas_espaco ON contas_fixas (espaco_id);
CREATE INDEX ix_contas_fixas_categoria ON contas_fixas (categoria_id);
CREATE INDEX ix_contas_fixas_criado_por ON contas_fixas (criado_por);

CREATE TABLE lancamentos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    tipo VARCHAR(7) NOT NULL CHECK (tipo IN ('DESPESA', 'RECEITA')),
    valor NUMERIC(12, 2) NOT NULL CHECK (valor > 0),
    data DATE NOT NULL,
    categoria_id BIGINT NOT NULL,
    descricao VARCHAR(80) NOT NULL,
    descricao_busca VARCHAR(160) NOT NULL,
    conta_fixa_id BIGINT REFERENCES contas_fixas (id) ON DELETE SET NULL,
    mes_da_conta DATE,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_lancamentos_pagamento CHECK (
        (conta_fixa_id IS NULL OR (mes_da_conta IS NOT NULL AND tipo = 'DESPESA'))
        AND (mes_da_conta IS NULL OR EXTRACT(DAY FROM mes_da_conta) = 1)),
    CONSTRAINT fk_lancamentos_categoria FOREIGN KEY (categoria_id, espaco_id, tipo)
        REFERENCES categorias_financeiras (id, espaco_id, tipo)
);

CREATE INDEX ix_lancamentos_espaco_data ON lancamentos (espaco_id, data);
CREATE INDEX ix_lancamentos_categoria ON lancamentos (categoria_id);
CREATE INDEX ix_lancamentos_criado_por ON lancamentos (criado_por);
CREATE UNIQUE INDEX ux_lancamentos_pagamento ON lancamentos (conta_fixa_id, mes_da_conta)
    WHERE conta_fixa_id IS NOT NULL;

CREATE TABLE orcamentos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    espaco_id BIGINT NOT NULL REFERENCES espacos (id) ON DELETE CASCADE,
    criado_por BIGINT NOT NULL REFERENCES usuarios (id),
    tipo VARCHAR(7) NOT NULL DEFAULT 'DESPESA' CHECK (tipo = 'DESPESA'),
    categoria_id BIGINT NOT NULL,
    limite NUMERIC(12, 2) NOT NULL CHECK (limite > 0),
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_orcamentos_categoria UNIQUE (categoria_id),
    CONSTRAINT fk_orcamentos_categoria FOREIGN KEY (categoria_id, espaco_id, tipo)
        REFERENCES categorias_financeiras (id, espaco_id, tipo)
);

CREATE INDEX ix_orcamentos_espaco ON orcamentos (espaco_id);
CREATE INDEX ix_orcamentos_criado_por ON orcamentos (criado_por);
