package com.comptaflow.companies;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "client_companies")
public class ClientCompanyEntity {

    @Id
    private UUID id;

    @Column(nullable = false, length = 180)
    private String name;

    @Column(name = "matricule_fiscal", nullable = false, unique = true, length = 40)
    private String matriculeFiscal;

    @Column(name = "tax_regime", nullable = false, length = 120)
    private String taxRegime;

    @Column(name = "rne_number", nullable = false, length = 40)
    private String rneNumber;

    @Column(nullable = false, length = 120)
    private String sector;

    @Column(name = "contact_person", nullable = false, length = 150)
    private String contactPerson;

    @Column(nullable = false, length = 180)
    private String email;

    @Column(nullable = false, length = 40)
    private String phone;

    @Column(nullable = false, length = 120)
    private String city;

    @Column(nullable = false, length = 40)
    private String status;

    @Column(name = "monthly_volume_tnd", nullable = false, precision = 15, scale = 3)
    private BigDecimal monthlyVolumeTnd;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { returnName(name); }
    private void returnName(String name) { this.name = name; }
    public String getMatriculeFiscal() { return matriculeFiscal; }
    public void setMatriculeFiscal(String matriculeFiscal) { this.matriculeFiscal = matriculeFiscal; }
    public String getTaxRegime() { return taxRegime; }
    public void setTaxRegime(String taxRegime) { this.taxRegime = taxRegime; }
    public String getRneNumber() { return rneNumber; }
    public void setRneNumber(String rneNumber) { this.rneNumber = rneNumber; }
    public String getSector() { return sector; }
    public void setSector(String sector) { this.sector = sector; }
    public String getContactPerson() { return contactPerson; }
    public void setContactPerson(String contactPerson) { this.contactPerson = contactPerson; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public BigDecimal getMonthlyVolumeTnd() { return monthlyVolumeTnd; }
    public void setMonthlyVolumeTnd(BigDecimal monthlyVolumeTnd) { this.monthlyVolumeTnd = monthlyVolumeTnd; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
