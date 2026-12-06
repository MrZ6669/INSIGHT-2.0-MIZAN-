package com.comptaflow.monitoring;

import com.comptaflow.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/monitoring")
@Tag(name = "Monitoring", description = "Global platform audit and security monitoring (Admin only)")
public class MonitoringController {

    private final MonitoringService monitoringService;

    public MonitoringController(MonitoringService monitoringService) {
        this.monitoringService = monitoringService;
    }

    @GetMapping("/events")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List platform-wide audit and security events")
    public ApiResponse<List<MonitoringService.MonitoringEventDto>> listEvents(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String query
    ) {
        return ApiResponse.ok(monitoringService.listEvents(role, category, query));
    }
}
