package com.dayflow.suporte;

import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.utility.DockerImageName;

public class ContainerMailpit extends GenericContainer<ContainerMailpit> {
    public ContainerMailpit() {
        super(DockerImageName.parse("axllent/mailpit:v1.33.0"));
        withExposedPorts(1025, 8025);
        waitingFor(Wait.forHttp("/readyz").forPort(8025));
    }
    public int portaSmtp() { return getMappedPort(1025); }
    public String urlDaApi() { return "http://" + getHost() + ":" + getMappedPort(8025); }
}
