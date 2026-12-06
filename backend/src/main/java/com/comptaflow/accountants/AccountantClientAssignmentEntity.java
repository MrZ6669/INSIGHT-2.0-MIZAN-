package com.comptaflow.accountants;

import com.comptaflow.companies.ClientCompanyEntity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "accountant_client_assignments")
public class AccountantClientAssignmentEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "accountant_id", nullable = false)
    private AccountantProfileEntity accountant;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ClientCompanyEntity company;

    @Column(name = "is_primary", nullable = false)
    private boolean primaryAssignment;

    @Column(name = "assigned_at", nullable = false)
    private LocalDateTime assignedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public AccountantProfileEntity getAccountant() { return accountant; }
    public void setAccountant(AccountantProfileEntity accountant) { this.accountant = accountant; }
    public ClientCompanyEntity getCompany() { return company; }
    public void setCompany(ClientCompanyEntity company) { this.company = company; }
    public boolean isPrimaryAssignment() { return primaryAssignment; }
    public void setPrimaryAssignment(boolean primaryAssignment) { this.primaryAssignment = primaryAssignment; }
    public LocalDateTime getAssignedAt() { return assignedAt; }
    public void setAssignedAt(LocalDateTime assignedAt) { this.assignedAt = assignedAt; }
}
