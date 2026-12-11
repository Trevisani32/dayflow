CREATE TABLE aparencias (
    usuario_id BIGINT PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,
    tema VARCHAR(10) NOT NULL CHECK (tema IN ('claro', 'escuro', 'automatico')),
    destaque VARCHAR(7) NOT NULL CHECK (destaque ~ '^#[0-9a-f]{6}$'),
    fonte VARCHAR(10) NOT NULL CHECK (fonte IN ('jakarta', 'outfit', 'dm', 'nunito', 'grotesk', 'fraunces')),
    cantos VARCHAR(10) NOT NULL CHECK (cantos IN ('retos', 'suaves', 'redondos')),
    fundo VARCHAR(10) NOT NULL CHECK (fundo IN ('liso', 'aurora', 'pontilhado', 'imagem')),
    veu SMALLINT NOT NULL CHECK (veu BETWEEN 0 AND 85 AND veu % 5 = 0),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE fundos_de_tela (
    usuario_id BIGINT PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,
    conteudo BYTEA NOT NULL,
    largura INTEGER NOT NULL CHECK (largura BETWEEN 1 AND 1920),
    altura INTEGER NOT NULL CHECK (altura BETWEEN 1 AND 1920),
    tamanho INTEGER NOT NULL CHECK (tamanho BETWEEN 1 AND 2097152),
    chave UUID NOT NULL UNIQUE,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
