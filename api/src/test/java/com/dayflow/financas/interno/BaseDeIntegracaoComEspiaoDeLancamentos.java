package com.dayflow.financas.interno;

import com.dayflow.suporte.IntegracaoBase;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.verifyNoInteractions;

public abstract class BaseDeIntegracaoComEspiaoDeLancamentos extends IntegracaoBase {
    @MockitoSpyBean
    private LancamentoRepository lancamentos;

    protected final void limparInteracoesDosLancamentos() {
        clearInvocations(lancamentos);
    }

    protected final void verificarNenhumaConsultaDeLancamentos() {
        verifyNoInteractions(lancamentos);
    }
}
