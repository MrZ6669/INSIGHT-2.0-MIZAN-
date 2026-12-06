package com.comptaflow.companies;

import com.comptaflow.users.PlatformUserEntity;
import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "user_company_memberships")
public class UserCompanyMembershipEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private PlatformUserEntity user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ClientCompanyEntity company;

    @Column(name = "membership_role", nullable = false, length = 40)
    private String membershipRole;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public PlatformUserEntity getUser() { return user; }
    public void setUser(PlatformUserEntity user) { this.user = user; }
    public ClientCompanyEntity getCompany() { return company; }
    public void setCompany(ClientCompanyEntity company) { this.company = company; }
    public String getMembershipRole() { return membershipRole; }
    public void setMembershipRole(String membershipRole) { this.membershipRole = membershipRole; }
}
