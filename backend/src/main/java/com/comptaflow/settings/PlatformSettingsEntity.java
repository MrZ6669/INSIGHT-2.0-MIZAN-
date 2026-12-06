package com.comptaflow.settings;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "platform_settings")
public class PlatformSettingsEntity {

    @Id
    private UUID id;

    @Column(name = "platform_name", nullable = false, length = 120)
    private String platformName;

    @Column(name = "support_email", nullable = false, length = 180)
    private String supportEmail;

    @Column(name = "default_currency", nullable = false, length = 10)
    private String defaultCurrency;

    @Column(name = "default_language", nullable = false, length = 8)
    private String defaultLanguage;

    @Column(name = "ocr_confidence_threshold", nullable = false)
    private int ocrConfidenceThreshold;

    @Column(name = "ai_auto_pre_classify", nullable = false)
    private boolean aiAutoPreClassify;

    @Column(name = "require_human_validation", nullable = false)
    private boolean requireHumanValidation;

    @Column(name = "email_notifications", nullable = false)
    private boolean emailNotifications;

    @Column(name = "critical_anomaly_alerts", nullable = false)
    private boolean criticalAnomalyAlerts;

    @Column(name = "audit_retention_years", nullable = false)
    private int auditRetentionYears;

    @Column(name = "document_retention_years", nullable = false)
    private int documentRetentionYears;

    @Column(name = "mfa_required", nullable = false)
    private boolean mfaRequired;

    @Column(name = "session_timeout_minutes", nullable = false)
    private int sessionTimeoutMinutes;

    @Column(name = "allow_client_self_upload", nullable = false)
    private boolean allowClientSelfUpload;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getPlatformName() { return platformName; }
    public void setPlatformName(String platformName) { this.platformName = platformName; }
    public String getSupportEmail() { return supportEmail; }
    public void setSupportEmail(String supportEmail) { this.supportEmail = supportEmail; }
    public String getDefaultCurrency() { return defaultCurrency; }
    public void setDefaultCurrency(String defaultCurrency) { this.defaultCurrency = defaultCurrency; }
    public String getDefaultLanguage() { return defaultLanguage; }
    public void setDefaultLanguage(String defaultLanguage) { this.defaultLanguage = defaultLanguage; }
    public int getOcrConfidenceThreshold() { return ocrConfidenceThreshold; }
    public void setOcrConfidenceThreshold(int ocrConfidenceThreshold) { this.ocrConfidenceThreshold = ocrConfidenceThreshold; }
    public boolean isAiAutoPreClassify() { return aiAutoPreClassify; }
    public void setAiAutoPreClassify(boolean aiAutoPreClassify) { this.aiAutoPreClassify = aiAutoPreClassify; }
    public boolean isRequireHumanValidation() { return requireHumanValidation; }
    public void setRequireHumanValidation(boolean requireHumanValidation) { this.requireHumanValidation = requireHumanValidation; }
    public boolean isEmailNotifications() { return emailNotifications; }
    public void setEmailNotifications(boolean emailNotifications) { this.emailNotifications = emailNotifications; }
    public boolean isCriticalAnomalyAlerts() { return criticalAnomalyAlerts; }
    public void setCriticalAnomalyAlerts(boolean criticalAnomalyAlerts) { this.criticalAnomalyAlerts = criticalAnomalyAlerts; }
    public int getAuditRetentionYears() { return auditRetentionYears; }
    public void setAuditRetentionYears(int auditRetentionYears) { this.auditRetentionYears = auditRetentionYears; }
    public int getDocumentRetentionYears() { return documentRetentionYears; }
    public void setDocumentRetentionYears(int documentRetentionYears) { this.documentRetentionYears = documentRetentionYears; }
    public boolean isMfaRequired() { return mfaRequired; }
    public void setMfaRequired(boolean mfaRequired) { this.mfaRequired = mfaRequired; }
    public int getSessionTimeoutMinutes() { return sessionTimeoutMinutes; }
    public void setSessionTimeoutMinutes(int sessionTimeoutMinutes) { this.sessionTimeoutMinutes = sessionTimeoutMinutes; }
    public boolean isAllowClientSelfUpload() { return allowClientSelfUpload; }
    public void setAllowClientSelfUpload(boolean allowClientSelfUpload) { this.allowClientSelfUpload = allowClientSelfUpload; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
