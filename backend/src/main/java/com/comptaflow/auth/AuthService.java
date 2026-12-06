package com.comptaflow.auth;

import com.comptaflow.accountants.AccountantProfileRepository;
import com.comptaflow.companies.UserCompanyMembershipEntity;
import com.comptaflow.companies.UserCompanyMembershipRepository;
import com.comptaflow.monitoring.MonitoringService;
import com.comptaflow.security.JwtService;
import com.comptaflow.security.RevokedTokenEntity;
import com.comptaflow.security.RevokedTokenRepository;
import com.comptaflow.security.UserPrincipal;
import com.comptaflow.users.PlatformUserEntity;
import com.comptaflow.users.PlatformUserRepository;
import com.comptaflow.users.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final PlatformUserRepository userRepository;
    private final UserCompanyMembershipRepository membershipRepository;
    private final AccountantProfileRepository accountantRepository;
    private final RevokedTokenRepository revokedTokenRepository;
    private final MonitoringService monitoringService;

    public AuthService(
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            PlatformUserRepository userRepository,
            UserCompanyMembershipRepository membershipRepository,
            AccountantProfileRepository accountantRepository,
            RevokedTokenRepository revokedTokenRepository,
            MonitoringService monitoringService
    ) {
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
        this.accountantRepository = accountantRepository;
        this.revokedTokenRepository = revokedTokenRepository;
        this.monitoringService = monitoringService;
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String ipAddress) {
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.email().trim(), request.password())
        );
        UserPrincipal principal = (UserPrincipal) auth.getPrincipal();

        PlatformUserEntity user = userRepository.findById(principal.getUserId()).orElseThrow();
        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);

        String token = jwtService.generateToken(principal);
        monitoringService.record(
                principal.getUserId(),
                principal.getFullName(),
                principal.getRole().name(),
                "LOGIN",
                "Connexion JWT réussie",
                principal.getEmail(),
                "Authentification REST API (" + principal.getRole().name() + ")",
                "INFO",
                ipAddress
        );

        return new AuthResponse(
                token,
                "Bearer",
                jwtService.getExpirationMs(),
                buildSummary(user)
        );
    }

    @Transactional(readOnly = true)
    public UserSummaryDto getCurrentUser(UserPrincipal principal) {
        PlatformUserEntity user = userRepository.findById(principal.getUserId()).orElseThrow();
        return buildSummary(user);
    }

    @Transactional
    public void logout(String bearerHeader, UserPrincipal principal) {
        if (bearerHeader != null && bearerHeader.startsWith("Bearer ")) {
            String token = bearerHeader.substring(7);
            String jti = jwtService.extractJti(token);
            Instant exp = jwtService.extractExpiration(token);
            if (jti != null && !revokedTokenRepository.existsByJti(jti)) {
                RevokedTokenEntity revoked = new RevokedTokenEntity();
                revoked.setJti(jti);
                revoked.setRevokedAt(Instant.now());
                revoked.setExpiresAt(exp);
                revokedTokenRepository.save(revoked);
            }
        }
        if (principal != null) {
            monitoringService.record(
                    principal.getUserId(),
                    principal.getFullName(),
                    principal.getRole().name(),
                    "LOGIN",
                    "Déconnexion JWT",
                    principal.getEmail(),
                    "Token révoqué côté serveur",
                    "INFO",
                    null
            );
        }
    }

    private UserSummaryDto buildSummary(PlatformUserEntity user) {
        UUID companyId = null;
        String companyName = null;
        UUID accountantId = null;

        if (user.getRole() == UserRole.CLIENT) {
            UserCompanyMembershipEntity membership = membershipRepository.findFirstByUser_Id(user.getId()).orElse(null);
            if (membership != null) {
                companyId = membership.getCompany().getId();
                companyName = membership.getCompany().getName();
            }
        } else if (user.getRole() == UserRole.ACCOUNTANT) {
            accountantId = accountantRepository.findByUser_Id(user.getId())
                    .map(a -> a.getId())
                    .orElse(null);
        }

        return new UserSummaryDto(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole().name().toLowerCase(),
                user.getInitials(),
                user.isDemo(),
                companyId,
                companyName,
                accountantId
        );
    }

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record UserSummaryDto(
            UUID id,
            String name,
            String email,
            String role,
            String initials,
            boolean isDemo,
            UUID clientId,
            String companyName,
            UUID accountantId
    ) {}

    public record AuthResponse(
            String accessToken,
            String tokenType,
            long expiresInMs,
            UserSummaryDto user
    ) {}
}
