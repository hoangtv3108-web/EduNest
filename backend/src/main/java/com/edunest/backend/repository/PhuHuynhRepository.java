package com.edunest.backend.repository;

import com.edunest.backend.entity.PhuHuynh;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface PhuHuynhRepository extends JpaRepository<PhuHuynh, UUID> {
    List<PhuHuynh> findAllBySdtZalo(String sdtZalo);
}

