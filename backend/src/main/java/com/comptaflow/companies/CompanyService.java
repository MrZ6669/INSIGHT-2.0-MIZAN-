package com.comptaflow.companies;

import com.comptaflow.accountants.AccountantClientAssignmentEntity;
import com.comptaflow.accountants.AccountantClientAssignmentRepository;
import com.comptaflow.accountants.AccountantProfileEntity;
import com.comptaflow.accountants.AccountantProfileRepository;
import com.comptaflow.common.BusinessValidationException;
import com.comptaflow.common.ResourceNotFoundException;
import com.comptaflow.monitoring.MonitoringService;
import com.comptaflow.security.TenantAccessService;
import com.comptaflow.security.UserPrincipal;
import com.comptaflow.users.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class CompanyService {

    private final ClientCompanyRepository companyRepository;
    private final AccountantClientAssignmentRepository assignmentRepository;
    private final AccountantProfileRepository accountantRepository;
    private final TenantAccessService tenantAccessService;
    private final MonitoringService monitoringService;

    public CompanyService(
            ClientCompanyRepository companyRepository,
            AccountantClientAssignmentRepository assignmentRepository,
            AccountantProfileRepository accountantRepository,
            TenantAccessService tenantAccessService,
            MonitoringService monitoringService
    ) {
        this.companyRepository = companyRepository;
        this.assignmentRepository = assignmentRepository;
        this.accountantRepository = accountantRepository;
        this.tenantAccessService = tenantAccessService;
        this.monitoringService = monitoringService;
    }

    @Transactional(readOnly = true)
    public List<CompanyDto> listAuthorizedCompanies(UserPrincipal principal) {
        if (principal.getRole() == UserRole.ADMIN) {
            return companyRepository.findAll().stream().map(this::toDto).toList();
        }
        Set<UUID> allowed = tenantAccessService.getAuthorizedCompanyIds(principal);
        return companyRepository.findAllById(allowed).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public CompanyDto getCompany(UserPrincipal principal, UUID companyId) {
        tenantAccessService.requireCompanyAccess(principal, companyId);
        ClientCompanyEntity entity = companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + companyId));
        return toDto(entity);
    }

    @Transactional
    public CompanyDto createCompany(UserPrincipal actor, CreateCompanyRequest req) {
        if (companyRepository.existsByMatriculeFiscalIgnoreCase(req.matriculeFiscal().trim())) {
            throw new BusinessValidationException("Matricule Fiscal already exists: " + req.matriculeFiscal());
        }
        ClientCompanyEntity entity = new ClientCompanyEntity();
        entity.setId(UUID.randomUUID());
        entity.setName(req.name().trim());
        entity.setMatriculeFiscal(req.matriculeFiscal().trim());
        entity.setTaxRegime(req.taxRegime().trim());
        entity.setRneNumber(req.rneNumber().trim());
        entity.setSector(req.sector().trim());
        entity.setContactPerson(req.contactPerson().trim());
        entity.setEmail(req.email().trim());
        entity.setPhone(req.phone().trim());
        entity.setCity(req.city().trim());
        entity.setStatus(req.status() != null ? req.status() : "ACTIVE");
        entity.setMonthlyVolumeTnd(req.monthlyVolumeTnd() != null ? req.monthlyVolumeTnd() : BigDecimal.ZERO);
        entity.setCreatedAt(LocalDateTime.now());

        ClientCompanyEntity saved = companyRepository.save(entity);

        if (req.assignedAccountantId() != null) {
            AccountantProfileEntity acc = accountantRepository.findById(req.assignedAccountantId())
                    .orElseThrow(() -> new ResourceNotFoundException("Accountant not found: " + req.assignedAccountantId()));
            AccountantClientAssignmentEntity assignment = new AccountantClientAssignmentEntity();
            assignment.setId(UUID.randomUUID());
            assignment.setAccountant(acc);
            assignment.setCompany(saved);
            assignment.setPrimaryAssignment(true);
            assignment.setAssignedAt(LocalDateTime.now());
            assignmentRepository.save(assignment);
        }

        monitoringService.record(
                actor.getUserId(),
                actor.getFullName(),
                actor.getRole().name(),
                "SECURITY",
                "Création entreprise cliente",
                saved.getName() + " (" + saved.getMatriculeFiscal() + ")",
                "Secteur : " + saved.getSector(),
                "INFO",
                null
        );

        return toDto(saved);
    }

    @Transactional
    public CompanyDto updateContactDetails(UserPrincipal principal, UUID companyId, UpdateClientContactRequest req) {
        tenantAccessService.requireCompanyAccess(principal, companyId);
        ClientCompanyEntity entity = companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + companyId));

        entity.setContactPerson(req.contactPerson().trim());
        entity.setEmail(req.email().trim());
        entity.setPhone(req.phone().trim());
        entity.setCity(req.city().trim());

        ClientCompanyEntity saved = companyRepository.save(entity);
        monitoringService.record(
                principal.getUserId(),
                principal.getFullName(),
                principal.getRole().name(),
                "SECURITY",
                "Mise à jour coordonnées client",
                saved.getName(),
                "Contact=" + saved.getContactPerson(),
                "INFO",
                null
        );
        return toDto(saved);
    }

    private CompanyDto toDto(ClientCompanyEntity c) {
        UUID accountantId = assignmentRepository.findFirstByCompany_IdAndPrimaryAssignmentTrue(c.getId())
                .map(asg -> asg.getAccountant().getId())
                .orElse(null);
        return new CompanyDto(
                c.getId(),
                c.getName(),
                c.getMatriculeFiscal(),
                c.getTaxRegime(),
                c.getRneNumber(),
                c.getSector(),
                c.getContactPerson(),
                c.getEmail(),
                c.getPhone(),
                c.getCity(),
                accountantId,
                c.getStatus().toLowerCase(),
                c.getMonthlyVolumeTnd(),
                c.getCreatedAt()
        );
    }

    public record CreateCompanyRequest(
            @NotBlank String name,
            @NotBlank String matriculeFiscal,
            @NotBlank String taxRegime,
            @NotBlank String rneNumber,
            @NotBlank String sector,
            @NotBlank String contactPerson,
            @NotBlank @Email String email,
            @NotBlank String phone,
            @NotBlank String city,
            UUID assignedAccountantId,
            String status,
            @NotNull BigDecimal monthlyVolumeTnd
    ) {}

    public record UpdateClientContactRequest(
            @NotBlank String contactPerson,
            @NotBlank @Email String email,
            @NotBlank String phone,
            @NotBlank String city
    ) {}

    public record CompanyDto(
            UUID id,
            String name,
            String matriculeFiscal,
            String taxRegime,
            String rneNumber,
            String sector,
            String contactPerson,
            String email,
            String phone,
            String city,
            UUID assignedAccountantId,
            String status,
            BigDecimal monthlyVolumeTnd,
            LocalDateTime createdAt
    ) {}
}
