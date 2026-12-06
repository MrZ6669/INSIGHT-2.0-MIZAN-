package com.comptaflow.notifications;

import com.comptaflow.common.ResourceNotFoundException;
import com.comptaflow.users.PlatformUserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final PlatformUserRepository userRepository;

    public NotificationService(
            NotificationRepository notificationRepository,
            PlatformUserRepository userRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> listForUser(UUID userId) {
        return notificationRepository.findByRecipient_IdOrderByCreatedAtDesc(userId).stream()
                .map(NotificationDto::from)
                .toList();
    }

    @Transactional
    public NotificationDto markRead(UUID userId, UUID notificationId) {
        NotificationEntity entity = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found: " + notificationId));
        if (!entity.getRecipient().getId().equals(userId)) {
            throw new AccessDeniedException("Cannot modify another user's notification.");
        }
        entity.setRead(true);
        return NotificationDto.from(notificationRepository.save(entity));
    }

    @Transactional
    public void markAllRead(UUID userId) {
        List<NotificationEntity> items = notificationRepository.findByRecipient_IdOrderByCreatedAtDesc(userId);
        items.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(items);
    }

    @Transactional
    public void send(UUID recipientUserId, String title, String description, String route, String severity) {
        userRepository.findById(recipientUserId).ifPresent(recipient -> {
            NotificationEntity n = new NotificationEntity();
            n.setId(UUID.randomUUID());
            n.setRecipient(recipient);
            n.setTitle(title);
            n.setDescription(description);
            n.setRoute(route);
            n.setSeverity(severity);
            n.setRead(false);
            n.setCreatedAt(LocalDateTime.now());
            notificationRepository.save(n);
        });
    }

    public record NotificationDto(
            UUID id,
            String title,
            String description,
            String route,
            String severity,
            boolean read,
            LocalDateTime createdAt
    ) {
        public static NotificationDto from(NotificationEntity n) {
            return new NotificationDto(
                    n.getId(),
                    n.getTitle(),
                    n.getDescription(),
                    n.getRoute(),
                    n.getSeverity(),
                    n.isRead(),
                    n.getCreatedAt()
            );
        }
    }
}
