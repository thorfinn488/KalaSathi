package com.kalasathi.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "processed_webhook_events")
public class ProcessedWebhookEventEntity {
    @Id
    @Column(name = "event_id", length = 128, nullable = false)
    private String eventId;

    @Column(name = "event_type", length = 64, nullable = false)
    private String eventType;

    @Column(name = "gateway_order_id", length = 128)
    private String gatewayOrderId;

    @Column(name = "payment_id", length = 128)
    private String paymentId;

    @Column(name = "processed_at", nullable = false)
    private Instant processedAt = Instant.now();

    protected ProcessedWebhookEventEntity() {
    }

    public ProcessedWebhookEventEntity(
            String eventId, String eventType, String gatewayOrderId, String paymentId) {
        this.eventId = eventId;
        this.eventType = eventType;
        this.gatewayOrderId = gatewayOrderId;
        this.paymentId = paymentId;
        this.processedAt = Instant.now();
    }

    public String getEventId() {
        return eventId;
    }
}
