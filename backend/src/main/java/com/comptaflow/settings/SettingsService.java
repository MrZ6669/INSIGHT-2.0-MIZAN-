package com.comptaflow.settings;

import com.comptaflow.common.ResourceNotFoundException;
import com.comptaflow.monitoring.MonitoringService;
import com.comptaflow.security.UserPrincipal;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class SettingsService {

    private final PlatformSettingsRepository repository;
    private final MonitoringService monitoringService;

    public SettingsService(PlatformSettingsRepository repository, MonitoringService monitoringService) {
        this.repository = repository;
        this.monitoringService = monitoringService;
    }

    @Transactional(readOnly = true)
    public PlatformSettingsDto getSettings() {
        PlatformSettingsEntity entity = repository.findAll().stream()
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Platform settings not initialized."));
        return PlatformSettingsDto.from(entity);
    }

    @Transactional
    public PlatformSettingsDto updateSettings(UserPrincipal principal, UpdatePlatformSettingsRequest req) {
        PlatformSettingsEntity entity = repository.findAll().stream()
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Platform settings not initialized."));

        entity.setPlatformName(req.platformName().trim());
        entity.setSupportEmail(req.supportEmail().trim());
        entity.setDefaultLanguage(req.defaultLanguage().trim());
        entity.setOcrConfidenceThreshold(req.ocrConfidenceThreshold());
        entity.setAiAutoPreClassify(req.aiAutoPreClassify());
        entity.setRequireHumanValidation(req.requireHumanValidation());
        entity.setEmailNotifications(req.emailNotifications());
        entity.setCriticalAnomalyAlerts(req.criticalAnomalyAlerts());
        entity.setAuditRetentionYears(req.auditRetentionYears());
        entity.setDocumentRetentionYears(req.documentRetentionYears());
        entity.setMfaRequired(req.mfaRequired());
        entity.setSessionTimeoutMinutes(req.sessionTimeoutMinutes());
        entity.setAllowClientSelfUpload(req.allowClientSelfUpload());
        entity.setUpdatedAt(LocalDateTime.now());

        PlatformSettingsEntity saved = repository.save(entity);
        monitoringService.record(
                principal.getUserId(),
                principal.getFullName(),
                principal.getRole().name(),
                "SECURITY",
                "Mise à jour paramètres système",
                saved.getPlatformName(),
                "Seuil OCR " + saved.getOcrConfidenceThreshold() + "% · MFA=" + saved.isMfaRequired(),
                "INFO",
                null
        );
        return PlatformSettingsDto.from(saved);
    }

    public record UpdatePlatformSettingsRequest(
            @NotBlank String platformName,
            @NotBlank @Email String supportEmail,
            @NotBlank String defaultLanguage,
            @Min(50) @Max(99) int ocrConfidenceThreshold,
            boolean aiAutoPreClassify,
            boolean requireHumanValidation,
            boolean emailNotifications,
            boolean criticalAnomalyAlerts,
            @Min(1) @Max(30) int auditRetentionYears,
            @Min(1) @Max(30) int documentRetentionYears,
            boolean mfaRequired,
            @Min(5) @Max(480) int sessionTimeoutMinutes,
            boolean allowClientSelfUpload
    ) {}

    public record PlatformSettingsDto(
            UUID id,
            String platformName,
            String supportEmail,
            String defaultCurrency,
            String defaultLanguage,
            int ocrConfidenceThreshold,
            boolean aiAutoPreClassify,
            boolean requireHumanValidation,
            boolean emailNotifications,
            boolean criticalAnomalyAlerts,
            int auditRetentionYears,
            int documentRetentionYears,
            boolean mfaRequired,
            int sessionTimeoutMinutes,
            boolean allowClientSelfUpload,
            LocalDateTime updatedAt
    ) {
        public static PlatformSettingsDto from(PlatformSettingsEntity e) {
            return new PlatformSettingsDto(
                    e.getId(),
                    e.getPlatformName(),
                    e.getSupportEmail(),
                    e.getDefaultCurrency(),
                    e.getDefaultLanguage(),
                    e.getOcrConfidenceThreshold(),
                    e.isAiAutoPreClassify(),
                    e.isRequireHumanValidation(),
                    e.isEmailNotifications(),
                    e.isCriticalAnomalyAlerts(),
                    e.getAuditRetentionYears(),
                    e.getDocumentRetentionYears(),
                    e.isMfaRequired(),
                    e.getSessionTimeoutMinutes(),
                    e.isAllowClientSelfUpload(),
                    e.getUpdatedAt()
            );
        }
    }
}
