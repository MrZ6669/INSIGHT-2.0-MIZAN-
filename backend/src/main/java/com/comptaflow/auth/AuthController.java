package com.comptaflow.auth;

import com.comptaflow.common.ApiResponse;
import com.comptaflow.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "JWT login, current-user lookup, and server-side token revocation")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate with email and password to receive a JWT access token")
    public ApiResponse<AuthService.AuthResponse> login(
            @Valid @RequestBody AuthService.LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        return ApiResponse.ok(authService.login(request, httpRequest.getRemoteAddr()), "Authenticated");
    }

    @GetMapping("/me")
    @Operation(summary = "Get the currently authenticated user profile and company/accountant scope")
    public ApiResponse<AuthService.UserSummaryDto> me(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(authService.getCurrentUser(principal));
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke the active JWT token on the server")
    public ApiResponse<Void> logout(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        authService.logout(authHeader, principal);
        return ApiResponse.ok(null, "Token revoked");
    }
}
