package com.kalasathi.repository;

import com.kalasathi.entity.ProcessedWebhookEventEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProcessedWebhookEventRepository extends JpaRepository<ProcessedWebhookEventEntity, String> {
}
