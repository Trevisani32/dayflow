package com.dayflow;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.docs.Documenter;

import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

class ModularidadeTest {

    private final ApplicationModules modules = ApplicationModules.of(DayflowApplication.class);

    @Test
    void verificaModulos() {
        modules.verify();
        new Documenter(modules).writeDocumentation();
    }

    @Test
    void dependenciasSeguemADirecaoCombinada() {
        assertThat(dependenciasDiretas("acesso")).containsExactly("compartilhado");
        assertThat(dependenciasDiretas("espacos")).containsExactlyInAnyOrder("compartilhado", "acesso");
        assertThat(dependenciasDiretas("aparencia")).containsExactly("compartilhado");
        assertThat(dependenciasDiretas("atividades")).containsExactlyInAnyOrder("compartilhado", "espacos");
        assertThat(dependenciasDiretas("calendario")).containsExactlyInAnyOrder("compartilhado", "espacos");
        assertThat(dependenciasDiretas("avisos")).containsExactlyInAnyOrder("compartilhado", "espacos");
        assertThat(dependenciasDiretas("listas")).containsExactlyInAnyOrder("compartilhado", "espacos");
        assertThat(dependenciasDiretas("metas")).containsExactlyInAnyOrder("compartilhado", "espacos");
        assertThat(dependenciasDiretas("financas")).containsExactlyInAnyOrder("compartilhado", "espacos");
        assertThat(dependenciasDiretas("tempo")).containsExactlyInAnyOrder("compartilhado", "espacos", "atividades");
        assertThat(dependenciasDiretas("lembretes")).containsExactlyInAnyOrder("compartilhado", "atividades", "calendario", "metas", "financas");
    }

    private Set<String> dependenciasDiretas(String modulo) {
        return modules.getModuleByName(modulo).orElseThrow().getDirectDependencies(modules).uniqueModules()
                .map(dependencia -> dependencia.getIdentifier().toString()).collect(Collectors.toSet());
    }
}
