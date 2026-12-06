package com.comptaflow.accountants;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AccountantClientAssignmentRepository extends JpaRepository<AccountantClientAssignmentEntity, UUID> {
    List<AccountantClientAssignmentEntity> findByAccountant_Id(UUID accountantId);
    List<AccountantClientAssignmentEntity> findByAccountant_User_Id(UUID userId);
    Optional<AccountantClientAssignmentEntity> findFirstByCompany_IdAndPrimaryAssignmentTrue(UUID companyId);
    boolean existsByAccountant_User_IdAndCompany_Id(UUID userId, UUID companyId);
    void deleteByAccountant_Id(UUID accountantId);
    void deleteByCompany_Id(UUID companyId);
}
