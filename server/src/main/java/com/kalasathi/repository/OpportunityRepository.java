package com.kalasathi.repository;

import com.kalasathi.entity.OpportunityEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface OpportunityRepository extends JpaRepository<OpportunityEntity, String> {
    @EntityGraph(attributePaths = {"product", "product.artisan"})
    List<OpportunityEntity> findAllByOrderByCreatedAtDesc();

    List<OpportunityEntity> findAllByProduct_IdOrderByCreatedAtDesc(String productId);

    List<OpportunityEntity> findAllByProduct_IdInOrderByCreatedAtDesc(Collection<String> productIds);
}
