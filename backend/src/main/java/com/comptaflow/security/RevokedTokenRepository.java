package com.comptaflow.security;

import org.springframework.data.jpa.repository.JpaRepository;

public interface RevokedTokenRepository extends JpaRepository<RevokedTokenEntity, String> {
    boolean existsByJti(String jti);
}
