package com.edunest.backend.repository;

import com.edunest.backend.dto.HoaDonHocPhiResponse;
import com.edunest.backend.entity.HoaDonHocPhi;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface HoaDonHocPhiRepository extends JpaRepository<HoaDonHocPhi, UUID> {
    List<HoaDonHocPhi> findByGhiDanhId(UUID ghiDanhId);

    @Query("""
            SELECT new com.edunest.backend.dto.HoaDonHocPhiResponse(
                h.id, h.ghiDanhId, coalesce(hv.hoTen, 'Không xác định'),
                coalesce(l.tenLop, 'Không xác định'), ph.hoTen, ph.sdtZalo, h.kyHocPhi,
                h.soTien, h.soBuoi, h.hanDong, h.trangThai, h.version, gd.hocVienId, gd.lopId)
            FROM HoaDonHocPhi h
            JOIN GhiDanh gd ON gd.tenantId = h.tenantId AND gd.id = h.ghiDanhId
            LEFT JOIN Lop l ON l.tenantId = h.tenantId AND l.id = gd.lopId
            LEFT JOIN HocVien hv ON hv.tenantId = h.tenantId AND hv.id = gd.hocVienId
            LEFT JOIN PhuHuynh ph ON ph.tenantId = h.tenantId AND ph.id = hv.phuHuynhId
            WHERE h.tenantId = :tenant AND gd.lopId = coalesce(:lopId, gd.lopId)
            """)
    List<HoaDonHocPhiResponse> listDetails(@Param("tenant") UUID tenant, @Param("lopId") UUID lopId);

    @Query(value = """
            SELECT * FROM hoa_don_hoc_phi
            WHERE ghi_danh_id = :ghiDanhId AND lower(btrim(ky_hoc_phi)) = lower(:kyHocPhi)
            """, nativeQuery = true)
    List<HoaDonHocPhi> findByGhiDanhVaKy(@Param("ghiDanhId") UUID ghiDanhId, @Param("kyHocPhi") String kyHocPhi);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select h from HoaDonHocPhi h where h.id = :id")
    Optional<HoaDonHocPhi> findByIdForUpdate(@Param("id") UUID id);
}

