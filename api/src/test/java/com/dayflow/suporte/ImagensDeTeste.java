package com.dayflow.suporte;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

import javax.imageio.ImageIO;

public final class ImagensDeTeste {

    private ImagensDeTeste() { }

    public static byte[] jpeg(int largura, int altura) {
        try (ByteArrayOutputStream saida = new ByteArrayOutputStream()) {
            ImageIO.write(new BufferedImage(largura, altura, BufferedImage.TYPE_INT_RGB), "jpeg", saida);
            return saida.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }

    public static byte[] png() {
        try (ByteArrayOutputStream saida = new ByteArrayOutputStream()) {
            ImageIO.write(new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB), "png", saida);
            return saida.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
