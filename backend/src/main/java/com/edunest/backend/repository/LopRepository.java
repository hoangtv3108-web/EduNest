package com.edunest.backend.repository;

import com.edunest.backend.entity.Lop;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface LopRepository extends JpaRepository<Lop, UUID> {
    List<Lop> findByGiaoVienId(UUID giaoVienId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from Lop l where l.id = :id")
    Optional<Lop> findByIdForUpdate(@Param("id") UUID id);
}

