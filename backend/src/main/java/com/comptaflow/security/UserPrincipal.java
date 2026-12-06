package com.comptaflow.security;

import com.comptaflow.users.PlatformUserEntity;
import com.comptaflow.users.UserAccountStatus;
import com.comptaflow.users.UserRole;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public class UserPrincipal implements UserDetails {

    private final UUID userId;
    private final String fullName;
    private final String email;
    private final String passwordHash;
    private final UserRole role;
    private final UserAccountStatus status;
    private final String initials;
    private final boolean demo;

    public UserPrincipal(PlatformUserEntity entity) {
        this.userId = entity.getId();
        this.fullName = entity.getFullName();
        this.email = entity.getEmail();
        this.passwordHash = entity.getPasswordHash();
        this.role = entity.getRole();
        this.status = entity.getStatus();
        this.initials = entity.getInitials();
        this.demo = entity.isDemo();
    }

    public UUID getUserId() { return userId; }
    public String getFullName() { return fullName; }
    public String getEmail() { return email; }
    public UserRole getRole() { return role; }
    public UserAccountStatus getStatus() { return status; }
    public String getInitials() { return initials; }
    public boolean isDemo() { return demo; }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    @Override
    public String getPassword() { return passwordHash; }

    @Override
    public String getUsername() { return email; }

    @Override
    public boolean isAccountNonExpired() { return true; }

    @Override
    public boolean isAccountNonLocked() { return status == UserAccountStatus.ACTIVE; }

    @Override
    public boolean isCredentialsNonExpired() { return true; }

    @Override
    public boolean isEnabled() { return status == UserAccountStatus.ACTIVE; }
}
