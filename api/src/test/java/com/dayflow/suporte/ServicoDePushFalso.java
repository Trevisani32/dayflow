package com.dayflow.suporte;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/** Servidor HTTP local que permite inspecionar os pedidos de push dos testes. */
public final class ServicoDePushFalso implements AutoCloseable {
    private final ExecutorService executor = Executors.newFixedThreadPool(8);
    private final HttpServer servidor;
    private final Map<String, Integer> status = new ConcurrentHashMap<>();
    private final Map<String, Duration> atrasos = new ConcurrentHashMap<>();
    private final Map<String, Queue<Integer>> sequencias = new ConcurrentHashMap<>();
    private final List<Pedido> pedidos = new CopyOnWriteArrayList<>();

    public ServicoDePushFalso() {
        try {
            servidor = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        } catch (IOException erro) {
            throw new IllegalStateException("Não foi possível abrir o servidor falso de push.", erro);
        }
        servidor.createContext("/push", this::atender);
        servidor.setExecutor(executor);
        servidor.start();
    }

    public String endpoint(String identificador) {
        return "http://localhost:" + servidor.getAddress().getPort() + "/push/" + identificador;
    }

    public void responder(String identificador, int codigo) { status.put(identificador, codigo); }
    public void responderEmSequencia(String identificador, int... codigos) {
        Queue<Integer> fila = new java.util.concurrent.ConcurrentLinkedQueue<>();
        for (int codigo : codigos) fila.add(codigo);
        sequencias.put(identificador, fila);
    }
    public void atrasar(String identificador, Duration atraso) { atrasos.put(identificador, atraso); }
    public List<Pedido> pedidos() { return List.copyOf(pedidos); }

    private void atender(HttpExchange troca) throws IOException {
        String identificador = troca.getRequestURI().getPath().substring("/push/".length());
        Duration atraso = atrasos.getOrDefault(identificador, Duration.ZERO);
        if (!atraso.isZero()) {
            try { Thread.sleep(atraso); }
            catch (InterruptedException erro) { Thread.currentThread().interrupt(); }
        }
        byte[] corpo = troca.getRequestBody().readAllBytes();
        Map<String, List<String>> cabecalhos = new ConcurrentHashMap<>();
        troca.getRequestHeaders().forEach((nome, valores) -> cabecalhos.put(nome, List.copyOf(valores)));
        pedidos.add(new Pedido(troca.getRequestMethod(), troca.getRequestURI().getPath(), cabecalhos, corpo));
        Integer proximo = sequencias.getOrDefault(identificador, new java.util.concurrent.ConcurrentLinkedQueue<>()).poll();
        troca.sendResponseHeaders(proximo == null ? status.getOrDefault(identificador, 201) : proximo, -1);
        troca.close();
    }

    @Override public void close() {
        servidor.stop(0);
        executor.shutdownNow();
    }

    public record Pedido(String metodo, String caminho, Map<String, List<String>> cabecalhos, byte[] corpo) { }
}
