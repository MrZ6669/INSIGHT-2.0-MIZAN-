package com.comptaflow.companies;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ClientCompanyRepository extends JpaRepository<ClientCompanyEntity, UUID> {
    boolean existsByMatriculeFiscalIgnoreCase(String matriculeFiscal);
}
