export type NomeIcone =
  | 'hoje'
  | 'quadro'
  | 'agenda'
  | 'check'
  | 'relogio'
  | 'editar'
  | 'lixo'
  | 'config'
  | 'paleta'
  | 'busca'
  | 'lua'
  | 'sol'
  | 'auto'
  | 'sair'
  | 'recolher'
  | 'olho'
  | 'olho-fechado'
  | 'fechar'
  | 'add'
  | 'esq'
  | 'dir'
  | 'imagem'
  | 'copiar'
  | 'seta'
  | 'voltar'
  | 'carta'
  | 'ok'
  | 'alerta'
  | 'caps-lock'
  | 'avisos'
  | 'listas'
  | 'metas'
  | 'financas'
  | 'cron'
  | 'grafico'
  | 'mais';

// Traços copiados do protótipo aprovado (objeto IC e botão de recolher); os de mostrar e
// esconder a senha vêm do protótipo da tela de acesso. "copiar" não existe no protótipo.
export const IC: Readonly<Record<NomeIcone, string>> = {
  hoje: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-5h4v5',
  quadro: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  agenda: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  check: 'M5 12l4 4 10-10',
  relogio: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18',
  editar: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  lixo: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  config:
    'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  paleta:
    'M12 3a9 9 0 0 0 0 18c1.4 0 2-1 2-2s-1-1.6-1-2.6 1-1.4 2-1.4h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01',
  busca: 'M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M20 20l-4-4',
  lua: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  sol: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8',
  auto: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 3v18M12 8h5M12 13h7M12 18h4',
  sair: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  recolher: 'M4 5h16v14H4zM9 5v14M16 10l-2 2 2 2',
  olho: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
  'olho-fechado':
    'M3 3l18 18M10.6 5.1Q11.3 5 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.5 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2',
  fechar: 'M6 6l12 12M18 6 6 18',
  add: 'M12 5v14M5 12h14',
  esq: 'M15 6l-6 6 6 6',
  dir: 'M9 6l6 6-6 6',
  imagem: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5h.01',
  copiar: 'M9 9h10v10H9zM5 5h10v2H7v8H5z',
  seta: 'M5 12h14M13 6l6 6-6 6',
  voltar: 'M19 12H5M11 18l-6-6 6-6',
  carta:
    'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5ZM4 7l8 6 8-6',
  ok: 'M5 12.5 10 17l9-10',
  alerta: 'M12 3.5 2.5 20h19L12 3.5ZM12 10v4M12 17h.01',
  'caps-lock': 'M12 4 4 12h4v4h8v-4h4L12 4ZM8 20h8',
  avisos: 'M12 17v4M8 3h8l-1 6 3 3H6l3-3z',
  listas: 'M4 6l2 2 3-3M12 7h8M4 12l2 2 3-3M12 13h8M4 18l2 2 3-3M12 19h8',
  metas: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2',
  financas: 'M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H3zM3 7l11-4v4M16 13.5h2',
  cron: 'M10 2h4M12 6a8 8 0 1 0 .1 0M12 10v4l2.5 1.5',
  grafico: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
  mais: 'M5 12h.01M12 12h.01M19 12h.01',
};
