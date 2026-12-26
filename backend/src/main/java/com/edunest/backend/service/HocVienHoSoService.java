package com.edunest.backend.service;

import com.edunest.backend.audit.NhatKyKiemToanService;
import com.edunest.backend.entity.HocVien;
import com.edunest.backend.entity.PhuHuynh;
import com.edunest.backend.repository.HocVienRepository;
import com.edunest.backend.repository.PhuHuynhRepository;
import com.edunest.backend.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class HocVienHoSoService {
    private final HocVienRepository hocVien;
    private final PhuHuynhRepository phuHuynh;
    private final JdbcClient jdbc;
    private final NhatKyKiemToanService kiemToan;

    public HocVienHoSoService(HocVienRepository hocVien, PhuHuynhRepository phuHuynh,
            JdbcClient jdbc, NhatKyKiemToanService kiemToan) {
        this.hocVien = hocVien;
        this.phuHuynh = phuHuynh;
        this.jdbc = jdbc;
        this.kiemToan = kiemToan;
    }

    public record HoSoRequest(String hoTen, LocalDate ngaySinh, @Valid LienHeRequest phuHuynh) {}

    public record LienHeRequest(UUID id, @Size(max = 200, message = "Tên phụ huynh tối đa 200 ký tự.") String hoTen,
            @Size(max = 32, message = "Số điện thoại phụ huynh tối đa 32 ký tự.") String sdtZalo,
            @Email(message = "Email phụ huynh không hợp lệ.") @Size(max = 254, message = "Email tối đa 254 ký tự.") String email) {}

    public record TrangThaiRequest(@NotNull Boolean luuTru) {}

    public record HoSo(UUID id, String hoTen, LocalDate ngaySinh, OffsetDateTime ngayTao, boolean luuTru,
                       boolean coLichSu, boolean dangGhiDanh, LienHeRequest phuHuynh) {}

    @Transactional(readOnly = true)
    public HoSo chiTiet(UUID id) {
        return hoSo(hocVien.findById(id).orElseThrow(HocVienHoSoService::khongTimThay));
    }

    @Transactional
    public HoSo tao(HoSoRequest request) {
        UUID tenant = khoaTenant();
        String ten = tenHopLe(request);
        UUID lienHe = chonPhuHuynh(request.phuHuynh(), tenant);
        kiemTraTrung(null, tenant, ten, request.ngaySinh(), lienHe);
        HocVien student = hocVien.save(new HocVien(tenant, lienHe, ten, request.ngaySinh()));
        ghiAudit("TAO_HOC_VIEN", student, null, hoiTrangThai(student));
        return hoSo(student);
    }

    @Transactional
    public HoSo capNhat(UUID id, HoSoRequest request) {
        UUID tenant = khoaTenant();
        HocVien student = khoaHocVien(id);
        String ten = tenHopLe(request);
        UUID lienHe = chonPhuHuynh(request.phuHuynh(), tenant);
        if (!Objects.equals(lienHe, student.getPhuHuynhId()) && coLichSu(student)) {
            throw conflict("Không đổi liên kết phụ huynh của hồ sơ có lịch sử nghiệp vụ.");
        }
        if (!Objects.equals(ten, student.getHoTen()) || !Objects.equals(request.ngaySinh(), student.getNgaySinh())
                || !Objects.equals(lienHe, student.getPhuHuynhId())) {
            kiemTraTrung(id, tenant, ten, request.ngaySinh(), lienHe);
            student.setHoTen(ten);
            student.setNgaySinh(request.ngaySinh());
            student.setPhuHuynhId(lienHe);
            ghiAudit("SUA_HOC_VIEN", student, null, null);
        }
        return hoSo(student);
    }

    @Transactional
    public HoSo doiTrangThai(UUID id, boolean luuTru) {
        HocVien student = khoaHocVien(id);
        if (student.isLuuTru() != luuTru) {
            if (luuTru && dangGhiDanh(student)) {
                throw conflict("Hãy kết thúc ghi danh đang học hoặc tạm nghỉ trước khi lưu trữ hồ sơ.");
            }
            var truoc = hoiTrangThai(student);
            student.setLuuTru(luuTru);
            ghiAudit(luuTru ? "LUU_TRU_HOC_VIEN" : "KHOI_PHUC_HOC_VIEN", student, truoc, hoiTrangThai(student));
        }
        return hoSo(student);
    }

    @Transactional
    public void xoa(UUID id) {
        HocVien student = khoaHocVien(id);
        if (coLichSu(student)) throw conflict("Học viên đã có lịch sử nghiệp vụ. Hãy lưu trữ hồ sơ.");
        // The restrictive foreign keys also protect references created during a concurrent request.
        hocVien.delete(student);
        hocVien.flush();
        ghiAudit("XOA_HOC_VIEN", student, hoiTrangThai(student), null);
    }

    private HoSo hoSo(HocVien student) {
        LienHeRequest lienHe = student.getPhuHuynhId() == null ? null : phuHuynh.findById(student.getPhuHuynhId())
                .map(p -> new LienHeRequest(p.getId(), p.getHoTen(), p.getSdtZalo(), p.getEmail())).orElse(null);
        return new HoSo(student.getId(), student.getHoTen(), student.getNgaySinh(), student.getNgayTao(),
                student.isLuuTru(), coLichSu(student), dangGhiDanh(student), lienHe);
    }

    private String tenHopLe(HoSoRequest request) {
        String ten = HocVienValidation.chuanHoa(request.hoTen());
        var loi = HocVienValidation.kiemTra(ten, request.ngaySinh());
        if (!loi.isEmpty()) throw badRequest(String.join(". ", loi));
        return ten;
    }

    private UUID chonPhuHuynh(LienHeRequest request, UUID tenant) {
        if (request == null) return null;
        if (request.id() != null) {
            if (request.hoTen() != null || request.sdtZalo() != null || request.email() != null) {
                throw badRequest("Chỉ gửi mã phụ huynh khi chọn liên hệ có sẵn.");
            }
            return phuHuynh.findById(request.id()).map(PhuHuynh::getId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phụ huynh."));
        }
        String ten = HocVienValidation.chuanHoa(request.hoTen());
        String sdt = HocVienValidation.chuanHoa(request.sdtZalo());
        String email = HocVienValidation.chuanHoa(request.email());
        if (ten.isEmpty() || !sdt.matches("\\+?[0-9][0-9 .()\\-]{5,31}")) {
            throw badRequest("Nhập tên phụ huynh và số điện thoại hợp lệ, hoặc để trống liên hệ.");
        }
        var cungSo = phuHuynh.findAllBySdtZalo(sdt);
        if (cungSo.isEmpty()) {
            return phuHuynh.save(new PhuHuynh(tenant, ten, sdt, email.isEmpty() ? null : email)).getId();
        }
        PhuHuynh parent = cungSo.getFirst();
        if (cungSo.size() != 1 || !parent.getHoTen().strip().equalsIgnoreCase(ten)
                || (!email.isEmpty() && !email.equalsIgnoreCase(parent.getEmail()))) {
            throw conflict("Số điện thoại đã thuộc liên hệ khác hoặc thông tin phụ huynh không khớp.");
        }
        return parent.getId();
    }

    private void kiemTraTrung(UUID id, UUID tenant, String ten, LocalDate ngaySinh, UUID lienHe) {
        boolean trung = jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM hoc_vien
                  WHERE tenant_id = :tenant AND id IS DISTINCT FROM CAST(:id AS uuid)
                    AND lower(btrim(ho_ten) COLLATE "und-x-icu") = lower(:ten COLLATE "und-x-icu")
                    AND ngay_sinh IS NOT DISTINCT FROM CAST(:sinh AS date)
                    AND phu_huynh_id IS NOT DISTINCT FROM CAST(:parent AS uuid))
                """).param("tenant", tenant).param("id", id).param("ten", ten)
                .param("sinh", ngaySinh).param("parent", lienHe).query(Boolean.class).single();
        if (trung) throw conflict("Hồ sơ trùng tên, ngày sinh và phụ huynh trong trung tâm. Hãy kiểm tra cả hồ sơ lưu trữ.");
    }

    private boolean coLichSu(HocVien student) {
        return jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM ghi_danh WHERE tenant_id = :tenant AND hoc_vien_id = :id)
                    OR EXISTS (SELECT 1 FROM diem_danh WHERE tenant_id = :tenant AND hoc_vien_id = :id)
                """).param("tenant", student.getTenantId()).param("id", student.getId()).query(Boolean.class).single();
    }

    private boolean dangGhiDanh(HocVien student) {
        return jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM ghi_danh WHERE tenant_id = :tenant AND hoc_vien_id = :id
                    AND trang_thai IN ('DANG_HOC', 'TAM_NGHI'))
                """).param("tenant", student.getTenantId()).param("id", student.getId()).query(Boolean.class).single();
    }

    private UUID khoaTenant() {
        return jdbc.sql("SELECT id FROM tenant WHERE id = :tenant FOR UPDATE").param("tenant", TenantContext.get())
                .query(UUID.class).optional().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.FORBIDDEN, "Không tìm thấy trung tâm."));
    }

    private HocVien khoaHocVien(UUID id) {
        return hocVien.findByIdForUpdate(id).orElseThrow(HocVienHoSoService::khongTimThay);
    }

    private Map<String, Boolean> hoiTrangThai(HocVien student) {
        return Map.of("luuTru", student.isLuuTru());
    }

    private void ghiAudit(String hanhDong, HocVien student, Object truoc, Object sau) {
        kiemToan.ghi(hanhDong, "HOC_VIEN", student.getId(), truoc, sau);
    }

    private static ResponseStatusException khongTimThay() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy học viên.");
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
