import { chromium } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const marca = await readFile(new URL('./icones/marca.svg', import.meta.url), 'utf8');
const saidas = [['icone-32.png', 32, 'transparent', 1], ['apple-touch-icon.png', 180, '#16161b', .7], ['icone-192.png', 192, '#16161b', .7], ['icone-512.png', 512, '#16161b', .7], ['icone-maskable-512.png', 512, '#16161b', .56]];
await mkdir(new URL('../public/icons/', import.meta.url), { recursive: true });
const navegador = await chromium.launch(); const pagina = await navegador.newPage();
for (const [arquivo, lado, fundo, escala] of saidas) { await pagina.setViewportSize({ width: lado, height: lado }); await pagina.setContent(`<body style="margin:0;display:grid;place-items:center;width:${lado}px;height:${lado}px;background:${fundo}"><div style="width:${lado * escala}px;height:${lado * escala}px">${marca}</div></body>`); await pagina.screenshot({ path: fileURLToPath(new URL(`../public/icons/${arquivo}`, import.meta.url)), omitBackground: fundo === 'transparent' }); }
await navegador.close();
