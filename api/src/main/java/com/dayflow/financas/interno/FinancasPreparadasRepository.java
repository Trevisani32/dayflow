package com.dayflow.financas.interno;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

interface FinancasPreparadasRepository extends Repository<FinancasPreparadas, Long> {
    FinancasPreparadas save(FinancasPreparadas preparadas);
    @Query("select count(p) > 0 from FinancasPreparadas p where p.espacoId = :espacoId") boolean preparado(@Param("espacoId") Long espacoId);
}
