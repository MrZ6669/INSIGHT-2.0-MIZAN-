package com.comptaflow.storage;

import com.comptaflow.common.BusinessValidationException;
import com.comptaflow.common.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

@Service
public class LocalFileStorageService implements FileStorageService {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("PDF", "PNG", "JPG", "JPEG", "CSV");
    private final Path rootLocation;

    public LocalFileStorageService(@Value("${comptaflow.storage.local-root}") String localRoot) {
        this.rootLocation = Paths.get(localRoot).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.rootLocation);
        } catch (IOException ex) {
            throw new IllegalStateException("Could not initialize local storage root", ex);
        }
    }

    @Override
    public StoredFileMetadata store(UUID companyId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessValidationException("Uploaded file must not be empty.");
        }
        String rawName = StringUtils.cleanPath(file.getOriginalFilename() == null ? "document.pdf" : file.getOriginalFilename());
        String ext = extractExtension(rawName);
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new BusinessValidationException("Unsupported file type: " + ext + ". Allowed: PDF, PNG, JPG, CSV.");
        }
        String normalizedType = "JPEG".equals(ext) ? "JPG" : ext;
        String storageKey = companyId + "/" + UUID.randomUUID() + "_" + rawName.replaceAll("[^a-zA-Z0-9._-]", "_");
        Path destination = this.rootLocation.resolve(storageKey).normalize();
        if (!destination.startsWith(this.rootLocation)) {
            throw new BusinessValidationException("Invalid storage path.");
        }
        try {
            Files.createDirectories(destination.getParent());
            Files.copy(file.getInputStream(), destination, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store file " + rawName, ex);
        }

        long kb = Math.max(1, file.getSize() / 1024);
        String humanSize = kb >= 1024 ? String.format("%.1f Mo", kb / 1024.0) : kb + " Ko";
        return new StoredFileMetadata(storageKey, "LOCAL", rawName, normalizedType, humanSize);
    }

    @Override
    public Resource loadAsResource(String storageKey) {
        try {
            Path file = this.rootLocation.resolve(storageKey).normalize();
            if (!file.startsWith(this.rootLocation)) {
                throw new BusinessValidationException("Invalid storage key.");
            }
            Resource resource = new UrlResource(file.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new ResourceNotFoundException("Stored file not found: " + storageKey);
            }
            return resource;
        } catch (MalformedURLException ex) {
            throw new ResourceNotFoundException("Invalid stored file URI: " + storageKey);
        }
    }

    @Override
    public void delete(String storageKey) {
        try {
            Path file = this.rootLocation.resolve(storageKey).normalize();
            if (file.startsWith(this.rootLocation)) {
                Files.deleteIfExists(file);
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to delete file " + storageKey, ex);
        }
    }

    private String extractExtension(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return "PDF";
        return filename.substring(dot + 1).toUpperCase();
    }
}
