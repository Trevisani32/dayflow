export function medidasReduzidas(
  largura: number,
  altura: number,
  maximo = 1920,
): { largura: number; altura: number } {
  const escala = Math.min(1, maximo / Math.max(largura, altura));
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) };
}

export async function reduzirParaJpeg(arquivo: File): Promise<File> {
  if (!arquivo.type.startsWith('image/')) {
    throw new Error('Escolha um arquivo de imagem.');
  }
  if (arquivo.size > 40 * 1024 * 1024) {
    throw new Error('Essa imagem é grande demais. Escolha uma de até 40 MB.');
  }

  const url = URL.createObjectURL(arquivo);
  try {
    const imagem = new Image();
    imagem.src = url;
    await imagem.decode();
    const medidas = medidasReduzidas(imagem.naturalWidth, imagem.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = medidas.largura;
    canvas.height = medidas.altura;
    const contexto = canvas.getContext('2d');
    if (!contexto) {
      throw new Error('Não deu para reduzir essa imagem. Escolha outra.');
    }
    contexto.drawImage(imagem, 0, 0, medidas.largura, medidas.altura);
    for (const qualidade of [0.82, 0.7, 0.6]) {
      const blob = await new Promise<Blob | null>((resolver) =>
        canvas.toBlob(resolver, 'image/jpeg', qualidade),
      );
      if (blob && blob.size <= 2 * 1024 * 1024) {
        return new File([blob], 'fundo.jpg', { type: 'image/jpeg' });
      }
    }
    throw new Error('Não deu para reduzir essa imagem. Escolha outra.');
  } catch (erro) {
    if (erro instanceof Error && erro.message !== 'The source image could not be decoded.') {
      throw erro;
    }
    throw new Error('Não deu para abrir essa imagem.', { cause: erro });
  } finally {
    URL.revokeObjectURL(url);
  }
}
