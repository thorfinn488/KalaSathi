package com.kalasathi.repository;

import com.kalasathi.entity.ProductEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<ProductEntity, String> {
    @EntityGraph(attributePaths = {"artisan"})
    List<ProductEntity> findAllByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"artisan"})
    List<ProductEntity> findAllByStatusInOrderByCreatedAtDesc(Collection<ProductEntity.Status> statuses);

    @EntityGraph(attributePaths = {"artisan"})
    List<ProductEntity> findAllByArtisan_IdOrderByCreatedAtDesc(String artisanId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from ProductEntity p where p.id = :id")
    Optional<ProductEntity> findByIdForUpdate(@Param("id") String id);
}
