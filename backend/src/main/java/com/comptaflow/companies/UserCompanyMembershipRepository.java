package com.comptaflow.companies;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserCompanyMembershipRepository extends JpaRepository<UserCompanyMembershipEntity, UUID> {
    Optional<UserCompanyMembershipEntity> findFirstByUser_Id(UUID userId);
    List<UserCompanyMembershipEntity> findByUser_Id(UUID userId);
    boolean existsByUser_IdAndCompany_Id(UUID userId, UUID companyId);
}
