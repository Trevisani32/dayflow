package com.dayflow.compartilhado.email;

public final class MascaraDeEmail {
    private MascaraDeEmail() { }
    public static String mascarar(String email) {
        int arroba = email == null ? -1 : email.indexOf('@');
        return arroba <= 0 ? "•••" : email.charAt(0) + "•••" + email.substring(arroba);
    }
}
