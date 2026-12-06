package com.comptaflow.users;

import com.comptaflow.common.BusinessValidationException;
import com.comptaflow.common.ResourceNotFoundException;
import com.comptaflow.companies.ClientCompanyEntity;
import com.comptaflow.companies.ClientCompanyRepository;
import com.comptaflow.companies.UserCompanyMembershipEntity;
import com.comptaflow.companies.UserCompanyMembershipRepository;
import com.comptaflow.monitoring.MonitoringService;
import com.comptaflow.security.UserPrincipal;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class UserService {

    private final PlatformUserRepository userRepository;
    private final RolePermissionRepository permissionRepository;
    private final ClientCompanyRepository companyRepository;
    private final UserCompanyMembershipRepository membershipRepository;
    private final PasswordEncoder passwordEncoder;
    private final MonitoringService monitoringService;

    public UserService(
            PlatformUserRepository userRepository,
            RolePermissionRepository permissionRepository,
            ClientCompanyRepository companyRepository,
            UserCompanyMembershipRepository membershipRepository,
            PasswordEncoder passwordEncoder,
            MonitoringService monitoringService
    ) {
        this.userRepository = userRepository;
        this.permissionRepository = permissionRepository;
        this.companyRepository = companyRepository;
        this.membershipRepository = membershipRepository;
        this.passwordEncoder = passwordEncoder;
        this.monitoringService = monitoringService;
    }

    @Transactional(readOnly = true)
    public List<UserDto> listUsers(UserRole role, UserAccountStatus status, String query) {
        String q = query == null ? "" : query.trim().toLowerCase();
        return userRepository.findAll().stream()
                .filter(u -> role == null || u.getRole() == role)
                .filter(u -> status == null || u.getStatus() == status)
                .filter(u -> q.isEmpty()
                        || u.getFullName().toLowerCase().contains(q)
                        || u.getEmail().toLowerCase().contains(q))
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public UserDto getUser(UUID id) {
        return toDto(findUserOrThrow(id));
    }

    @Transactional
    public UserDto createUser(UserPrincipal actor, CreateUserRequest req) {
        if (userRepository.existsByEmailIgnoreCase(req.email().trim())) {
            throw new BusinessValidationException("Email already registered: " + req.email());
        }
        PlatformUserEntity entity = new PlatformUserEntity();
        entity.setId(UUID.randomUUID());
        entity.setFullName(req.fullName().trim());
        entity.setEmail(req.email().trim().toLowerCase());
        entity.setPhone(req.phone().trim());
        entity.setRole(req.role());
        entity.setStatus(UserAccountStatus.ACTIVE);
        entity.setInitials(computeInitials(req.fullName()));
        entity.setPasswordHash(passwordEncoder.encode(req.password()));
        entity.setDemo(false);
        entity.setCreatedAt(LocalDateTime.now());

        PlatformUserEntity saved = userRepository.save(entity);

        if (req.role() == UserRole.CLIENT && req.companyId() != null) {
            ClientCompanyEntity company = companyRepository.findById(req.companyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + req.companyId()));
            UserCompanyMembershipEntity membership = new UserCompanyMembershipEntity();
            membership.setId(UUID.randomUUID());
            membership.setUser(saved);
            membership.setCompany(company);
            membership.setMembershipRole("OWNER");
            membershipRepository.save(membership);
        }

        monitoringService.record(
                actor.getUserId(),
                actor.getFullName(),
                actor.getRole().name(),
                "SECURITY",
                "Création utilisateur",
                saved.getEmail(),
                "Rôle attribué : " + saved.getRole().name(),
                "INFO",
                null
        );
        return toDto(saved);
    }

    @Transactional
    public UserDto updateUser(UserPrincipal actor, UUID id, UpdateUserRequest req) {
        PlatformUserEntity entity = findUserOrThrow(id);
        entity.setFullName(req.fullName().trim());
        entity.setPhone(req.phone().trim());
        entity.setRole(req.role());
        entity.setInitials(computeInitials(req.fullName()));
        PlatformUserEntity saved = userRepository.save(entity);

        monitoringService.record(
                actor.getUserId(),
                actor.getFullName(),
                actor.getRole().name(),
                "SECURITY",
                "Modification utilisateur",
                saved.getEmail(),
                "Rôle=" + saved.getRole().name(),
                "INFO",
                null
        );
        return toDto(saved);
    }

    @Transactional
    public UserDto updateStatus(UserPrincipal actor, UUID id, UserAccountStatus status) {
        PlatformUserEntity entity = findUserOrThrow(id);
        entity.setStatus(status);
        PlatformUserEntity saved = userRepository.save(entity);

        monitoringService.record(
                actor.getUserId(),
                actor.getFullName(),
                actor.getRole().name(),
                "SECURITY",
                status == UserAccountStatus.SUSPENDED ? "Suspension compte" : "Activation compte",
                saved.getEmail(),
                "Statut=" + status.name(),
                status == UserAccountStatus.SUSPENDED ? "WARNING" : "INFO",
                null
        );
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Map<String, Map<String, Boolean>> getRolePermissionsMatrix() {
        Map<String, Map<String, Boolean>> matrix = new LinkedHashMap<>();
        for (UserRole role : UserRole.values()) {
            Map<String, Boolean> perms = new LinkedHashMap<>();
            permissionRepository.findByRole(role).forEach(p -> perms.put(p.getPermissionKey(), p.isEnabled()));
            matrix.put(role.name().toLowerCase(), perms);
        }
        return matrix;
    }

    @Transactional
    public Map<String, Boolean> togglePermission(UserPrincipal actor, UserRole role, String permissionKey, boolean enabled) {
        RolePermissionEntity entity = permissionRepository.findByRoleAndPermissionKey(role, permissionKey)
                .orElseThrow(() -> new ResourceNotFoundException("Permission not found: " + role + "/" + permissionKey));
        entity.setEnabled(enabled);
        permissionRepository.save(entity);

        monitoringService.record(
                actor.getUserId(),
                actor.getFullName(),
                actor.getRole().name(),
                "SECURITY",
                "Modification matrice RBAC",
                role.name() + ":" + permissionKey,
                "enabled=" + enabled,
                "WARNING",
                null
        );

        Map<String, Boolean> updated = new LinkedHashMap<>();
        permissionRepository.findByRole(role).forEach(p -> updated.put(p.getPermissionKey(), p.isEnabled()));
        return updated;
    }

    private PlatformUserEntity findUserOrThrow(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + id));
    }

    private UserDto toDto(PlatformUserEntity u) {
        UserCompanyMembershipEntity membership = u.getRole() == UserRole.CLIENT
                ? membershipRepository.findFirstByUser_Id(u.getId()).orElse(null)
                : null;
        return new UserDto(
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                u.getPhone(),
                u.getRole().name().toLowerCase(),
                u.getStatus().name().toLowerCase(),
                u.getInitials(),
                u.isDemo(),
                membership != null ? membership.getCompany().getId() : null,
                membership != null ? membership.getCompany().getName() : null,
                u.getCreatedAt(),
                u.getLastLoginAt()
        );
    }

    private String computeInitials(String name) {
        String[] parts = name.trim().split("\\s+");
        if (parts.length == 1) return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        return ("" + parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
    }

    public record CreateUserRequest(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            @NotBlank String phone,
            @NotBlank String password,
            @NotNull UserRole role,
            UUID companyId
    ) {}

    public record UpdateUserRequest(
            @NotBlank String fullName,
            @NotBlank String phone,
            @NotNull UserRole role
    ) {}

    public record UpdateStatusRequest(@NotNull UserAccountStatus status) {}

    public record TogglePermissionRequest(
            @NotNull UserRole role,
            @NotBlank String permissionKey,
            boolean enabled
    ) {}

    public record UserDto(
            UUID id,
            String name,
            String email,
            String phone,
            String role,
            String status,
            String initials,
            boolean isDemo,
            UUID clientId,
            String companyName,
            LocalDateTime createdAt,
            LocalDateTime lastLoginAt
    ) {}
}
