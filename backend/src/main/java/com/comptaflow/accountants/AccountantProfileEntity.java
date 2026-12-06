package com.comptaflow.accountants;

import com.comptaflow.users.PlatformUserEntity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "accountant_profiles")
public class AccountantProfileEntity {

    @Id
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private PlatformUserEntity user;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, length = 255)
    private String specialty;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(name = "pending_tasks", nullable = false)
    private int pendingTasks;

    @Column(name = "validations_completed", nullable = false)
    private int validationsCompleted;

    @Column(name = "avg_processing_minutes", nullable = false)
    private int avgProcessingMinutes;

    @Column(name = "accuracy_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal accuracyScore;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public PlatformUserEntity getUser() { return user; }
    public void setUser(PlatformUserEntity user) { this.user = user; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSpecialty() { return specialty; }
    public void setSpecialty(String specialty) { this.specialty = specialty; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public int getPendingTasks() { return pendingTasks; }
    public void setPendingTasks(int pendingTasks) { this.pendingTasks = pendingTasks; }
    public int getValidationsCompleted() { return validationsCompleted; }
    public void setValidationsCompleted(int validationsCompleted) { this.validationsCompleted = validationsCompleted; }
    public int getAvgProcessingMinutes() { return avgProcessingMinutes; }
    public void setAvgProcessingMinutes(int avgProcessingMinutes) { this.avgProcessingMinutes = avgProcessingMinutes; }
    public BigDecimal getAccuracyScore() { return accuracyScore; }
    public void setAccuracyScore(BigDecimal accuracyScore) { this.accuracyScore = accuracyScore; }
}
