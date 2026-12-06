package com.comptaflow.accountants;

import com.comptaflow.common.ApiResponse;
import com.comptaflow.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/accountants")
@Tag(name = "Accountants", description = "Accountant directory and client-portfolio assignments")
public class AccountantController {

    private final AccountantService accountantService;

    public AccountantController(AccountantService accountantService) {
        this.accountantService = accountantService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT', 'CLIENT')")
    @Operation(summary = "List accountant profiles")
    public ApiResponse<List<AccountantService.AccountantDto>> listAccountants() {
        return ApiResponse.ok(accountantService.listAccountants());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT', 'CLIENT')")
    @Operation(summary = "Get accountant profile by UUID")
    public ApiResponse<AccountantService.AccountantDto> getAccountant(@PathVariable UUID id) {
        return ApiResponse.ok(accountantService.getAccountant(id));
    }

    @PutMapping("/{id}/assignments")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Assign client companies to an accountant (Admin only)")
    public ApiResponse<AccountantService.AccountantDto> assignCompanies(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody AccountantService.AssignClientsRequest request
    ) {
        return ApiResponse.ok(
                accountantService.assignCompanies(principal, id, request.companyIds()),
                "Assignments updated"
        );
    }
}
