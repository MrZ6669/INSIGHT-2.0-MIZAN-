package com.comptaflow.accountants;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AccountantProfileRepository extends JpaRepository<AccountantProfileEntity, UUID> {
    Optional<AccountantProfileEntity> findByUser_Id(UUID userId);
}
