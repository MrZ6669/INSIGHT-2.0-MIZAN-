package com.comptaflow.monitoring;

import com.comptaflow.users.PlatformUserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class MonitoringService {

    private final MonitoringEventRepository repository;
    private final PlatformUserRepository userRepository;

    public MonitoringService(
            MonitoringEventRepository repository,
            PlatformUserRepository userRepository
    ) {
        this.repository = repository;
        this.userRepository = userRepository;
    }

    @Transactional
    public void record(
            UUID userId,
            String actorName,
            String actorRole,
            String category,
            String action,
            String target,
            String details,
            String severity,
            String ipAddress
    ) {
        MonitoringEventEntity event = new MonitoringEventEntity();
        event.setId(UUID.randomUUID());
        if (userId != null) {
            userRepository.findById(userId).ifPresent(event::setUser);
        }
        event.setActorName(actorName);
        event.setActorRole(actorRole);
        event.setCategory(category);
        event.setAction(action);
        event.setTarget(target);
        event.setDetails(details);
        event.setSeverity(severity);
        event.setIpAddress(ipAddress);
        event.setOccurredAt(LocalDateTime.now());
        repository.save(event);
    }

    @Transactional(readOnly = true)
    public List<MonitoringEventDto> listEvents(String role, String category, String query) {
        String q = query == null ? "" : query.trim().toLowerCase();
        return repository.findAllByOrderByOccurredAtDesc().stream()
                .filter(e -> role == null || role.isBlank() || e.getActorRole().equalsIgnoreCase(role))
                .filter(e -> category == null || category.isBlank() || e.getCategory().equalsIgnoreCase(category))
                .filter(e -> q.isEmpty()
                        || e.getActorName().toLowerCase().contains(q)
                        || e.getAction().toLowerCase().contains(q)
                        || e.getTarget().toLowerCase().contains(q)
                        || e.getDetails().toLowerCase().contains(q))
                .map(MonitoringEventDto::from)
                .toList();
    }

    public record MonitoringEventDto(
            UUID id,
            LocalDateTime occurredAt,
            String actorName,
            String actorRole,
            String category,
            String action,
            String target,
            String details,
            String severity,
            String ipAddress
    ) {
        public static MonitoringEventDto from(MonitoringEventEntity e) {
            return new MonitoringEventDto(
                    e.getId(),
                    e.getOccurredAt(),
                    e.getActorName(),
                    e.getActorRole(),
                    e.getCategory(),
                    e.getAction(),
                    e.getTarget(),
                    e.getDetails(),
                    e.getSeverity(),
                    e.getIpAddress()
            );
        }
    }
}
