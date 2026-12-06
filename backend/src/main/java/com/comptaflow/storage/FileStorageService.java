package com.comptaflow.storage;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

/**
 * Storage abstraction so local disk storage in development can be swapped
 * cleanly for S3 / MinIO / GCS object storage in later phases.
 */
public interface FileStorageService {
    StoredFileMetadata store(UUID companyId, MultipartFile file);
    Resource loadAsResource(String storageKey);
    void delete(String storageKey);

    record StoredFileMetadata(
            String storageKey,
            String provider,
            String originalFileName,
            String fileType,
            String humanSize
    ) {}
}
