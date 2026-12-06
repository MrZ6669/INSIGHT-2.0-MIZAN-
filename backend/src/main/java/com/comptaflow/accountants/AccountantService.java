package com.comptaflow.accountants;

import com.comptaflow.common.ResourceNotFoundException;
import com.comptaflow.companies.ClientCompanyEntity;
import com.comptaflow.companies.ClientCompanyRepository;
import com.comptaflow.monitoring.MonitoringService;
import com.comptaflow.security.UserPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class AccountantService {

    private final AccountantProfileRepository accountantRepository;
    private final AccountantClientAssignmentRepository assignmentRepository;
    private final ClientCompanyRepository companyRepository;
    private final MonitoringService monitoringService;

    public AccountantService(
            AccountantProfileRepository accountantRepository,
            AccountantClientAssignmentRepository assignmentRepository,
            ClientCompanyRepository companyRepository,
            MonitoringService monitoringService
    ) {
        this.accountantRepository = accountantRepository;
        this.assignmentRepository = assignmentRepository;
        this.companyRepository = companyRepository;
        this.monitoringService = monitoringService;
    }

    @Transactional(readOnly = true)
    public List<AccountantDto> listAccountants() {
        return accountantRepository.findAll().stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public AccountantDto getAccountant(UUID id) {
        AccountantProfileEntity entity = accountantRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Accountant not found: " + id));
        return toDto(entity);
    }

    @Transactional
    public AccountantDto assignCompanies(UserPrincipal actor, UUID accountantId, List<UUID> companyIds) {
        AccountantProfileEntity acc = accountantRepository.findById(accountantId)
                .orElseThrow(() -> new ResourceNotFoundException("Accountant not found: " + accountantId));

        assignmentRepository.deleteByAccountant_Id(accountantId);

        for (UUID companyId : companyIds) {
            ClientCompanyEntity company = companyRepository.findById(companyId)
                    .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + companyId));
            assignmentRepository.deleteByCompany_Id(companyId);

            AccountantClientAssignmentEntity assignment = new AccountantClientAssignmentEntity();
            assignment.setId(UUID.randomUUID());
            assignment.setAccountant(acc);
            assignment.setCompany(company);
            assignment.setPrimaryAssignment(true);
            assignment.setAssignedAt(LocalDateTime.now());
            assignmentRepository.save(assignment);
        }

        monitoringService.record(
                actor.getUserId(),
                actor.getFullName(),
                actor.getRole().name(),
                "ACCOUNTANT_ACTION",
                "Affectation portefeuille clients",
                acc.getUser().getFullName(),
                companyIds.size() + " entreprise(s) assignée(s)",
                "INFO",
                null
        );

        return toDto(acc);
    }

    private AccountantDto toDto(AccountantProfileEntity a) {
        List<UUID> assignedIds = assignmentRepository.findByAccountant_Id(a.getId()).stream()
                .map(asg -> asg.getCompany().getId())
                .toList();
        return new AccountantDto(
                a.getId(),
                a.getUser().getId(),
                a.getUser().getFullName(),
                a.getUser().getEmail(),
                a.getUser().getPhone(),
                a.getTitle(),
                a.getSpecialty(),
                a.getStatus().toLowerCase(),
                assignedIds,
                a.getPendingTasks(),
                a.getValidationsCompleted(),
                a.getAvgProcessingMinutes(),
                a.getAccuracyScore()
        );
    }

    public record AssignClientsRequest(List<UUID> companyIds) {}

    public record AccountantDto(
            UUID id,
            UUID userId,
            String name,
            String email,
            String phone,
            String title,
            String specialty,
            String status,
            List<UUID> assignedClientIds,
            int pendingTasks,
            int validationsCompleted,
            int avgProcessingMinutes,
            BigDecimal accuracyScore
    ) {}
}
