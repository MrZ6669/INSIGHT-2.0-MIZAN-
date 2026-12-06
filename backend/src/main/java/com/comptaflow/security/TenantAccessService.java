package com.comptaflow.security;

import com.comptaflow.accountants.AccountantClientAssignmentEntity;
import com.comptaflow.accountants.AccountantClientAssignmentRepository;
import com.comptaflow.companies.UserCompanyMembershipEntity;
import com.comptaflow.companies.UserCompanyMembershipRepository;
import com.comptaflow.users.UserRole;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Enforces server-side company-level isolation and role boundaries:
 * - ADMIN: platform-wide access
 * - ACCOUNTANT: restricted to explicitly assigned ClientCompany records
 * - CLIENT: restricted exclusively to their own ClientCompany membership
 */
@Service
public class TenantAccessService {

    private final UserCompanyMembershipRepository membershipRepository;
    private final AccountantClientAssignmentRepository assignmentRepository;

    public TenantAccessService(
            UserCompanyMembershipRepository membershipRepository,
            AccountantClientAssignmentRepository assignmentRepository
    ) {
        this.membershipRepository = membershipRepository;
        this.assignmentRepository = assignmentRepository;
    }

    public void requireCompanyAccess(UserPrincipal principal, UUID companyId) {
        if (principal.getRole() == UserRole.ADMIN) {
            return;
        }
        if (principal.getRole() == UserRole.CLIENT) {
            boolean allowed = membershipRepository.existsByUser_IdAndCompany_Id(principal.getUserId(), companyId);
            if (!allowed) {
                throw new AccessDeniedException("Client user is not authorized to access company " + companyId);
            }
            return;
        }
        if (principal.getRole() == UserRole.ACCOUNTANT) {
            boolean assigned = assignmentRepository.existsByAccountant_User_IdAndCompany_Id(principal.getUserId(), companyId);
            if (!assigned) {
                throw new AccessDeniedException("Accountant is not assigned to company " + companyId);
            }
            return;
        }
        throw new AccessDeniedException("Unauthorized role.");
    }

    public UUID resolveClientCompanyId(UserPrincipal principal) {
        return membershipRepository.findFirstByUser_Id(principal.getUserId())
                .map(m -> m.getCompany().getId())
                .orElseThrow(() -> new AccessDeniedException("No company membership linked to client user."));
    }

    public Set<UUID> getAuthorizedCompanyIds(UserPrincipal principal) {
        if (principal.getRole() == UserRole.CLIENT) {
            return membershipRepository.findByUser_Id(principal.getUserId()).stream()
                    .map(UserCompanyMembershipEntity::getCompany)
                    .map(c -> c.getId())
                    .collect(Collectors.toSet());
        }
        if (principal.getRole() == UserRole.ACCOUNTANT) {
            return assignmentRepository.findByAccountant_User_Id(principal.getUserId()).stream()
                    .map(AccountantClientAssignmentEntity::getCompany)
                    .map(c -> c.getId())
                    .collect(Collectors.toSet());
        }
        return Set.of();
    }
}
