package com.comptaflow.settings;

import com.comptaflow.common.ApiResponse;
import com.comptaflow.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/settings")
@Tag(name = "Settings", description = "Platform-wide configuration settings")
public class SettingsController {

    private final SettingsService settingsService;

    public SettingsController(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    @GetMapping("/platform")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get platform-wide system settings")
    public ApiResponse<SettingsService.PlatformSettingsDto> getPlatformSettings() {
        return ApiResponse.ok(settingsService.getSettings());
    }

    @PutMapping("/platform")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update platform-wide system settings")
    public ApiResponse<SettingsService.PlatformSettingsDto> updatePlatformSettings(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody SettingsService.UpdatePlatformSettingsRequest request
    ) {
        return ApiResponse.ok(settingsService.updateSettings(principal, request));
    }
}
