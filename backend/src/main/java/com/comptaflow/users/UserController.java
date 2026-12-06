package com.comptaflow.users;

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
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Users & RBAC", description = "Admin user management and role-permission governance")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all platform users with optional role/status/query filters")
    public ApiResponse<List<UserService.UserDto>> listUsers(
            @RequestParam(required = false) UserRole role,
            @RequestParam(required = false) UserAccountStatus status,
            @RequestParam(required = false) String query
    ) {
        return ApiResponse.ok(userService.listUsers(role, status, query));
    }

    @GetMapping("/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get a user by UUID")
    public ApiResponse<UserService.UserDto> getUser(@PathVariable UUID id) {
        return ApiResponse.ok(userService.getUser(id));
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create a new platform user")
    public ApiResponse<UserService.UserDto> createUser(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UserService.CreateUserRequest request
    ) {
        return ApiResponse.ok(userService.createUser(principal, request), "User created");
    }

    @PutMapping("/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update user profile and role")
    public ApiResponse<UserService.UserDto> updateUser(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UserService.UpdateUserRequest request
    ) {
        return ApiResponse.ok(userService.updateUser(principal, id, request), "User updated");
    }

    @PatchMapping("/users/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Activate or suspend a user account")
    public ApiResponse<UserService.UserDto> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UserService.UpdateStatusRequest request
    ) {
        return ApiResponse.ok(userService.updateStatus(principal, id, request.status()));
    }

    @GetMapping("/roles/permissions")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get the RBAC permissions matrix across Admin, Accountant, and Client")
    public ApiResponse<Map<String, Map<String, Boolean>>> getPermissions() {
        return ApiResponse.ok(userService.getRolePermissionsMatrix());
    }

    @PatchMapping("/roles/permissions")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update a permission flag for a role")
    public ApiResponse<Map<String, Boolean>> togglePermission(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UserService.TogglePermissionRequest request
    ) {
        return ApiResponse.ok(
                userService.togglePermission(principal, request.role(), request.permissionKey(), request.enabled())
        );
    }
}
