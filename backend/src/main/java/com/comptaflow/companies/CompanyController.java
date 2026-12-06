package com.comptaflow.companies;

import com.comptaflow.common.ApiResponse;
import com.comptaflow.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/companies")
@Tag(name = "Companies", description = "Tunisian client company directory and tenant-scoped access")
public class CompanyController {

    private final CompanyService companyService;

    public CompanyController(CompanyService companyService) {
        this.companyService = companyService;
    }

    @GetMapping
    @Operation(summary = "List companies visible to the authenticated user (scoped by role)")
    public ApiResponse<List<CompanyService.CompanyDto>> listCompanies(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(companyService.listAuthorizedCompanies(principal));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get company details by UUID (enforces company-level isolation)")
    public ApiResponse<CompanyService.CompanyDto> getCompany(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ApiResponse.ok(companyService.getCompany(principal, id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create a Tunisian client company (Admin only)")
    public ApiResponse<CompanyService.CompanyDto> createCompany(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CompanyService.CreateCompanyRequest request
    ) {
        return ApiResponse.ok(companyService.createCompany(principal, request), "Company created");
    }

    @PatchMapping("/{id}/contact")
    @PreAuthorize("hasAnyRole('ADMIN', 'CLIENT')")
    @Operation(summary = "Update client contact details (Matricule Fiscal and RNE remain locked)")
    public ApiResponse<CompanyService.CompanyDto> updateContact(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody CompanyService.UpdateClientContactRequest request
    ) {
        return ApiResponse.ok(companyService.updateContactDetails(principal, id, request), "Contact updated");
    }
}
