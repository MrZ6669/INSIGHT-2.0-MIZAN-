package com.comptaflow.users;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RolePermissionRepository extends JpaRepository<RolePermissionEntity, UUID> {
    List<RolePermissionEntity> findByRole(UserRole role);
    Optional<RolePermissionEntity> findByRoleAndPermissionKey(UserRole role, String permissionKey);
}
